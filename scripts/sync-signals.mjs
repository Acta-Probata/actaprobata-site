#!/usr/bin/env node
// Official regulatory signal sync. Reads public government sources only (no vendor feed, no synthetic
// alert) and writes src/data/signals.json. A source that does not answer is recorded as unavailable:
// the signals already archived are never destroyed by a failed run.
//
//   node scripts/sync-signals.mjs [--check]   (--check: probe the sources without writing)

import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const TARGET = join(ROOT, 'src', 'data', 'signals.json');
const CHECK_ONLY = process.argv.includes('--check');
const USER_AGENT = 'ActaProbata-Signals/1.0 (https://actaprobata.org; editorial@actaprobata.org)';
const WINDOW = 50;

const today = new Date();
const isoDate = (value) => {
  if (!value) return null;
  const text = String(value).trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(text)) return text.slice(0, 10);
  const compact = /^(\d{4})(\d{2})(\d{2})$/.exec(text);
  return compact ? `${compact[1]}-${compact[2]}-${compact[3]}` : null;
};
const sixMonthsAgo = new Date(today.getTime() - 420 * 24 * 3600 * 1000).toISOString().slice(0, 10);

// ---------------------------------------------------------------------------
// Category mapping: the official motif decides, never an interpretation.
// ---------------------------------------------------------------------------

const CATEGORY_RULES = [
  {
    category: 'heavy_metals',
    ap_codes: ['AP-M05'],
    pattern: /(lead|arsenic|cadmium|mercury|plomb|mercure|métaux lourds|metaux lourds|heavy metal|nickel)/i,
  },
  {
    category: 'microbiological',
    ap_codes: ['AP-M05', 'AP-M17'],
    pattern: /(salmonella|listeria|clostridium|botul|escherichia|e\. ?coli|coliform|moisissure|levure|mou?ld|staphylococc|bacillus cereus|microbio|bactér|bacter|shigella|cronobacter)/i,
  },
  {
    category: 'undeclared_api',
    ap_codes: ['AP-M17', 'AP-M33'],
    pattern: /(sildenafil|tadalafil|vardenafil|sibutramine|phenolphthalein|phénolphtaléine|dmaa|dmha|higenamine|yohimbine|synephrine|éphédrine|ephedrine|corticoïde|corticosteroid|prednisolone|dexaméthasone|substance interdite|substance médicamenteuse|principe actif|pharmacologiquement active|non déclaré.*médicament|anorexigène|diurétique interdit)/i,
  },
  {
    category: 'unauthorized_novel_food',
    ap_codes: ['AP-M33', 'AP-M36'],
    pattern: /(nouvel aliment|novel food|plante absente|plantes autorisées|liste des plantes|cannabidiol|\bcbd\b|\bthc\b|kratom|mitragyna|tianeptine|phénibut|phenibut|non autorisé|unauthoriz|unapprov|new dietary ingredient|illegal substance)/i,
  },
  {
    category: 'allergen_labeling',
    ap_codes: ['AP-M17'],
    pattern: /(allerg|undeclared|non déclaré|non mentionn|not listed|not declared|mislabel|étiquet|ingredients statement|milk|lait|soja|soy|gluten|sulfite|œuf|\begg|peanut|arachide|sesame|sésame|fruit[s]? à coque|tree nut)/i,
  },
];

export function categorize(motif) {
  const text = String(motif ?? '');
  for (const rule of CATEGORY_RULES) {
    if (rule.pattern.test(text)) return { category: rule.category, ap_codes: rule.ap_codes };
  }
  return { category: 'other', ap_codes: [] };
}

// Remove firm and brand tokens from a free-text motif, normalise punctuation and length.
export function sanitizeMotif(text, names = []) {
  let value = String(text ?? '');
  for (const name of names) {
    const clean = String(name ?? '').trim();
    if (clean.length < 3) continue;
    const escaped = clean.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    value = value.replace(new RegExp(escaped, 'gi'), '[withheld]');
    for (const token of clean.split(/[\s,.;:()]+/)) {
      if (token.length < 5) continue;
      if (/^\d+$/.test(token)) continue;
      const tokenEscaped = token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      value = value.replace(new RegExp(`\\b${tokenEscaped}\\b`, 'gi'), '[withheld]');
    }
  }
  value = value
    .replace(/\s+/g, ' ')
    .replace(/!/g, '.')
    .replace(/[«»"]/g, '')
    .replace(/\.\s*\./g, '.')
    .trim();
  if (value.length > 320) value = `${value.slice(0, 317).trimEnd()}...`;
  return value.charAt(0).toUpperCase() + value.slice(1);
}

// ---------------------------------------------------------------------------
// Source adapters
// ---------------------------------------------------------------------------

async function fetchJson(url, timeoutMs = 25000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, { headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' }, signal: controller.signal });
    if (!response.ok) return { ok: false, status: response.status };
    const payload = await response.json();
    return { ok: true, status: response.status, payload };
  } catch (error) {
    return { ok: false, status: 0, error: String(error?.message ?? error) };
  } finally {
    clearTimeout(timer);
  }
}

async function fromOpenFda() {
  const search = encodeURIComponent(`product_description:("dietary supplement" OR capsules OR vitamins OR minerals) AND report_date:[${sixMonthsAgo.replace(/-/g, '')} TO ${today.toISOString().slice(0, 10).replace(/-/g, '')}]`);
  const url = `https://api.fda.gov/food/enforcement.json?search=${search}&sort=report_date:desc&limit=60`;
  const result = await fetchJson(url);
  if (!result.ok) return { source: 'openFDA', ok: false, status: result.status, records: [] };
  const rows = Array.isArray(result.payload?.results) ? result.payload.results : [];
  const records = rows
    .filter((row) => row.recall_number && (row.report_date || row.recall_initiation_date))
    .map((row) => {
      const motif = sanitizeMotif(row.reason_for_recall ?? '', [row.recalling_firm]);
      const { category, ap_codes } = categorize(row.reason_for_recall ?? '');
      return {
        source: 'openFDA',
        source_ref: String(row.recall_number),
        source_url: `https://api.fda.gov/food/enforcement.json?search=recall_number:%22${encodeURIComponent(row.recall_number)}%22`,
        published_date: isoDate(row.report_date) ?? isoDate(row.recall_initiation_date),
        jurisdiction: 'US',
        category,
        ap_codes,
        summary: `FDA enforcement report ${row.recall_number} (${row.classification ?? 'unclassified'}): ${motif}`,
        summary_language: 'en',
        official_motif: motif,
      };
    });
  return { source: 'openFDA', ok: true, status: result.status, total: result.payload?.meta?.results?.total ?? rows.length, records };
}

async function fromRappelConso() {
  const base = 'https://data.economie.gouv.fr/api/explore/v2.1/catalog/datasets/rappelconso-v2-gtin-espaces/records';
  const params = new URLSearchParams({
    where: `sous_categorie_produit="aliments diététiques et nutrition" AND date_publication >= date'${sixMonthsAgo}'`,
    order_by: 'date_publication desc',
    limit: '60',
    select:
      'numero_fiche,date_publication,categorie_produit,sous_categorie_produit,motif_rappel,risques_encourus,nature_juridique_rappel,lien_vers_la_fiche_rappel,marque_produit,libelle',
  });
  const result = await fetchJson(`${base}?${params.toString()}`);
  if (!result.ok) return { source: 'RappelConso', ok: false, status: result.status, records: [] };
  const rows = Array.isArray(result.payload?.results) ? result.payload.results : [];
  const records = rows
    .filter((row) => row.numero_fiche)
    .map((row) => {
      const motifSource = [row.motif_rappel, row.risques_encourus].filter(Boolean).join(' — ');
      const motif = sanitizeMotif(motifSource, [row.marque_produit, row.libelle]);
      const { category, ap_codes } = categorize(motifSource);
      const fiche = String(row.numero_fiche);
      return {
        source: 'RappelConso',
        source_ref: fiche,
        source_url: /^https:\/\/rappel\.conso\.gouv\.fr\/fiche-rappel\/\d+\/[a-z]+$/.test(String(row.lien_vers_la_fiche_rappel ?? ''))
          ? row.lien_vers_la_fiche_rappel
          : `https://rappel.conso.gouv.fr/fiche-rappel/${encodeURIComponent(fiche)}`,
        published_date: isoDate(row.date_publication),
        jurisdiction: 'FR',
        category,
        ap_codes,
        summary: `DGCCRF RappelConso notice ${fiche} (${row.nature_juridique_rappel ?? 'voluntary'}): ${motif}`,
        summary_language: 'fr',
        official_motif: motif,
      };
    });
  return { source: 'RappelConso', ok: true, status: result.status, total: result.payload?.total_count ?? rows.length, records };
}

// The EU RASFF Window publishes no open JSON feed: its search screen is a web application behind a
// session. We probe it honestly and never scrape it.
async function probeRasff() {
  const result = await fetchJson('https://webgate.ec.europa.eu/rasff-window/screen/search', 15000);
  return {
    source: 'RASFF',
    ok: false,
    status: result.status,
    note: 'The European Commission RASFF Window exposes a session-based search screen and no open JSON feed; no scraping is performed and no signal is derived from it.',
    records: [],
  };
}

// ---------------------------------------------------------------------------
// Merge with the archive, ids are immutable
// ---------------------------------------------------------------------------

function loadArchive() {
  if (!existsSync(TARGET)) return { signals: [], sources: [] };
  try {
    const parsed = JSON.parse(readFileSync(TARGET, 'utf8'));
    return { signals: Array.isArray(parsed.signals) ? parsed.signals : [], sources: Array.isArray(parsed.sources) ? parsed.sources : [] };
  } catch {
    return { signals: [], sources: [] };
  }
}

const year = today.getUTCFullYear();
const archive = loadArchive();
const nextId = (() => {
  let max = 0;
  for (const entry of archive.signals) {
    const match = /^AP-SIG-(\d{4})-(\d+)$/.exec(entry.id ?? '');
    if (match) max = Math.max(max, Number(match[2]));
  }
  const existing = archive.signals.map((entry) => entry.id);
  let counter = max;
  return (currentYear) => {
    counter += 1;
    const id = `AP-SIG-${currentYear}-${String(counter).padStart(4, '0')}`;
    while (existing.includes(id)) {
      counter += 1;
    }
    return id;
  };
})();

const results = [await fromOpenFda(), await fromRappelConso(), await probeRasff()];
const sourcesStatus = results.map((entry) => ({
  id: entry.source,
  status: entry.ok ? 'ok' : entry.status === 0 ? 'unreachable' : `http_${entry.status}`,
  http_status: entry.status || null,
  records_seen: entry.ok ? entry.records.length : 0,
  total_reported: entry.total ?? null,
  ...(entry.note ? { note: entry.note } : {}),
}));

if (CHECK_ONLY) {
  console.log(JSON.stringify({ check: true, sources: sourcesStatus }, null, 2));
  process.exit(0);
}

const fetched = results.flatMap((entry) => entry.records).filter((record) => record.published_date && record.source_ref);
const available = results.some((entry) => entry.ok);

// Old signals stay untouched; a source that fails keeps its archived entries.
const byRef = new Map(archive.signals.map((entry) => [`${entry.source}|${entry.source_ref}`, entry]));
let newCount = 0;
for (const record of fetched) {
  const key = `${record.source}|${record.source_ref}`;
  const previous = byRef.get(key);
  if (previous) {
    byRef.set(key, { ...previous, ...record, id: previous.id, first_seen: previous.first_seen ?? previous.published_date });
  } else {
    byRef.set(key, { id: null, first_seen: today.toISOString().slice(0, 10), ...record });
    newCount += 1;
  }
}

const ranked = [...byRef.values()].sort((a, b) => (a.published_date < b.published_date ? 1 : a.published_date > b.published_date ? -1 : a.id && b.id ? (a.id < b.id ? 1 : -1) : a.source_ref < b.source_ref ? 1 : -1));
const kept = ranked.slice(0, WINDOW).reverse();
// ids are assigned once, in publication order, to the records that entered the archive
for (const entry of kept) {
  if (entry.id === null) {
    const publishedYear = Number(entry.published_date.slice(0, 4));
    entry.id = nextId(publishedYear >= 2000 ? publishedYear : year);
  }
}
const added = kept.filter((entry) => entry.first_seen === today.toISOString().slice(0, 10)).map((entry) => entry.id);
kept.reverse();

const count = (field) => {
  const out = {};
  for (const entry of kept) {
    const values = Array.isArray(entry[field]) ? entry[field] : [entry[field]];
    for (const value of values) out[value] = (out[value] ?? 0) + 1;
  }
  return Object.fromEntries(Object.entries(out).sort((a, b) => b[1] - a[1]));
};

const payload = {
  schema_version: '1.0.0',
  generated_at: today.toISOString().replace(/\.\d+Z$/, 'Z'),
  window: { limit: WINDOW, since: sixMonthsAgo },
  redaction: 'Firm and brand names present in the official record are replaced by [withheld]; the official reference number and the official URL are kept so the record stays verifiable.',
  fields: {
    id: 'immutable identifier AP-SIG-YYYY-xxxx',
    source: 'openFDA | RappelConso',
    source_ref: 'official recall or notice number',
    source_url: 'official record URL',
    published_date: 'ISO date of the official publication',
    jurisdiction: 'US | FR | EU',
    category: 'undeclared_api | heavy_metals | microbiological | unauthorized_novel_food | allergen_labeling | other',
    ap_codes: 'AP-M specifications concerned by the motif',
    summary: 'factual sentence built from the official motif, verbatim language of the source',
  },
  sources: results.map((entry) => ({
    id: entry.source,
    name:
      entry.source === 'openFDA'
        ? 'openFDA Food Enforcement (U.S. Food and Drug Administration)'
        : entry.source === 'RappelConso'
          ? 'RappelConso (DGCCRF, data.economie.gouv.fr)'
          : 'RASFF Window (European Commission)',
    jurisdiction: entry.source === 'openFDA' ? 'US' : entry.source === 'RappelConso' ? 'FR' : 'EU',
    endpoint:
      entry.source === 'openFDA'
        ? 'https://api.fda.gov/food/enforcement.json'
        : entry.source === 'RappelConso'
          ? 'https://data.economie.gouv.fr/api/explore/v2.1/catalog/datasets/rappelconso-v2-gtin-espaces/records'
          : 'https://webgate.ec.europa.eu/rasff-window/screen/search',
    open_json_feed: entry.source !== 'RASFF',
    status: sourcesStatus.find((item) => item.id === entry.source).status,
    ...(entry.note ? { note: entry.note } : {}),
  })),
  counts: {
    total: kept.length,
    by_jurisdiction: count('jurisdiction'),
    by_category: count('category'),
    by_source: count('source'),
    by_ap_code: count('ap_codes'),
  },
  signals: kept,
};

if (!available && archive.signals.length > 0) {
  console.log('signals: every source unavailable, archive left as is');
  process.exit(0);
}

// A run that changes neither a signal nor a count must not rewrite the file: the weekly cron would
// otherwise commit a new timestamp every week.
let previousPayload = null;
try {
  previousPayload = JSON.parse(readFileSync(TARGET, 'utf8'));
} catch {
  previousPayload = null;
}
const signature = (value) => JSON.stringify({ counts: value?.counts, signals: value?.signals });
if (previousPayload && signature(previousPayload) === signature(payload)) {
  payload.generated_at = previousPayload.generated_at;
  payload.sources = previousPayload.sources;
}

mkdirSync(dirname(TARGET), { recursive: true });
const serialised = `${JSON.stringify(payload, null, 2)}\n`;
const previousText = existsSync(TARGET) ? readFileSync(TARGET, 'utf8') : '';
const changed = previousText !== serialised;
if (changed) {
  writeFileSync(TARGET, serialised);
  console.log(`signals: ${kept.length} signals written (${added.length} new, ${payload.counts.by_jurisdiction.US ?? 0} US, ${payload.counts.by_jurisdiction.FR ?? 0} FR)`);
} else {
  console.log(`signals: unchanged (${kept.length} signals)`);
}
console.log(JSON.stringify(sourcesStatus));
