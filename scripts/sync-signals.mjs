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
const HEURISTIC_METHOD = 'automated_heuristic_v2';
const SIGNALS_SCHEMA_VERSION = '1.2.0';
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
    // A microbiological recall is a sanitary finding, not a documentary anomaly: it never maps to AP-M05
    // (LOQ of heavy metals). It maps to AP-M11 (finished-product analytical control) only when the official
    // motif also states a documentary or analytical anomaly, and to [] (unmapped_safety_recall) otherwise.
    ap_codes: [],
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

const DOCUMENTARY_SIGNAL = /(analys|analy|testing|\blab\b|laborator|contr[oô]le|non déclaré|non declare|not declared|etiquet|étiquet|label|document|tra[çc]ab|ingredient|ingrédient|\bcoa\b|certificat)/i;

export function categorize(motif) {
  const text = String(motif ?? '');
  for (const rule of CATEGORY_RULES) {
    if (rule.pattern.test(text)) {
      if (rule.category === 'microbiological') {
        return { category: rule.category, ap_codes: DOCUMENTARY_SIGNAL.test(text) ? ['AP-M11'] : [] };
      }
      return { category: rule.category, ap_codes: rule.ap_codes };
    }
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
        official_record: {
          source: 'openFDA',
          source_ref: String(row.recall_number),
          source_url: `https://api.fda.gov/food/enforcement.json?search=recall_number:%22${encodeURIComponent(row.recall_number)}%22`,
          published_date: isoDate(row.report_date) ?? isoDate(row.recall_initiation_date),
          jurisdiction: 'US',
          official_classification: row.classification ?? null,
          language: 'en',
          official_motif: motif,
        },
        automated_classification: {
          category,
          candidate_ap_codes: ap_codes,
          method: HEURISTIC_METHOD,
          editable_via_correction: true,
        },
        editorial_review: { reviewed: false, reviewed_at: null, note: null },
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
        official_record: {
          source: 'RappelConso',
          source_ref: fiche,
          source_url: /^https:\/\/rappel\.conso\.gouv\.fr\/fiche-rappel\/\d+\/[a-z]+$/.test(String(row.lien_vers_la_fiche_rappel ?? ''))
            ? row.lien_vers_la_fiche_rappel
            : `https://rappel.conso.gouv.fr/fiche-rappel/${encodeURIComponent(fiche)}`,
          published_date: isoDate(row.date_publication),
          jurisdiction: 'FR',
          official_classification: row.nature_juridique_rappel ?? null,
          language: 'fr',
          official_motif: motif,
        },
        automated_classification: {
          category,
          candidate_ap_codes: ap_codes,
          method: HEURISTIC_METHOD,
          editable_via_correction: true,
        },
        editorial_review: { reviewed: false, reviewed_at: null, note: null },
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

if (process.argv.includes('--reclassify')) {
  const parsed = JSON.parse(readFileSync(TARGET, 'utf8'));
  const signals = Array.isArray(parsed.signals) ? parsed.signals : [];
  const reclassified = signals.map((entry) => {
    const { category, ap_codes } = categorize(entry.official_record?.official_motif ?? '');
    return {
      ...entry,
      automated_classification: {
        ...entry.automated_classification,
        category,
        candidate_ap_codes: ap_codes,
        method: HEURISTIC_METHOD,
      },
    };
  });
  const tally = (getter) => {
    const out = {};
    for (const entry of reclassified) {
      const raw = getter(entry);
      const values = Array.isArray(raw) ? raw : [raw];
      for (const value of values) out[value] = (out[value] ?? 0) + 1;
    }
    return Object.fromEntries(Object.entries(out).sort((a, b) => b[1] - a[1]));
  };
  const updated = {
    ...parsed,
    schema_version: SIGNALS_SCHEMA_VERSION,
    reclassified_at: new Date().toISOString().replace(/\.\d+Z$/, 'Z'),
    layers: {
      ...parsed.layers,
      automated_classification:
        'Automated heuristic mapping — not an official authority classification. category and candidate_ap_codes are produced by a published keyword rule (method automated_heuristic_v2: a microbiological recall never maps to AP-M05 and carries no AP code unless the motif also states a documentary or analytical anomaly, in which case it maps to AP-M11) and may be corrected: any reader may open a correction and it is recorded in editorial_review.',
    },
    counts: {
      total: reclassified.length,
      by_jurisdiction: tally((entry) => entry.official_record.jurisdiction),
      by_category: tally((entry) => entry.automated_classification.category),
      by_source: tally((entry) => entry.official_record.source),
      by_ap_code: tally((entry) => entry.automated_classification.candidate_ap_codes),
    },
    signals: reclassified,
  };
  writeFileSync(TARGET, `${JSON.stringify(updated, null, 2)}\n`);
  console.log(`reclassified ${reclassified.length} signals; by_category ${JSON.stringify(updated.counts.by_category)}; by_ap_code ${JSON.stringify(updated.counts.by_ap_code)}; ids kept: ${reclassified.every((entry) => /^AP-SIG-\d{4}-\d+$/.test(entry.id ?? ''))}`);
  process.exit(0);
}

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

const fetched = results.flatMap((entry) => entry.records).filter((record) => record.official_record?.published_date && record.official_record?.source_ref);
const available = results.some((entry) => entry.ok);

// Old signals stay untouched; a source that fails keeps its archived entries.
const refOf = (entry) => `${entry.official_record?.source ?? 'unknown'}|${entry.official_record?.source_ref ?? 'unknown'}`;
const byRef = new Map(archive.signals.map((entry) => [refOf(entry), entry]));
let newCount = 0;
for (const record of fetched) {
  const key = refOf(record);
  const previous = byRef.get(key);
  const identity = previous
    ? { id: previous.id, first_seen: previous.first_seen ?? previous.official_record?.published_date ?? record.official_record.published_date }
    : { id: null, first_seen: today.toISOString().slice(0, 10) };
  const review = previous?.editorial_review ?? record.editorial_review;
  byRef.set(key, { ...identity, ...record, editorial_review: review });
  if (!previous) newCount += 1;
}

const dateOf = (entry) => entry.official_record.published_date;
const ranked = [...byRef.values()].sort((a, b) => {
  if (dateOf(a) !== dateOf(b)) return dateOf(a) < dateOf(b) ? 1 : -1;
  if (a.id && b.id) return a.id < b.id ? 1 : -1;
  return refOf(a) < refOf(b) ? 1 : -1;
});
const kept = ranked.slice(0, WINDOW).reverse();
// ids are assigned once, in publication order, to the records that entered the archive
for (const entry of kept) {
  if (entry.id === null) {
    const publishedYear = Number(entry.official_record.published_date.slice(0, 4));
    entry.id = nextId(publishedYear >= 2000 ? publishedYear : year);
  }
}
const added = kept.filter((entry) => entry.first_seen === today.toISOString().slice(0, 10)).map((entry) => entry.id);
kept.reverse();

const count = (getter) => {
  const out = {};
  for (const entry of kept) {
    const raw = getter(entry);
    const values = Array.isArray(raw) ? raw : [raw];
    for (const value of values) out[value] = (out[value] ?? 0) + 1;
  }
  return Object.fromEntries(Object.entries(out).sort((a, b) => b[1] - a[1]));
};

const stamp = today.toISOString().replace(/\.\d+Z$/, 'Z');
const previousStamp = (() => {
  try {
    return JSON.parse(readFileSync(TARGET, 'utf8')).last_successful_sync_utc ?? null;
  } catch {
    return null;
  }
})();

const payload = {
  schema_version: SIGNALS_SCHEMA_VERSION,
  generated_at: stamp,
  last_successful_sync_utc: available ? stamp : previousStamp,
  window: { limit: WINDOW, since: sixMonthsAgo },
  layers: {
    official_record: 'Verbatim facts and direct URL published by the authority (openFDA or RappelConso). Firm and brand names are replaced by [withheld]; nothing is added.',
    automated_classification: 'Automated heuristic mapping — not an official authority classification. category and candidate_ap_codes are produced by a published keyword rule (method automated_heuristic_v2: a microbiological recall never maps to AP-M05 and carries no AP code unless the motif also states a documentary or analytical anomaly, in which case it maps to AP-M11) and may be corrected: any reader may open a correction and it is recorded in editorial_review.',
    editorial_review: 'Human review state of the entry. reviewed=false means no human has reviewed the automated classification yet; the official_record is never modified by a review.',
  },
  redaction: 'Firm and brand names present in the official record are replaced by [withheld]; the official reference number and the official URL are kept so the record stays verifiable.',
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
    by_jurisdiction: count((entry) => entry.official_record.jurisdiction),
    by_category: count((entry) => entry.automated_classification.category),
    by_source: count((entry) => entry.official_record.source),
    by_ap_code: count((entry) => entry.automated_classification.candidate_ap_codes),
  },
  signals: kept,
};

if (!available && archive.signals.length > 0) {
  console.log('signals: every source unavailable, archive left as is');
  process.exit(0);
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
