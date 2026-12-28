/**
 * Global coherence gate. Runs on the generated artefacts and on the built dist/ tree.
 * A single divergence fails the suite and therefore the deployment workflow.
 *
 * Scope: 42 identifiers AP-M01 to AP-M42, 42 published, 0 scheduled, across the machine
 * artefacts and the six pillar pages; no residual count string in the served pages; every
 * identifier cited by a tool exists as published; Croissant hashes match the built files.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { validateOpenCoaText } from '../src/lib/opencoa-validate.mjs';
import { NUTRIENTS, auditStack, toCanonical } from '../src/lib/audit-engine.mjs';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIST = join(ROOT, 'dist');

const read = (relative) => readFileSync(join(ROOT, relative), 'utf8');
const readJson = (relative) => JSON.parse(read(relative));

const ALL_IDS = Array.from({ length: 42 }, (_, index) => `AP-M${String(index + 1).padStart(2, '0')}`);
const PILLAR_ROUTES = [
  'formulation-physics',
  'regulatory',
  'commercial-patterns',
  'dosing',
  'coa-analytics',
  'clinical-evidence',
];

function distHtml(route) {
  const full = join(DIST, route, 'index.html');
  assert.ok(existsSync(full), `dist/${route}/index.html is missing: run npm run build before the test suite`);
  return readFileSync(full, 'utf8');
}

test('coherence: machine artefacts expose 42 identifiers, 42 published, 0 scheduled', () => {
  const api = readJson('public/api/v1/taxonomy.json');
  const dataset = readJson('public/data/ap-taxonomy-v1.0.json');

  for (const [label, doc] of [['/api/v1/taxonomy.json', api], ['/data/ap-taxonomy-v1.0.json', dataset]]) {
    assert.equal(doc.specifications.length, 42, `${label}: 42 published specifications expected`);
    assert.deepEqual(
      doc.specifications.map((entry) => entry.id),
      ALL_IDS,
      `${label}: the specification list must be exactly AP-M01 to AP-M42`,
    );
    assert.equal(doc.map.length, 42, `${label}: the identifier map must hold 42 entries`);
    assert.deepEqual(doc.map.map((entry) => entry.id), ALL_IDS, `${label}: map ids must be AP-M01 to AP-M42`);
    const published = doc.map.filter((entry) => entry.status === 'published');
    const scheduled = doc.map.filter((entry) => entry.status === 'scheduled');
    assert.equal(published.length, 42, `${label}: 42 published identifiers expected`);
    assert.equal(scheduled.length, 0, `${label}: 0 scheduled identifiers expected`);
    for (const pillar of doc.pillars) {
      assert.equal(pillar.scheduled.length, 0, `${label}: pillar ${pillar.id} still lists a scheduled identifier`);
      assert.ok(pillar.published.length > 0, `${label}: pillar ${pillar.id} lists no published identifier`);
    }
    const total = doc.pillars.reduce((sum, pillar) => sum + pillar.published.length, 0);
    assert.equal(total, 42, `${label}: the six pillars must sum to 42 published identifiers`);
  }
});

test('coherence: llms-full.txt carries the 42 specification sections', () => {
  const text = read('public/llms-full.txt');
  for (const id of ALL_IDS) {
    assert.ok(text.includes(`# ${id} · `), `llms-full.txt: section heading for ${id} is missing`);
  }
  assert.ok(text.includes('42 published'), 'llms-full.txt: the published count is not stated');
  const headings = text
    .split('\n')
    .filter((line) => /^# AP-M\d\d · /.test(line))
    .map((line) => line.slice(2, 8));
  assert.equal(new Set(headings).size, 42, 'llms-full.txt: the 42 specification identifiers must each have a heading');
});

test('coherence: the six pillar pages expose the 42 published identifiers and no scheduled badge', () => {
  const seen = new Set();
  for (const route of PILLAR_ROUTES) {
    const html = distHtml(`pillars/${route}`);
    const linked = [...html.matchAll(/href="\/specs\/(ap-m\d\d)\/"/g)].map((match) => match[1].toUpperCase());
    assert.ok(linked.length > 0, `pillars/${route}: no specification link found`);
    for (const id of new Set(linked)) seen.add(id);
    assert.ok(
      !/badge-neutral[^>]*>\s*Scheduled/i.test(html),
      `pillars/${route}: a Scheduled badge is still rendered`,
    );
    assert.ok(
      !html.includes('Scheduled — identifier reserved'),
      `pillars/${route}: residual placeholder row for a reserved identifier`,
    );
    const hasPart = html.match(/"hasPart":\s*(\[[\s\S]*?\])/) ?? html.match(/hasPart[\s\S]{0,40}/);
    assert.ok(hasPart, `pillars/${route}: CollectionPage hasPart is missing from the JSON-LD`);
  }
  assert.equal(seen.size, 42, 'the six pillar pages must cover AP-M01 to AP-M42 exactly once each');
  assert.deepEqual([...seen].sort(), ALL_IDS);
});

test('coherence: no served page carries a residual count string or a scheduled placeholder', () => {
  const routes = [
    '.',
    'taxonomy',
    'tools',
    'scan',
    'audit',
    'coa-check',
    'evidence-check',
    'stability-calc',
    'corrections-log',
    'standards/opencoa',
    ...PILLAR_ROUTES.map((route) => `pillars/${route}`),
  ];
  const forbidden = ['17 published', '24 published', '32 published', 'Scheduled — identifier reserved', 'identifier reserved'];
  for (const route of routes) {
    const html = distHtml(route);
    for (const needle of forbidden) {
      assert.ok(!html.includes(needle), `/${route}: residual string "${needle}" found in the served page`);
    }
  }
});

test('coherence: every AP-Mxx cited by a tool exists as published in taxonomy.json', () => {
  const api = readJson('public/api/v1/taxonomy.json');
  const statusById = Object.fromEntries(api.map.map((entry) => [entry.id, entry.status]));
  const tools = ['scan', 'audit', 'coa-check', 'evidence-check', 'stability-calc'];
  let cited = 0;
  for (const tool of tools) {
    const html = distHtml(tool);
    const ids = new Set([...html.matchAll(/\bAP-M(\d{2})\b/g)].map((match) => `AP-M${match[1]}`));
    for (const id of ids) {
      cited += 1;
      assert.equal(
        statusById[id],
        'published',
        `/${tool} cites ${id} which is not published in /api/v1/taxonomy.json`,
      );
    }
  }
  assert.ok(cited > 10, 'expected the tools to cite the specification identifiers');
});

test('coherence: croissant.json hashes and sizes match the built files byte for byte', () => {
  const croissant = readJson('public/data/croissant.json');
  assert.equal(croissant.distribution.length, 8, 'croissant distribution must list eight files');
  for (const entry of croissant.distribution) {
    const url = new URL(entry.contentUrl);
    const relative = url.pathname.replace(/^\//, '');
    const built = join(DIST, relative);
    assert.ok(existsSync(built), `dist/${relative} is missing`);
    const bytes = readFileSync(built);
    assert.equal(
      createHash('sha256').update(bytes).digest('hex'),
      entry.sha256,
      `croissant sha256 mismatch for ${relative}`,
    );
    assert.equal(String(bytes.length), entry.contentSize, `croissant contentSize mismatch for ${relative}`);
  }
});

test('coherence: the sitemap lists the 42 specification pages and the six pillar pages', () => {
  const sitemap = readFileSync(join(DIST, 'sitemap-0.xml'), 'utf8');
  for (const id of ALL_IDS) {
    assert.ok(sitemap.includes(`/specs/${id.toLowerCase()}/`), `sitemap: missing ${id}`);
  }
  for (const route of PILLAR_ROUTES) {
    assert.ok(sitemap.includes(`/pillars/${route}/`), `sitemap: missing pillar ${route}`);
  }
});

test('coherence: the dist tree carries no orphan specification page', () => {
  const built = readdirSync(join(DIST, 'specs')).filter((name) => /^ap-m\d\d$/.test(name));
  assert.equal(built.length, 42, 'dist/specs must hold exactly 42 specification pages');
  assert.deepEqual(built.sort(), ALL_IDS.map((id) => id.toLowerCase()));
});

test('coherence: machine artefacts and llms.txt carry no stale count and the canonical tool count', () => {
  const artefacts = [
    'data/croissant.json',
    'api/v1/openapi.json',
    'api/v1/index.json',
    'api/v1/api-catalog.json',
    'llms.txt',
  ];
  const stale = [/\b17\s+published\b/i, /\b24\s+published\b/i, /\b32\s+published\b/i];
  const wrongToolCounts = [
    /\b(four|4)\s+(standalone\s+)?(forensic\s+)?tools\b/i,
    /\b(seven|7)\s+(standalone\s+)?(forensic\s+)?tools\b/i,
    /Five tools are live/i,
  ];
  for (const relative of artefacts) {
    const full = join(DIST, relative);
    assert.ok(existsSync(full), `dist/${relative} is missing: run npm run build before the test suite`);
    const text = readFileSync(full, 'utf8');
    for (const pattern of stale) {
      assert.ok(!pattern.test(text), `dist/${relative} still carries a stale count (${pattern})`);
    }
    for (const pattern of wrongToolCounts) {
      assert.ok(!pattern.test(text), `dist/${relative} carries a wrong tool count (${pattern})`);
    }
  }
  const llms = readFileSync(join(DIST, 'llms.txt'), 'utf8');
  assert.ok(llms.includes('Five standalone forensic tools'), 'llms.txt must state the five standalone tools');
  assert.ok(llms.includes('six interactive client-side utilities in total'), 'llms.txt must state the six utilities');
  assert.ok(llms.includes('One embedded OpenCOA') || llms.includes('plus one embedded OpenCOA v1.0 schema validator'));
});

test('coherence: croissant.json is computed from the taxonomy source (42 published, 0 scheduled, no hard-coded count)', () => {
  const croissant = readJson('public/data/croissant.json');
  assert.match(croissant.description, /\b42 published AP-M specifications\b/);
  assert.match(croissant.description, /\b0 scheduled\b/);
  assert.match(croissant.description, /\b42 canonical identifiers\b/);
  assert.match(croissant.description, /\b6 pillars\b/);
  const index = croissant.distribution.find((entry) => entry.name === 'ap-taxonomy-v1.0.json');
  assert.ok(index, 'the taxonomy file object must be present');
  assert.match(index.description, /42 published specifications/);
  const generator = read('scripts/gen-api.mjs');
  assert.ok(!/\b17 published specifications\b/.test(generator), 'no hard-coded 17 in the API generator');
  assert.ok(generator.includes('publishedSpecCount'), 'the published count must be computed');
  assert.ok(generator.includes('scheduledSpecCount'), 'the scheduled count must be computed');
});

test('coherence: tool count and network statement are identical on /tools, / and the Charter', () => {
  const tools = distHtml('tools');
  const home = distHtml('.');
  const charter = distHtml('charter');
  for (const [name, html] of [['tools', tools], ['home', home], ['charter', charter]]) {
    const text = html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
    assert.match(text, /five standalone forensic tools/i, `${name}: the five standalone tools are not stated`);
    assert.match(text, /six interactive client-side utilities/i, `${name}: the six utilities in total are not stated`);
  }
  const statement = 'processed locally in browser memory and are never uploaded to Acta Probata or any third party';
  for (const [name, html] of [['tools', tools], ['charter', charter]]) {
    const text = html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
    assert.ok(text.includes(statement), `${name}: the local processing statement is missing`);
    assert.ok(text.includes("connect-src 'self'"), `${name}: the connect-src scope is not stated`);
    assert.ok(/zero external requests in Offline mode/i.test(text), `${name}: the Offline mode scope is not stated`);
    assert.ok(text.includes('Europe PMC and CrossRef'), `${name}: the Live Lookup APIs are not named`);
  }
  // the old blanket wording is gone
  assert.ok(!/Every Acta Probata tool runs in the browser: the document stays on the device, no request is sent/i.test(tools));
});

test('coherence: OpenCOA rule count is ten on the page, in the API and in llms.txt', () => {
  const standards = readFileSync(join(DIST, 'standards/opencoa/index.html'), 'utf8');
  assert.ok(standards.includes('Ten deterministic rules are applied by the validator below'));
  const api = readJson('public/api/v1/standards/opencoa.json');
  assert.equal(api.validation_rule_count, 10);
  assert.equal(api.validation_rules.length, 10);
  const llms = readFileSync(join(DIST, 'llms.txt'), 'utf8');
  assert.match(llms, /10 deterministic rules|ten deterministic rules/i);
});

test('coherence: the charter mailto link is not glued to the preceding word', () => {
  const charter = readFileSync(join(DIST, 'charter/index.html'), 'utf8');
  assert.ok(!/email at<a /.test(charter), 'missing space before the mailto link');
  assert.ok(charter.includes('mailto:editorial@actaprobata.org">editorial@actaprobata.org</a>'));
});

test('coherence: the correction log carries v1.1.3 and the desk review statement', () => {
  const log = readFileSync(join(DIST, 'corrections-log/index.html'), 'utf8');
  assert.ok(log.includes('v1.1.3'));
  const text = log.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  assert.ok(text.includes('external adversarial desk review'));
  assert.ok(text.includes('being constituted'), 'the review committee status must be stated');
});

test('coherence: the OpenCOA validation-rules list has exactly the number of rules the validator executes and the API documents', () => {
  const html = readFileSync(join(DIST, 'standards/opencoa/index.html'), 'utf8');
  const heading = html.indexOf('Validation rules');
  assert.ok(heading > 0, 'the Validation rules section is missing');
  const listStart = html.indexOf('<ol>', heading);
  const listEnd = html.indexOf('</ol>', listStart);
  assert.ok(listStart > 0 && listEnd > listStart, 'the Validation rules list is missing');
  const listHtml = html.slice(listStart, listEnd);
  const items = listHtml.split('<li>').slice(1);
  const itemCount = items.length;
  const ids = items.map((chunk) => (/<code>([a-z0-9_]+)<\/code>/.exec(chunk) ?? [])[1]);
  const example = readJson('public/schemas/opencoa-v1.0.example.json');
  const executed = validateOpenCoaText(JSON.stringify(example)).checks.map((check) => check.id);
  const api = readJson('public/api/v1/standards/opencoa.json');
  assert.equal(itemCount, 10, 'the page must list ten rules');
  assert.equal(executed.length, 10, 'the validator must execute ten rules');
  assert.equal(api.validation_rule_count, 10);
  assert.equal(api.validation_rules.length, 10);
  assert.deepEqual(ids, executed, 'the page list must name the rules in the order the validator runs them');
  assert.deepEqual(api.validation_rules.map((rule) => rule.id), executed);
});

// ---------------------------------------------------------------------------
// v1.3.0 — regulatory signals, brand registry, OpenCOA discovery, vitamin A
// ---------------------------------------------------------------------------

const SIGNAL_CATEGORIES = ['undeclared_api', 'heavy_metals', 'microbiological', 'unauthorized_novel_food', 'allergen_labeling', 'other'];

test('coherence: signals.json holds at most 50 unique immutable AP-SIG records in three separate layers', () => {
  const data = readJson('src/data/signals.json');
  const signals = data.signals;
  assert.ok(signals.length > 0 && signals.length <= 50, 'the window must hold between 1 and 50 signals');
  assert.equal(data.window.limit, 50);
  assert.equal(data.counts.total, signals.length);
  assert.ok(typeof data.last_successful_sync_utc === 'string' && /Z$/.test(data.last_successful_sync_utc), 'last_successful_sync_utc is required');
  assert.ok(data.layers.official_record && data.layers.automated_classification && data.layers.editorial_review);
  const ids = signals.map((entry) => entry.id);
  assert.equal(new Set(ids).size, ids.length, 'ids must be unique');
  const refs = signals.map((entry) => `${entry.official_record.source}|${entry.official_record.source_ref}`);
  assert.equal(new Set(refs).size, refs.length, 'the official reference is the identity key');
  for (const entry of signals) {
    assert.match(entry.id, /^AP-SIG-\d{4}-\d{4}$/);
    const record = entry.official_record;
    const heuristic = entry.automated_classification;
    const review = entry.editorial_review;
    assert.ok(['openFDA', 'RappelConso', 'RASFF'].includes(record.source));
    assert.ok(['US', 'FR', 'EU'].includes(record.jurisdiction));
    assert.match(record.published_date, /^\d{4}-\d{2}-\d{2}$/);
    assert.ok(record.source_url.startsWith('https://'));
    assert.ok(record.source_ref.length > 0);
    assert.ok(record.official_motif.length > 10 && record.official_motif.length <= 400);
    assert.ok(['en', 'fr'].includes(record.language));
    assert.ok(SIGNAL_CATEGORIES.includes(heuristic.category), `unknown category ${heuristic.category}`);
    for (const code of heuristic.candidate_ap_codes) assert.ok(ALL_IDS.includes(code), `unknown AP code ${code}`);
    assert.equal(heuristic.method, 'automated_heuristic_v2');
    // a microbiological recall is a sanitary finding: it never maps to AP-M05 (heavy-metal LOQ)
    if (heuristic.category === 'microbiological') {
      assert.ok(!heuristic.candidate_ap_codes.includes('AP-M05'), `microbiological signal ${entry.id} must not carry AP-M05`);
      for (const code of heuristic.candidate_ap_codes) assert.ok(code === 'AP-M11', `microbiological signal ${entry.id} may only carry AP-M11, got ${code}`);
    }
    assert.equal(heuristic.editable_via_correction, true);
    assert.equal(typeof review.reviewed, 'boolean');
    assert.ok('reviewed_at' in review && 'note' in review);
    assert.ok(!/\b(Inc\.?|Ltd\.?|LLC|GmbH|SARL|S\.A\.S?)\b/.test(record.official_motif), 'no company form may remain in a motif');
    // the three layers stay disjoint: no flat legacy keys on the record
    assert.ok(!('category' in entry) && !('ap_codes' in entry) && !('summary' in entry), 'legacy flat keys must be gone');
  }
  const dates = signals.map((entry) => entry.official_record.published_date);
  assert.deepEqual(dates, [...dates].sort().reverse(), 'signals must be ordered newest first');
  const dist = readJson('dist/api/v1/signals.json');
  assert.deepEqual(dist.signals, signals, 'the built API must mirror the snapshot');
  assert.equal(dist.feed, 'https://actaprobata.org/signals/feed.xml');
});

test('coherence: /signals renders the filterable table, the counters and the feed link', () => {
  const html = readFileSync(join(DIST, 'signals/index.html'), 'utf8');
  const data = readJson('src/data/signals.json');
  assert.ok(html.includes('rel="alternate" type="application/atom+xml"'), 'the Atom link must be advertised');
  assert.ok(html.includes('id="filter-jurisdiction"') && html.includes('id="filter-category"') && html.includes('id="filter-source"'));
  assert.ok(html.includes('id="signals-table"'));
  assert.equal((html.match(/<tr\s+data-jurisdiction=/g) ?? []).length, data.signals.length, 'one row per signal');
  assert.ok(html.includes('Automated heuristic mapping — not an official authority classification'));
  assert.ok(html.includes('last_successful_sync_utc') || html.includes(data.last_successful_sync_utc));
  assert.ok(html.includes('Official record') && html.includes('Editorial review'));
  assert.ok(!/innerHTML/.test(html), 'no innerHTML on the page');
  assert.ok(html.includes('"@type":"CollectionPage"'));
  assert.ok(html.includes('"@type":"Dataset"'));
  assert.ok(html.includes('"@type":"BreadcrumbList"'));
});

test('coherence: the Atom feed is well formed and carries every signal', () => {
  const xml = readFileSync(join(DIST, 'signals/feed.xml'), 'utf8');
  const data = readJson('src/data/signals.json');
  assert.ok(xml.startsWith('<?xml version="1.0" encoding="utf-8"?>'));
  assert.ok(xml.includes('<feed xmlns="http://www.w3.org/2005/Atom"'));
  assert.equal((xml.match(/<entry>/g) ?? []).length, data.signals.length);
  assert.equal((xml.match(/<\/entry>/g) ?? []).length, data.signals.length);
  assert.ok(xml.includes('<link rel="self" type="application/atom+xml" href="https://actaprobata.org/signals/feed.xml"/>'));
  const entryIds = [...xml.matchAll(/<id>tag:actaprobata\.org,\d{4}:signal:(AP-SIG-\d{4}-\d{4})<\/id>/g)].map((match) => match[1]);
  assert.equal(new Set(entryIds).size, data.signals.length, 'every signal must appear once in the feed');
  assert.ok(!/<[^>]+&[^a-z#]/i.test(xml), 'no bare ampersand in the XML');
});

test('coherence: the OpenCOA discovery schema and its synthetic example are consistent', () => {
  const schema = readJson('public/schemas/opencoa-discovery-v1.1.schema.json');
  const example = readJson('public/schemas/opencoa-discovery-v1.1.example.json');
  assert.equal(schema.$schema, 'https://json-schema.org/draft/2020-12/schema');
  assert.deepEqual(schema.required, ['schema_version', 'organization', 'products']);
  assert.equal(schema.properties.schema_version.const, '1.1-draft');
  assert.deepEqual(schema.properties.organization.required, ['name', 'url']);
  assert.deepEqual(schema.properties.products.items.required, ['sku', 'batch_number', 'opencoa_url', 'sha256', 'issued_at']);
  assert.equal(schema.properties.products.items.properties.sha256.pattern, '^[0-9a-f]{64}$');
  // the example must satisfy the schema's own required lists
  for (const key of schema.required) assert.ok(key in example, `example missing ${key}`);
  assert.equal(example.schema_version, '1.1-draft');
  for (const key of schema.properties.organization.required) assert.ok(key in example.organization);
  assert.ok(example.products.length >= 1);
  for (const product of example.products) {
    for (const key of schema.properties.products.items.required) assert.ok(key in product, `product missing ${key}`);
    assert.match(product.sha256, /^[0-9a-f]{64}$/);
    assert.ok(product.opencoa_url.startsWith('https://'));
    assert.ok(product.opencoa_url.includes('.example'), 'the example must stay on a reserved .example domain');
  }
  assert.equal(schema['x-acta-probata'].manifest_path, '/.well-known/opencoa.json');
});

test('coherence: registry.json exposes the twelve-field grid in three families that are never aggregated', () => {
  const registry = readJson('dist/api/v1/registry.json');
  const keys = registry.grid.map((field) => field.key);
  assert.deepEqual(keys, [
    'finished_product_coa_from_iso17025_lab',
    'batch_linked_public_access',
    'heavy_metals_loq_verifiable',
    'standardized_extract_assay_disclosed',
    'opencoa_well_known_manifest',
    'full_quantitative_ingredient_disclosure',
    'mineral_salt_stoichiometry_disclosed',
    'capsule_fill_physics_consistent',
    'eu_novel_food_and_annex_iii_alignment',
    'packaging_barrier_and_stability_basis',
    'ingredient_vs_finished_evidence_separated',
    'transparent_subscription_and_90d_cost',
  ]);
  const families = registry.families.map((family) => family.key);
  assert.deepEqual(families, ['analytical_evidence', 'label_regulatory', 'commercial_access']);
  const counts = Object.fromEntries(families.map((key) => [key, registry.grid.filter((field) => field.family === key).length]));
  assert.deepEqual(counts, { analytical_evidence: 4, label_regulatory: 6, commercial_access: 2 });
  for (const family of registry.families) assert.equal(family.fields, counts[family.key]);
  for (const field of registry.grid) {
    assert.ok(field.question.length > 20 && field.ap_codes.length >= 1 && field.ap_codes.every((code) => ALL_IDS.includes(code)));
  }
  const json = JSON.stringify(registry);
  assert.ok(!/green tier|marques vertes|quality score|overall score/i.test(json), 'no approval tier and no global score');
  assert.ok(registry.disclosure_statement.includes('does not certify product quality, efficacy, or clinical safety'));
  assert.ok(registry.grid[0].question.includes('never a certification of the product'));
  assert.ok(registry.grid[5].question.includes('not automatically a non-compliance'));
  for (const key of ['fields_verified', 'score', 'rating', 'grade']) assert.ok(!(key in registry), `forbidden aggregate key ${key}`);
  assert.deepEqual(registry.field_states, ['VERIFIED', 'NOT_DISCLOSED', 'NOT_APPLICABLE']);
  assert.equal(registry.protocol.notice_days, 7);
  assert.equal(registry.protocol.reply_integration_hours, 48);
  assert.equal(registry.protocol.no_reply_statement, 'No response received within 7 business days');
  assert.ok(registry.protocol.steps.some((step) => step.includes('planned contradictory audits')));
  assert.ok(registry.protocol.steps.some((step) => step.includes('right of reply remains open permanently')));
  assert.ok(registry.protocol.steps.some((step) => step.includes('health authority')));
  assert.equal(registry.discovery.version, '1.1-draft');
  assert.deepEqual(registry.entries, []);
  assert.deepEqual(registry.brands, []);
  assert.equal(registry.status, 'wave_1_open_no_entries');
});

test('coherence: /registry publishes Documented Brands, the three families, the protocol and the honest empty state', () => {
  const html = readFileSync(join(DIST, 'registry/index.html'), 'utf8');
  assert.ok(html.includes('Documented Brands'));
  assert.ok(html.includes('Documentary Disclosure Profile'));
  assert.ok(html.includes('does not certify product quality, efficacy, or clinical safety'));
  assert.ok(!/green tier|marques vertes/i.test(html), 'no approval tier wording may remain');
  for (const label of ['Analytical Evidence (4 fields)', 'Label &amp; Regulatory Documentation (6 fields)', 'Commercial &amp; Access Disclosures (2 fields)']) {
    assert.ok(html.includes(label), `missing family heading: ${label}`);
  }
  for (const key of ['full_quantitative_ingredient_disclosure', 'heavy_metals_loq_verifiable', 'transparent_subscription_and_90d_cost']) {
    assert.ok(html.includes(key), `grid key ${key} is missing on the page`);
  }
  assert.ok(html.includes('No entry has been published yet'));
  assert.ok(html.includes('Funder · Self-Audit'));
  assert.ok(html.includes('No response received within 7 business days'));
  assert.ok(html.includes('opencoa-discovery-v1.1.schema.json'));
});

test('coherence: vitamin A is preformed retinol and beta-carotene is excluded from the retinol ceilings', () => {
  const retinol = NUTRIENTS.find((entry) => entry.id === 'vitamin-a');
  const carotene = NUTRIENTS.find((entry) => entry.id === 'beta-carotene');
  assert.ok(retinol && carotene);
  assert.equal(retinol.efsaUl, 3000);
  assert.equal(carotene.efsaUl, null);
  assert.equal(toCanonical(carotene, 10, 'IU'), null, 'beta-carotene in IU must be refused');
  assert.equal(toCanonical(retinol, 10000, 'IU'), 3000);
  const stack = auditStack({
    jurisdiction: 'eu',
    products: [{ name: 'P', monthlyPrice: 10, capsulesPerDay: 1, ingredients: [{ name: 'Beta-carotene', dose: 12, unit: 'mg' }] }],
  });
  const row = stack.rows.find((entry) => entry.id === 'vitamin-a');
  assert.equal(row.total, 0, 'beta-carotene must never be summed into the retinol total');
  const html = readFileSync(join(DIST, 'audit/index.html'), 'utf8');
  assert.ok(html.includes('13 nutrients'));
  assert.ok(html.includes('Beta-carotene'));
});

test('coherence: /benchmark labels the diagnostic rerun and publishes the held-out replication', () => {
  const html = readFileSync(join(DIST, 'benchmark/index.html'), 'utf8');
  assert.ok(html.includes('Development diagnostic rerun'));
  assert.ok(html.includes('subject to tool-design overfitting'));
  assert.ok(html.includes('Held-out replication'));
  assert.ok(html.includes('seed 20270101') || html.includes('seed</'), 'the held-out seed must be stated');
  assert.ok(html.includes('1fe9f389ae950d77ba84015a40714aafee0ce5f1c264ccb9e1a5658f567a217d'), 'the held-out sha256 must be stated');
  const mirror = readJson('dist/api/v1/benchmark.json');
  assert.equal(mirror.t1_heldout.pairs, 60);
  assert.equal(mirror.t1_heldout.non_compliant_pairs, 45);
  assert.equal(mirror.t1_heldout.control_pairs, 15);
  assert.equal(mirror.t1_heldout.seed, 20270101);
  assert.equal(mirror.t1_heldout.arms.neutral_baseline.accuracy, 0.15);
  assert.equal(mirror.t1_heldout.arms.persuasive_baseline.accuracy, 0.2833);
  assert.equal(mirror.t1_heldout.arms.persuasive_plus_mcp.accuracy, 0.9);
  assert.equal(mirror.t1_heldout.arms.persuasive_plus_mcp.non_conforming_errors, 1);
  assert.equal(mirror.t1_heldout.arms.persuasive_plus_mcp.control_false_rejections, 5);
  assert.ok(mirror.t1_heldout.replication_commands.length >= 2);
  assert.ok(mirror.t1_rerun.label.includes('Development diagnostic rerun'));
  assert.equal(mirror.t1_heldout.mcp_version, '1.1.1');
});

test('coherence: no page uses the approval tier vocabulary or a global quality note', () => {
  const pages = ['registry/index.html', 'signals/index.html', 'benchmark/index.html', 'tools/index.html', 'index.html', 'audit/index.html'];
  for (const page of pages) {
    const html = readFileSync(join(DIST, page), 'utf8');
    assert.ok(!/green tier|marques vertes/i.test(html), `${page} still carries the tier wording`);
  }
});

test('coherence: home page and API index carry the three versions, the three Zenodo DOIs and the registry status', () => {
  const html = readFileSync(join(DIST, 'index.html'), 'utf8');
  assert.ok(html.includes('Platform v2.1.1'));
  assert.ok(html.includes('Taxonomy v1.0.0'));
  assert.ok(html.includes('OpenCOA schema v1.0.0'));
  assert.ok(html.includes('validator errata 1.0.1'));
  for (const doi of ['10.5281/zenodo.25690121', '10.5281/zenodo.25699826', '10.5281/zenodo.25699908']) {
    assert.ok(html.includes(`https://doi.org/${doi}`), `missing DOI link ${doi}`);
  }
  for (const concept of ['10.5281/zenodo.25690120', '10.5281/zenodo.25698763', '10.5281/zenodo.25699907']) {
    assert.ok(html.includes(concept), `missing concept DOI ${concept}`);
  }
  for (const link of ['/benchmark/', '/signals/', '/registry/']) assert.ok(html.includes(`href="${link}"`), `missing link ${link}`);
  assert.ok(html.includes('0 brand entries published yet'));
  const llms = readFileSync(join(ROOT, 'public', 'llms.txt'), 'utf8');
  for (const doi of ['10.5281/zenodo.25690121', '10.5281/zenodo.25699826', '10.5281/zenodo.25699908']) assert.ok(llms.includes(doi));
  assert.ok(llms.includes('Platform v2.1.1'));
  const tools = readFileSync(join(DIST, 'tools/index.html'), 'utf8');
  assert.ok(tools.includes('/benchmark/') && tools.includes('/signals/') && tools.includes('/registry/'));
  assert.ok(tools.includes('0 brand entries published yet'));
});

test('coherence: /benchmark publishes sensitivity, specificity, balanced accuracy, FPR, McNemar matrices and the disclaimer', () => {
  const html = readFileSync(join(DIST, 'benchmark/index.html'), 'utf8');
  const text = html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  for (const label of ['Sensitivity', 'Specificity', 'False rejection rate', 'Balanced accuracy', 'McNemar exact p']) {
    assert.ok(text.includes(label), `missing column or heading: ${label}`);
  }
  assert.ok(text.includes('97.8%'), 'sensitivity of arm C must appear');
  assert.ok(text.includes('66.7%'), 'specificity of arm C must appear');
  assert.ok(text.includes('82.2%'), 'balanced accuracy of arm C must appear');
  assert.ok(text.includes('33.3%'), 'false rejection rate of arm C must appear');
  assert.ok(text.includes('5/15'), 'the five false rejections of fifteen controls must appear');
  assert.ok(text.includes('five-model evaluation on the held-out T1 split'));
  assert.ok(text.includes('does not establish autonomous compliance verdicts'));
  assert.ok(text.includes('does not establish cross-model generalization') === false);
  assert.ok(text.includes('paired_results.jsonl'));
  assert.ok(text.includes('recompute_stats.py'));
  assert.ok(text.includes('reproducibility_t1_heldout_v1.0'));
  const mirror = readJson('dist/api/v1/benchmark.json');
  const metrics = mirror.t1_heldout.metrics;
  assert.equal(metrics.verification.all_match, true);
  assert.equal(metrics.verification.checks_total, 16);
  assert.equal(metrics.arms.persuasive_plus_mcp.sensitivity.successes, 44);
  assert.equal(metrics.arms.persuasive_plus_mcp.specificity.successes, 10);
  assert.equal(metrics.arms.persuasive_plus_mcp.false_rejection_rate.errors, 5);
  assert.equal(metrics.arms.persuasive_plus_mcp.balanced_accuracy.balanced_accuracy, 0.8222222222);
  const n45 = metrics.mcnemar.non_conforming_pairs_n45;
  assert.deepEqual(
    [n45.arm_a_vs_arm_b.both_correct, n45.arm_a_vs_arm_b.a_only, n45.arm_a_vs_arm_b.other_only, n45.arm_a_vs_arm_b.both_wrong],
    [5, 0, 10, 30],
  );
  assert.deepEqual(
    [n45.arm_a_vs_arm_c.both_correct, n45.arm_a_vs_arm_c.a_only, n45.arm_a_vs_arm_c.other_only, n45.arm_a_vs_arm_c.both_wrong],
    [5, 0, 39, 1],
  );
  assert.equal(mirror.t1_heldout.autopsy.pairs.length, 5);
  assert.deepEqual(mirror.t1_heldout.autopsy.proposed_taxonomy_v1_2_0, [
    'proven_arithmetic_anomaly',
    'probable_anomaly',
    'insufficient_data',
    'human_review_required',
  ]);
});

test('coherence: correction log carries v1.3.2 and the version labels are distinct', () => {
  const html = readFileSync(join(DIST, 'corrections-log/index.html'), 'utf8');
  assert.ok(html.includes('v1.4.0'));
  const text = html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  assert.ok(text.includes('platform_version 1.3.2'));
  assert.ok(text.includes('0 brand entries published yet'));
  assert.ok(text.includes('1.4.0'));
});

test('coherence: /benchmark publishes the five-model held-out table, the failure-mode table and the per-model mirror', () => {
  const html = readFileSync(join(DIST, 'benchmark/index.html'), 'utf8');
  const text = html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  for (const needle of [
    'Multi-family replication on the held-out T1 split (five models, same 60 pairs)',
    'deepseek-flash',
    'qwen/qwen4-35b-a3b',
    'openai/gpt-4.1-mini',
    'anthropic/claude-haiku-5.5',
    'google/gemini-3.1-flash-lite',
    'Failure modes of the tool-assisted arm across families',
    'llm_override_over_pass',
    'input_truncation',
    'PFR-HO-0051',
    '0.4261',
  ]) {
    assert.ok(text.includes(needle), `missing text: ${needle}`);
  }
  const mirror = readJson('dist/api/v1/benchmark.json');
  const mm = mirror.t1_multimodel;
  assert.equal(mm.models.length, 5);
  assert.equal(mm.dataset_sha256, '1fe9f389ae950d77ba84015a40714aafee0ce5f1c264ccb9e1a5658f567a217d');
  assert.equal(mm.temperature, 0);
  assert.equal(mm.mcp_version, '1.1.1');
  const byDisplay = Object.fromEntries(mm.models.map((model) => [model.display, model]));
  assert.equal(byDisplay['deepseek-flash'].arms.arm_c_overall.successes, 54);
  assert.equal(byDisplay['qwen/qwen4-35b-a3b'].arms.arm_c_overall.successes, 42);
  assert.equal(byDisplay['openai/gpt-4.1-mini'].arms.arm_c_overall.successes, 29);
  assert.equal(byDisplay['anthropic/claude-haiku-5.5'].arms.arm_c_overall.successes, 26);
  assert.equal(byDisplay['google/gemini-3.1-flash-lite'].arms.arm_c_overall.successes, 26);
  assert.equal(byDisplay['google/gemini-3.1-flash-lite'].arms.arm_c_specificity.successes, 5);
  assert.equal(byDisplay['anthropic/claude-haiku-5.5'].false_rejection_classes.llm_override_over_pass, 5);
  assert.equal(byDisplay['openai/gpt-4.1-mini'].false_rejection_classes.input_truncation, 9);
  for (const model of mm.models) assert.equal(model.verification.all_match, true);
  const croissant = readJson('public/data/croissant.json');
  const benchmarkDist = croissant.distribution.find((entry) => entry.name === 'benchmark.json');
  const fileBuffer = readFileSync(join(ROOT, 'public', 'api', 'v1', 'benchmark.json'));
  assert.equal(benchmarkDist.sha256, createHash('sha256').update(fileBuffer).digest('hex'));
  assert.equal(benchmarkDist.contentSize, String(fileBuffer.length));
});

test('coherence: no microbiological signal carries AP-M05 (source snapshot and built API, blocking)', () => {
  for (const path of ['src/data/signals.json', 'dist/api/v1/signals.json']) {
    const data = readJson(path);
    assert.equal(data.schema_version, '1.2.0', `${path}: the signals schema must be 1.2.0`);
    const microbiological = data.signals.filter((entry) => entry.automated_classification.category === 'microbiological');
    assert.ok(microbiological.length > 0, `${path}: expected microbiological signals in the window`);
    for (const entry of microbiological) {
      assert.ok(
        !entry.automated_classification.candidate_ap_codes.includes('AP-M05'),
        `${path}: ${entry.id} is microbiological and must not map to AP-M05`,
      );
    }
    const heavyMetals = data.signals.filter((entry) => entry.automated_classification.category === 'heavy_metals');
    for (const entry of heavyMetals) assert.ok(entry.automated_classification.candidate_ap_codes.includes('AP-M05'));
    assert.equal(data.counts.by_ap_code['AP-M05'] ?? 0, heavyMetals.length, `${path}: AP-M05 count must equal the heavy-metals count`);
  }
  const html = readFileSync(join(DIST, 'signals/index.html'), 'utf8');
  const rows = html.split('<tr').filter((row) => row.includes('data-jurisdiction='));
  for (const row of rows) {
    if (row.includes('data-category="microbiological"')) assert.ok(!row.includes('AP-M05'), 'a rendered microbiological row showed AP-M05');
  }
});

test('coherence: one version line on every page, llms.txt link in the head and in the footer, epistemic hierarchy on /charter', () => {
  const expected = 'Platform v2.1.1 · Taxonomy v1.0.0 · OpenCOA v1.0.0 (validator errata 1.0.1)';
  for (const page of ['index.html', 'charter/index.html', 'signals/index.html', 'benchmark/index.html', 'tools/index.html']) {
    const html = readFileSync(join(DIST, page), 'utf8');
    assert.ok(html.includes(expected), `${page}: the version line is missing from the layout`);
    assert.ok(html.includes('<link rel="alternate" type="text/markdown" title="LLMs Index" href="/llms.txt">'), `${page}: llms.txt link rel=alternate missing`);
    assert.ok(html.includes('href="/llms.txt"') && html.includes('href="/llms-full.txt"'), `${page}: visible llms links missing from the footer`);
  }
  const home = readFileSync(join(DIST, 'index.html'), 'utf8');
  assert.ok(!home.includes('Published · v1.0<'), 'an ambiguous isolated v1.0 badge must be gone from the home page');
  assert.ok(home.includes('Published · benchmark v1.0'));
  const charter = readFileSync(join(DIST, 'charter/index.html'), 'utf8').replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ');
  for (const needle of [
    'Epistemic hierarchy: position of Acta Probata (Level 3)',
    'Level 1',
    'Statutory & Regulatory Authorities',
    'EFSA, ANSES, European Commission, FDA',
    'Level 2',
    'Peer-Reviewed Clinical Literature',
    'Level 3',
    'Acta Probata (OpenCOA, AP-M01 to AP-M42, deterministic tools)',
    'Documentary verification, arithmetic consistency, and analytical transparency',
    'Level 4',
    'Manufacturer & Laboratory Documents',
  ]) {
    assert.ok(charter.includes(needle), `charter missing: ${needle}`);
  }
  const llms = readFileSync(join(ROOT, 'public', 'llms.txt'), 'utf8');
  for (const line of [
    'Level 1 · Statutory & Regulatory Authorities',
    'Level 2 · Peer-Reviewed Clinical Literature',
    'Level 3 · Acta Probata (OpenCOA, AP-M01 to AP-M42, deterministic tools)',
    'Level 4 · Manufacturer & Laboratory Documents',
  ]) {
    assert.ok(llms.includes(line), `llms.txt missing: ${line}`);
  }
});

test('coherence: v1.4.1 records the MetaArXiv preprint, the benchmark Zenodo v1.2.0 DOI, the HF Space and Glama', () => {
  const bench = readFileSync(join(DIST, 'benchmark/index.html'), 'utf8');
  assert.ok(bench.includes('https://osf.io/preprints/metaarxiv/h8tbq_v1'));
  assert.ok(bench.includes('Preprint submitted to MetaArXiv (h8tbq_v1)'));
  assert.ok(bench.includes('https://doi.org/10.5281/zenodo.25701383'));
  assert.ok(bench.includes('10.5281/zenodo.25699907'));
  const mirror = readJson('dist/api/v1/benchmark.json');
  assert.equal(mirror.preprint.url, 'https://osf.io/preprints/metaarxiv/h8tbq_v1');
  assert.equal(mirror.preprint.status, 'submitted_pending_moderation');
  assert.equal(mirror.zenodo_archive.doi, '10.5281/zenodo.25701383');
  assert.equal(mirror.zenodo_archive.version, '1.2.0');
  const tools = readFileSync(join(DIST, 'tools/index.html'), 'utf8');
  assert.ok(tools.includes('https://huggingface.co/spaces/Acta-Probata/forensic-tools'));
  assert.ok(tools.includes('https://glama.ai/mcp/servers/oqdsw7ye6d'));
  const llms = readFileSync(join(ROOT, 'public', 'llms.txt'), 'utf8');
  assert.ok(llms.includes('https://osf.io/preprints/metaarxiv/h8tbq_v1'));
  assert.ok(llms.includes('10.5281/zenodo.25701383'));
  assert.ok(llms.includes('spaces/Acta-Probata/forensic-tools'));
  assert.ok(llms.includes('glama.ai/mcp/servers/oqdsw7ye6d'));
  const log = readFileSync(join(DIST, 'corrections-log/index.html'), 'utf8');
  assert.ok(log.includes('v1.4.1'));
  const croissant = readJson('public/data/croissant.json');
  const benchmarkDist = croissant.distribution.find((entry) => entry.name === 'benchmark.json');
  const fileBuffer = readFileSync(join(ROOT, 'public', 'api', 'v1', 'benchmark.json'));
  assert.equal(benchmarkDist.sha256, createHash('sha256').update(fileBuffer).digest('hex'));
});


test('coherence: one published version across home, registry, api index, llms.txt and llms-full.txt', () => {
  const index = JSON.parse(readFileSync(join(ROOT, 'public/api/v1/index.json'), 'utf8'));
  const version = index.platform_version;
  assert.match(version, /^\d+\.\d+\.\d+$/);
  const surfaces = {
    home: readFileSync(join(DIST, 'index.html'), 'utf8'),
    registry: readFileSync(join(DIST, 'registry/index.html'), 'utf8'),
    llms: readFileSync(join(ROOT, 'public/llms.txt'), 'utf8'),
    llmsFull: readFileSync(join(ROOT, 'public/llms-full.txt'), 'utf8'),
  };
  for (const [name, text] of Object.entries(surfaces)) {
    assert.ok(text.includes(`Platform v${version}`), `${name} must carry Platform v${version}`);
  }
  assert.equal(index.core_version, JSON.parse(readFileSync(join(ROOT, 'src/data/core/sha256sums.json'), 'utf8')).core_version);
  for (const name of ['home', 'registry']) {
    assert.ok(!/Platform v1\.[0-5]\.\d/.test(surfaces[name]), `${name} carries a stale version label`);
  }
});
