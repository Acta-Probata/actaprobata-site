import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  MAX_IDENTIFIERS,
  EVIDENCE_TIERS,
  extractIdentifiers,
  buildEuropePmcQuery,
  buildEuropePmcUrl,
  buildCrossRefUrl,
  parseEuropePmcResult,
  parseCrossRefWork,
  classifyTier,
  extractSampleSize,
  extractRegistryIds,
  auditBibliography,
  auditEntry,
  toMarkdownReport,
  fetchReference,
  parseCitationText,
  DEMO_BIBLIOGRAPHIES,
} from '../src/lib/evidence-engine.mjs';

const ROOT = new URL('..', import.meta.url);
const read = (relative) => readFileSync(new URL(relative, ROOT), 'utf8');

const rctEntry = {
  id: 't1',
  title:
    'Magnesium bisglycinate and sleep onset latency: a randomized, double-blind, placebo-controlled trial (NCT04823260)',
  abstract: 'Randomized, double-blind, placebo-controlled trial in 80 healthy adult participants over 8 weeks.',
  journal: 'Example Journal of Clinical Nutrition',
  year: 2021,
  pubTypes: ['Journal Article'],
};

// ---------------------------------------------------------------------------
// Identifier extraction
// ---------------------------------------------------------------------------

test('extractIdentifiers: a single DOI is recognised', () => {
  const ids = extractIdentifiers('10.3389/fnut.2022.868640');
  assert.equal(ids.length, 1);
  assert.equal(ids[0].type, 'doi');
  assert.equal(ids[0].value, '10.3389/fnut.2022.868640');
});

test('extractIdentifiers: a PMID label is recognised', () => {
  const ids = extractIdentifiers('PMID: 35479740');
  assert.deepEqual(ids, [{ type: 'pmid', value: '35479740', label: 'PMID:35479740' }]);
});

test('extractIdentifiers: a PubMed URL is recognised', () => {
  const ids = extractIdentifiers('https://pubmed.ncbi.nlm.nih.gov/35479740/');
  assert.equal(ids.length, 1);
  assert.equal(ids[0].type, 'pmid');
  assert.equal(ids[0].value, '35479740');
});

test('extractIdentifiers: a doi.org URL is recognised as a DOI', () => {
  const ids = extractIdentifiers('see https://doi.org/10.1038/s41596-019-0128-8.');
  assert.equal(ids.length, 1);
  assert.equal(ids[0].type, 'doi');
  assert.equal(ids[0].value, '10.1038/s41596-019-0128-8');
});

test('extractIdentifiers: a trailing period is trimmed from the DOI', () => {
  const ids = extractIdentifiers('Reference: 10.1000/xyz123.');
  assert.equal(ids[0].value, '10.1000/xyz123');
});

test('extractIdentifiers: duplicates are removed, including the same PMID in two forms', () => {
  const ids = extractIdentifiers(
    'PMID: 35479740, https://pubmed.ncbi.nlm.nih.gov/35479740/ and 10.3389/fnut.2022.868640 plus 10.3389/FNUT.2022.868640',
  );
  assert.equal(ids.length, 2);
  assert.deepEqual(ids.map((entry) => entry.type), ['pmid', 'doi']);
});

test('extractIdentifiers: the list is capped at 20 entries', () => {
  const lines = Array.from({ length: 30 }, (_, index) => `10.1000/test-${index + 1}`);
  const ids = extractIdentifiers(lines.join('\n'));
  assert.equal(ids.length, MAX_IDENTIFIERS);
  assert.equal(ids.length, 20);
  assert.equal(ids[19].value, '10.1000/test-20');
});

test('extractIdentifiers: empty or non-identifier text returns an empty list', () => {
  assert.deepEqual(extractIdentifiers(''), []);
  assert.deepEqual(extractIdentifiers('no identifier on this line'), []);
});

test('query builders: Europe PMC query and both URLs are encoded', () => {
  assert.equal(buildEuropePmcQuery({ type: 'pmid', value: '35479740' }), 'EXT_ID:35479740 AND SRC:MED');
  assert.equal(buildEuropePmcQuery({ type: 'doi', value: '10.1000/abc' }), 'DOI:"10.1000/abc"');
  assert.ok(buildEuropePmcUrl({ type: 'pmid', value: '35479740' }).includes('resultType=core&format=json'));
  assert.equal(buildCrossRefUrl('10.1000/abc'), 'https://api.crossref.org/works/10.1000%2Fabc');
});

// ---------------------------------------------------------------------------
// Classification
// ---------------------------------------------------------------------------

test('classifyTier: human randomised controlled trial', () => {
  assert.equal(classifyTier(rctEntry), 'HUMAN_RCT');
});

test('classifyTier: systematic review and meta-analysis', () => {
  assert.equal(
    classifyTier({
      title: 'Nutritional interventions and sleep quality: a systematic review and meta-analysis of randomized trials',
      abstract: 'Pooled analysis of 18 randomized controlled trials in adults.',
    }),
    'SYSTEMATIC_REVIEW_META',
  );
});

test('classifyTier: animal model on C57BL/6 mice', () => {
  assert.equal(
    classifyTier({
      title: 'Oral extract and hepatic lipids in C57BL/6 mice fed a high-fat diet',
      abstract: 'Male C57BL/6 mice were assigned to a high-fat diet for 8 weeks.',
    }),
    'PRECLINICAL_ANIMAL',
  );
});

test('classifyTier: Caco-2 cell monolayer is in vitro', () => {
  assert.equal(
    classifyTier({
      title: 'Permeability of a polyphenol extract across Caco-2 cells',
      abstract: 'Caco-2 cell culture was incubated for 120 minutes at three concentrations.',
    }),
    'PRECLINICAL_IN_VITRO',
  );
});

test('classifyTier: medRxiv record is a preprint', () => {
  assert.equal(
    classifyTier({
      title: 'Nutrient blend and perceived energy: a pilot report',
      journal: 'medRxiv',
      isPreprint: true,
      pubTypes: ['preprint'],
    }),
    'PREPRINT_UNREVIEWED',
  );
});

test('classifyTier: a record with no design term is unclassified', () => {
  assert.equal(classifyTier({ title: 'A note on vitamin analysis', abstract: 'Methods are described.' }), 'UNCLASSIFIED');
});

test('classifyTier: a mouse study that mentions randomised is never a human RCT', () => {
  const tier = classifyTier({
    title: 'Effects of a carotenoid on retinal function in mice: a randomized, double-blind, placebo-controlled study',
    abstract: 'C57BL/6 mice were randomized to extract or vehicle for 6 weeks.',
  });
  assert.equal(tier, 'PRECLINICAL_ANIMAL');
  assert.notEqual(tier, 'HUMAN_RCT');
});

test('classifyTier: a human RCT whose abstract cites mouse background work stays a human RCT', () => {
  const tier = classifyTier({
    title:
      'Oral Administration of Nicotinamide Mononucleotide Is Safe and Efficiently Increases Blood NAD Levels in Healthy Subjects.',
    abstract:
      'Previous mouse models showed that NMN administration can increase NAD in various organs. In this study, we conducted a placebo-controlled, randomized, double blind, parallel-group trial in thirty healthy subjects.',
    journal: 'Example Frontiers in Nutrition',
    year: 2022,
    pubTypes: ['Journal Article'],
  });
  assert.equal(tier, 'HUMAN_RCT');
});

test('classifyTier: an open-label human pilot without placebo is human non-RCT', () => {
  assert.equal(
    classifyTier({
      title: 'An open-label pilot study of a multi-ingredient formula in 14 adults',
      abstract: 'Fourteen participants took the formula for 30 days in an open-label pilot.',
    }),
    'HUMAN_NON_RCT',
  );
});

// ---------------------------------------------------------------------------
// Signals
// ---------------------------------------------------------------------------

test('extractSampleSize: detects n = and the described count', () => {
  assert.equal(extractSampleSize('randomised trial (n = 80)'), 80);
  assert.equal(extractSampleSize('including 120 participants randomised to two arms'), 120);
  assert.equal(extractSampleSize('no count here'), null);
});

test('extractRegistryIds: NCT, ISRCTN, EUCTR, UMIN, ACTRN and CTRI identifiers', () => {
  const ids = extractRegistryIds(
    'NCT04823260; ISRCTN13345678; EUCTR2018-001234-56; UMIN000034567; ACTRN12619000012345; CTRI/2019/01/012345',
  );
  assert.equal(ids.length, 6);
  assert.ok(ids.includes('NCT04823260'));
  assert.ok(ids.includes('EUCTR2018-001234-56'));
});

test('auditEntry: a retracted record carries a WARN flag (AP-M19)', () => {
  const row = auditEntry({
    title: 'Retraction: magnesium and sleep latency in adults',
    pubTypes: ['Retracted Publication', 'Journal Article'],
  });
  assert.equal(row.signals.retracted, true);
  assert.ok(row.flags.some((flag) => flag.code === 'AP-M19' && flag.status === 'WARN'));
});

test('auditEntry: a small sample below 30 raises an INFO pilot flag (AP-M18)', () => {
  const row = auditEntry({
    title: 'An open-label pilot study of a formula in adults',
    abstract: 'Fourteen participants were enrolled; n = 14 completed.',
  });
  assert.equal(row.signals.sampleSize, 14);
  assert.ok(row.flags.some((flag) => flag.code === 'AP-M18' && flag.status === 'INFO'));
});

test('auditEntry: industry funding produces the neutral INFO sentence', () => {
  const row = auditEntry({
    title: 'A randomized, double-blind, placebo-controlled trial of vitamin D3 in 90 adults',
    abstract: 'Study medication was manufactured by a sponsor; two authors are employees of the manufacturer.',
  });
  const flag = row.flags.find((item) => item.code === 'FUND');
  assert.ok(flag);
  assert.equal(flag.status, 'INFO');
  assert.equal(flag.message, 'Industry funding or author affiliation disclosed — verify independent replication.');
});

test('auditEntry: a preclinical entry raises an AP-M06 INFO flag', () => {
  const row = auditEntry({
    title: 'Hepatic lipids in Sprague-Dawley rats after oral gavage',
    abstract: 'Male Sprague-Dawley rats received 20 mg/kg for 4 weeks.',
  });
  assert.equal(row.tier, 'PRECLINICAL_ANIMAL');
  assert.ok(row.flags.some((flag) => flag.code === 'AP-M06' && flag.status === 'INFO'));
});

// ---------------------------------------------------------------------------
// Portfolio synthesis (guardrail 2)
// ---------------------------------------------------------------------------

test('auditBibliography: three human RCTs produce PASS with the ingredient-level note (guardrail 2)', () => {
  const audit = auditBibliography([
    rctEntry,
    { ...rctEntry, id: 't2', title: 'Creatine monohydrate and muscle creatine: a randomized, double-blind, placebo-controlled trial' },
    { ...rctEntry, id: 't3', title: 'L-theanine and sleep quality: a randomized, double-blind, placebo-controlled trial' },
  ]);
  assert.equal(audit.total, 3);
  assert.equal(audit.counts.HUMAN_RCT, 3);
  assert.equal(audit.status, 'PASS');
  assert.ok(audit.notes.some((note) => note.startsWith('AP-M09')));
  assert.ok(audit.notes.some((note) => note.startsWith('AP-M06')));
  assert.equal(audit.percentages.humanRctMeta, 100);
  assert.equal(audit.percentages.preclinical, 0);
});

test('auditBibliography: the citation-laundered demo is a WARN with AP-M06 and AP-M19 flags', () => {
  const demo = DEMO_BIBLIOGRAPHIES.find((item) => item.id === 'laundered');
  const audit = auditBibliography(demo.entries);
  assert.equal(audit.total, 6);
  assert.equal(audit.status, 'WARN');
  assert.ok(audit.notes.some((note) => note.startsWith('AP-M06')));
  assert.ok(audit.notes.some((note) => note.startsWith('AP-M19')));
  const codes = new Set(audit.entries.flatMap((row) => row.flags.map((flag) => flag.code)));
  assert.ok(codes.has('AP-M06'));
  assert.ok(codes.has('AP-M18'));
  assert.ok(codes.has('AP-M19'));
  assert.equal(audit.percentages.preclinical, 67);
  assert.equal(
    audit.percentages.humanRctMeta +
      audit.percentages.humanNonRct +
      audit.percentages.preclinical +
      audit.percentages.preprintUnclassified,
    100,
  );
});

test('auditBibliography: the mixed ingredient-evidence demo stays a PASS with ingredient evidence', () => {
  const demo = DEMO_BIBLIOGRAPHIES.find((item) => item.id === 'mixed');
  const audit = auditBibliography(demo.entries);
  assert.equal(audit.total, 3);
  assert.equal(audit.counts.HUMAN_RCT, 2);
  assert.equal(audit.counts.SYSTEMATIC_REVIEW_META, 1);
  assert.equal(audit.status, 'PASS');
  assert.equal(audit.percentages.humanRctMeta, 100);
});

test('auditBibliography: the robust demo classifies four human RCTs and names registry identifiers', () => {
  const demo = DEMO_BIBLIOGRAPHIES.find((item) => item.id === 'robust');
  const audit = auditBibliography(demo.entries);
  assert.equal(audit.counts.HUMAN_RCT, 4);
  assert.equal(audit.status, 'PASS');
  const registries = audit.entries.flatMap((row) => row.signals.trialRegistries ?? []);
  assert.ok(registries.includes('NCT04823261'));
  assert.ok(registries.includes('ISRCTN13345678'));
  assert.ok(audit.entries.every((row) => (row.signals.sampleSize ?? 0) >= 80));
});

test('auditBibliography: an empty list returns INFO with no percentages error', () => {
  const audit = auditBibliography([]);
  assert.equal(audit.total, 0);
  assert.equal(audit.status, 'INFO');
  assert.deepEqual(audit.percentages, { humanRctMeta: 0, humanNonRct: 0, preclinical: 0, preprintUnclassified: 0 });
});

test('toMarkdownReport: contains the portfolio line and one row per record', () => {
  const demo = DEMO_BIBLIOGRAPHIES.find((item) => item.id === 'mixed');
  const markdown = toMarkdownReport(auditBibliography(demo.entries));
  assert.ok(markdown.includes('Portfolio: 100% Human RCT / Meta-Analysis'));
  assert.ok(markdown.includes('| Record | Tier | Year | Signals | Flags |'));
  assert.equal(markdown.split('\n').filter((line) => line.startsWith('| ') && !line.startsWith('| Record')).length, 4);
});

// ---------------------------------------------------------------------------
// Parsers and live lookup plumbing (injected fetch, no network)
// ---------------------------------------------------------------------------

test('parseEuropePmcResult: maps a core result into the entry shape', () => {
  const entry = parseEuropePmcResult({
    id: '35479740',
    source: 'MED',
    pmid: '35479740',
    doi: '10.3389/fnut.2022.868640',
    title: 'Oral Administration of Nicotinamide Mononucleotide in Healthy Subjects.',
    abstractText: 'Randomized, double-blind, placebo-controlled trial in 10 healthy men.',
    journalInfo: { journal: { title: 'Frontiers in Nutrition' } },
    pubYear: '2022',
    pubTypeList: { pubType: ['research-article', 'Journal Article'] },
    isOpenAccess: 'Y',
    citedByCount: 96,
    grantsList: { grant: [{ grantId: '1' }, { grantId: '2' }] },
  });
  assert.equal(entry.pmid, '35479740');
  assert.equal(entry.journal, 'Frontiers in Nutrition');
  assert.equal(entry.year, 2022);
  assert.equal(entry.grants, 2);
  assert.equal(entry.isOpenAccess, true);
  assert.deepEqual(entry.pubTypes, ['research-article', 'Journal Article']);
});

test('parseCrossRefWork: maps a work message into the entry shape', () => {
  const entry = parseCrossRefWork({
    DOI: '10.1000/abc',
    title: ['A crossref record'],
    'container-title': ['Example Journal'],
    issued: { 'date-parts': [[2019, 5, 1]] },
    type: 'journal-article',
    'is-referenced-by-count': 12,
  });
  assert.equal(entry.doi, '10.1000/abc');
  assert.equal(entry.journal, 'Example Journal');
  assert.equal(entry.year, 2019);
  assert.equal(entry.citedByCount, 12);
});

test('fetchReference: a Europe PMC hit returns the parsed entry without any fallback', async () => {
  const calls = [];
  const fetchImpl = async (url) => {
    calls.push(url);
    return {
      status: 200,
      ok: true,
      json: async () => ({
        resultList: {
          result: [
            {
              pmid: '35479740',
              doi: '10.3389/fnut.2022.868640',
              title: 'Oral Administration of Nicotinamide Mononucleotide in Healthy Subjects.',
              abstractText: 'Randomized, double-blind trial in 10 healthy men.',
              journalInfo: { journal: { title: 'Frontiers in Nutrition' } },
              pubYear: '2022',
              pubTypeList: { pubType: ['Journal Article'] },
            },
          ],
        },
      }),
    };
  };
  const outcome = await fetchReference({ type: 'pmid', value: '35479740' }, { fetchImpl });
  assert.equal(outcome.ok, true);
  assert.equal(outcome.entry.pmid, '35479740');
  assert.equal(calls.length, 1);
  assert.ok(calls[0].includes('ebi.ac.uk'));
});

test('fetchReference: a DOI absent from Europe PMC falls back to CrossRef', async () => {
  const calls = [];
  const fetchImpl = async (url) => {
    calls.push(url);
    if (url.includes('ebi.ac.uk')) {
      return { status: 200, ok: true, json: async () => ({ resultList: { result: [] } }) };
    }
    return {
      status: 200,
      ok: true,
      json: async () => ({
        message: { DOI: '10.1000/abc', title: ['A crossref record'], 'container-title': ['Example Journal'] },
      }),
    };
  };
  const outcome = await fetchReference({ type: 'doi', value: '10.1000/abc' }, { fetchImpl });
  assert.equal(outcome.ok, true);
  assert.equal(outcome.entry.source, 'crossref');
  assert.equal(calls.length, 2);
  assert.ok(calls[1].includes('api.crossref.org'));
});

test('fetchReference: rate limit, missing DOI and network failure return clean errors', async () => {
  const rateLimited = await fetchReference(
    { type: 'pmid', value: '1' },
    { fetchImpl: async () => ({ status: 429, ok: false, json: async () => ({}) }) },
  );
  assert.equal(rateLimited.ok, false);
  assert.match(rateLimited.error, /429/);

  const notFound = await fetchReference(
    { type: 'doi', value: '10.1000/missing' },
    {
      fetchImpl: async (url) =>
        url.includes('ebi.ac.uk')
          ? { status: 200, ok: true, json: async () => ({ resultList: { result: [] } }) }
          : { status: 404, ok: false, json: async () => ({}) },
    },
  );
  assert.equal(notFound.ok, false);
  assert.match(notFound.error, /not found/i);

  const offline = await fetchReference(
    { type: 'pmid', value: '1' },
    { fetchImpl: async () => { throw new Error('network down'); } },
  );
  assert.equal(offline.ok, false);
  assert.match(offline.error, /failed/i);
});

test('parseCitationText: blank-line blocks and a JSON array both parse into entries', () => {
  const text = parseCitationText('First title\nAbstract of the first record.\n\nSecond title\nAbstract of the second.');
  assert.equal(text.length, 2);
  assert.equal(text[0].title, 'First title');
  const json = parseCitationText(JSON.stringify([{ title: 'A', abstract: 'B' }, { title: 'C', abstract: 'D' }]));
  assert.equal(json.length, 2);
  assert.equal(json[1].title, 'C');
});

// ---------------------------------------------------------------------------
// Page and content gates (AP-M30, AP-M31, CSP scoping, demo hygiene)
// ---------------------------------------------------------------------------

test('AP-M30: the page states that p-AV is invalid on flavoured and pigmented oils (krill)', () => {
  const source = read('src/pages/specs/ap-m30.astro');
  assert.match(source, /p-anisidine test is analytically invalid/i);
  assert.match(source, /flavoured/);
  assert.match(source, /krill/i);
  assert.match(source, /astaxanthin/i);
  assert.match(source, /TOTOX = 2 x PV \+ p-AV/);
  assert.match(source, /5\.0 meq O<sub>2<\/sub>\/kg/);
});

test('AP-M31: the page carries Regulation (EU) 2025/40 with the 12 August 2026 and 1 January 2030 dates', () => {
  const source = read('src/pages/specs/ap-m31.astro');
  assert.ok(source.includes('Regulation (EU) 2025/40'));
  assert.ok(source.includes('12 August 2026'));
  assert.ok(source.includes('1 January 2030'));
  assert.ok(source.includes('12 August 2028'));
  assert.ok(source.includes('40 °C / 75% RH'));
  assert.match(source, /WVTR/);
});

test('evidence-check page: embed bar, three offline demos, exports, three SSR tables and JSON-LD nodes', () => {
  const source = read('src/pages/evidence-check.astro');
  assert.match(source, /id="embed-bar"/);
  for (const label of [
    'Load robust human RCT bibliography',
    'Load citation-laundered bibliography',
    'Load mixed ingredient-evidence bibliography',
    'Fetch &amp; Audit Live Metadata',
    'Copy Markdown Evidence Table',
    'Export JSON Audit',
  ]) {
    assert.ok(source.includes(label), `missing button label ${label}`);
  }
  assert.ok((source.match(/<table/g) ?? []).length >= 2);
  assert.match(source, /'@type': 'SoftwareApplication'/);
  assert.match(source, /'@type': 'TechArticle'/);
  assert.match(source, /Evidence hierarchy/);
  assert.match(source, /Methodological limitations/);
  assert.match(source, /Cochrane RoB 2/);
  assert.ok(source.includes('Offline Paste Mode'));
  assert.ok((source.match(/textContent/g) ?? []).length > 5);
  assert.ok(!source.includes('innerHTML'));
});

test('CSP scoping: only /evidence-check widens connect-src; the default policy stays self', () => {
  const layout = read('src/layouts/BaseLayout.astro');
  assert.ok(layout.includes("connect-src 'self'"));
  assert.ok(!/connect-src 'self' https?:/.test(layout), 'the default policy must not whitelist a remote origin');
  const page = read('src/pages/evidence-check.astro');
  assert.ok(page.includes('cspConnectExtra="https://www.ebi.ac.uk https://api.crossref.org"'));
  const others = [
    'src/pages/coa-check.astro',
    'src/pages/scan.astro',
    'src/pages/audit.astro',
    'src/pages/index.astro',
    'src/pages/specs/ap-m01.astro',
  ];
  for (const file of others) {
    assert.ok(!read(file).includes('cspConnectExtra'), `${file} must keep the default CSP`);
  }
});

test('demo bibliographies: no brand name and no real citation identifier', () => {
  const text = JSON.stringify(DEMO_BIBLIOGRAPHIES);
  assert.ok(text.includes('Example Journal'));
  assert.ok(!/10\.\d{4,9}\//.test(text), 'demo records must not carry a real DOI');
  assert.ok(!/PMID:?\s*\d{5,}/.test(text), 'demo records must not carry a real PMID');
  assert.equal(DEMO_BIBLIOGRAPHIES.length, 3);
  assert.equal(EVIDENCE_TIERS.length, 7);
});
