#!/usr/bin/env node
// Audit every primary reference cited by the 42 published AP-M specifications.
//
// For each of the 42 spec pages the script extracts: external URLs, PubMed identifiers,
// CAS numbers and DOIs, then checks each one live (HTTP status, PubChem, Europe PMC,
// CrossRef) and writes reports/reference_audit_v2.0.json. No value is invented: a port
// that refuses automated access (403, 429, WAF) is recorded with its exact URL and status
// for manual verification.
//
//   node scripts/audit-references.mjs [--out reports/reference_audit_v2.0.json] [--limit n]

import { readFileSync, readdirSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SPECS = join(ROOT, 'src', 'pages', 'specs');
const args = process.argv.slice(2);
const flag = (name, fallback) => {
  const i = args.indexOf(name);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
};
const OUT = join(ROOT, flag('--out', 'reports/reference_audit_v2.0.json'));
const UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Safari/537.36 ActaProbataReferenceAudit/2.0 (+https://actaprobata.org/methodology/)';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function request(url, { method = 'GET', timeout = 25000 } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  try {
    const response = await fetch(url, {
      method,
      redirect: 'follow',
      signal: controller.signal,
      headers: { 'User-Agent': UA, Accept: '*/*' },
    });
    const text = method === 'GET' ? await response.text() : '';
    return { status: response.status, url: response.url, text };
  } catch (error) {
    return { status: 0, url, text: '', error: String(error && error.name ? error.name : error) };
  } finally {
    clearTimeout(timer);
  }
}

async function pool(items, worker, concurrency = 4) {
  const results = [];
  let index = 0;
  async function run() {
    while (index < items.length) {
      const current = items[index++];
      let value;
      for (let attempt = 0; attempt < 3; attempt += 1) {
        value = await worker(current);
        if (value && value.status && value.status !== 429 && value.status !== 503) break;
        await sleep(1200 * (attempt + 1));
      }
      results.push(value);
      await sleep(120);
    }
  }
  await Promise.all(Array.from({ length: concurrency }, run));
  return results;
}

function extract(file, text) {
  const urls = new Set([...text.matchAll(/https?:\/\/[^"'<>\s)]+/g)].map((m) => m[0].replace(/[.,;]+$/, '')));
  const pubmed = new Set(
    [...text.matchAll(/pubmed\.ncbi\.nlm\.nih\.gov\/(\d+)/g)].map((m) => m[1]).concat(
      [...text.matchAll(/PMID[:\s]*(\d{6,9})/g)].map((m) => m[1]),
    ),
  );
  const cas = new Set([...text.matchAll(/\b\d{2,7}-\d{2}-\d\b/g)].map((m) => m[0]));
  const dois = new Set([...text.matchAll(/\b10\.\d{4,9}\/[^\s"'<>),]+/g)].map((m) => m[0].replace(/[.,;]+$/, '')));
  return { file, urls: [...urls], pubmed: [...pubmed], cas: [...cas], dois: [...dois] };
}

const files = readdirSync(SPECS).filter((name) => /^ap-m\d\d\.astro$/.test(name)).sort();
const perSpec = files.map((name) => extract(name, readFileSync(join(SPECS, name), 'utf8')));
const externalUrls = [...new Set(perSpec.flatMap((s) => s.urls))].filter(
  (url) => !/^https?:\/\/(www\.)?actaprobata\.org/.test(url) && !url.startsWith('https://xix.maison'),
);
const pubmedIds = [...new Set(perSpec.flatMap((s) => s.pubmed))];
const casNumbers = [...new Set(perSpec.flatMap((s) => s.cas))];
const dois = [...new Set(perSpec.flatMap((s) => s.dois))];
// CAS numbers that also appear inside DOIs or product codes are filtered by the PubChem answer.

console.error(`specs=${files.length} urls=${externalUrls.length} pubmed=${pubmedIds.length} cas=${casNumbers.length} dois=${dois.length}`);

const urlResults = await pool(externalUrls, async (url) => {
  const head = await request(url, { method: 'HEAD' });
  const result = head.status === 405 || head.status === 403 || head.status === 0 ? await request(url) : head;
  return { kind: 'url', url, status: result.status, final_url: result.url !== url ? result.url : null, error: result.error || null };
});

const pubmedResults = await pool(pubmedIds, async (pmid) => {
  const result = await request(
    `https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=EXT_ID:${pmid}%20AND%20SRC:MED&format=json&resultType=core`,
  );
  let row = null;
  try {
    row = JSON.parse(result.text).resultList.result[0] || null;
  } catch {
    /* blocked or not JSON */
  }
  const publicationTypes = row && row.pubTypeList ? row.pubTypeList.pubType : [];
  return {
    kind: 'pmid',
    id: pmid,
    status: result.status,
    found: Boolean(row),
    title: row ? row.title : null,
    year: row ? row.pubYear : null,
    journal: row ? row.journalInfo || null : null,
    retracted: Boolean(row && publicationTypes.includes('Retracted Publication')),
    comment_corrections: row ? row.commentCorrectionList || null : null,
  };
});

const casResults = await pool(casNumbers, async (cas) => {
  const result = await request(
    `https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/name/${encodeURIComponent(cas)}/property/MolecularFormula,MolecularWeight,IUPACName/JSON`,
  );
  let compound = null;
  try {
    compound = JSON.parse(result.text).PropertyTable.Properties[0] || null;
  } catch {
    /* not JSON */
  }
  return {
    kind: 'cas',
    id: cas,
    status: result.status,
    found: Boolean(compound),
    formula: compound ? compound.MolecularFormula : null,
    molar_mass_g_mol: compound ? Number(compound.MolecularWeight) : null,
    iupac_name: compound ? compound.IUPACName || null : null,
  };
});

const doiResults = await pool(dois, async (doi) => {
  const result = await request(`https://api.crossref.org/works/${encodeURIComponent(doi)}`);
  let message = null;
  try {
    message = JSON.parse(result.text).message;
  } catch {
    /* not JSON */
  }
  return {
    kind: 'doi',
    id: doi,
    status: result.status,
    found: Boolean(message),
    title: message ? (message.title || [])[0] || null : null,
    year: message && message.issued ? (message.issued['date-parts'] || [[null]])[0][0] : null,
    journal: message ? (message['container-title'] || [])[0] || null : null,
    retracted: Boolean(message && JSON.stringify(message['update-to'] || []).includes('retraction')),
  };
});

const blocked = [...urlResults, ...pubmedResults, ...casResults, ...doiResults].filter(
  (r) => r.status === 403 || r.status === 429 || r.status === 0 || r.status === 404 || r.status === 406,
);
const okUrls = urlResults.filter((r) => r.status >= 200 && r.status < 400);

const report = {
  schema_version: '2.0.0',
  generated_utc: new Date().toISOString().replace(/\.\d+Z$/, 'Z'),
  generator: 'scripts/audit-references.mjs',
  user_agent: UA,
  scope: { specifications: files.length, specification_ids: perSpec.map((s) => s.file.replace('.astro', '').toUpperCase()) },
  totals: {
    urls_checked: urlResults.length,
    urls_ok: okUrls.length,
    pubmed_checked: pubmedResults.length,
    pubmed_ok: pubmedResults.filter((r) => r.found).length,
    cas_checked: casResults.length,
    cas_ok: casResults.filter((r) => r.found).length,
    dois_checked: doiResults.length,
    dois_ok: doiResults.filter((r) => r.found).length,
    blocked_or_broken: blocked.length,
    retractions: [...pubmedResults, ...doiResults].filter((r) => r.retracted).length,
  },
  ok: { urls: okUrls, pubmed: pubmedResults.filter((r) => r.found), cas: casResults.filter((r) => r.found), dois: doiResults.filter((r) => r.found) },
  blocked_by_waf_manual_check: blocked.map((r) => ({ kind: r.kind, id: r.id || r.url, url: r.url || null, status: r.status, error: r.error || null })),
  by_spec: perSpec,
};

mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, JSON.stringify(report, null, 1) + '\n');
console.log(JSON.stringify(report.totals));
console.log('blocked:', report.blocked_by_waf_manual_check.slice(0, 25).map((b) => `${b.kind}:${b.id}:${b.status}`).join(' '));
