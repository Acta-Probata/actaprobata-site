import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PILLARS, SPECIFICATIONS, OPENCOA_STANDARD, buildTaxonomyMap } from '../src/data/api-source.mjs';
import { JURISDICTIONS, ANSES_NOTE } from '../src/lib/audit-engine.mjs';
import { analyzeLabel } from '../src/lib/scan-engine.mjs';

const ROOT = new URL('..', import.meta.url);
const read = (relative) => readFileSync(new URL(relative, ROOT), 'utf8');

const totalIds = buildTaxonomyMap().length;
const publishedCount = SPECIFICATIONS.length;

test('counters: llms.txt carries the computed pillar, identifier, specification and rule counts', () => {
  const llms = read('public/llms.txt');
  assert.ok(llms.includes(`${PILLARS.length} pillars`));
  assert.ok(llms.includes(`${totalIds} canonical identifiers`));
  assert.ok(llms.includes(`${publishedCount} published specifications`));
  assert.ok(llms.includes(`${OPENCOA_STANDARD.validation_rules.length} validation rules`));
  assert.ok(llms.includes(`${OPENCOA_STANDARD.validation_rules.length} deterministic rules`));
  for (const spec of SPECIFICATIONS) assert.ok(llms.includes(spec.canonical_url), `llms.txt missing ${spec.id}`);
});

test('counters: taxonomy, home and tools pages compute every count from the single source', () => {
  const taxonomy = read('src/pages/taxonomy.astro');
  assert.ok(taxonomy.includes('const publishedCount = SPECIFICATIONS.length'));
  assert.ok(taxonomy.includes('const totalIds = map.length'));
  assert.ok(!/32 published specifications/.test(taxonomy), 'taxonomy description must not hardcode 32');
  assert.ok(!/42 canonical identifiers/.test(taxonomy), 'taxonomy description must not hardcode 42');
  assert.ok(taxonomy.includes('All {totalIds} identifiers are fixed'));

  const index = read('src/pages/index.astro');
  assert.ok(index.includes('const publishedCount = SPECIFICATIONS.length'));
  assert.ok(index.includes('const totalIds = buildTaxonomyMap().length'));
  assert.ok(!/AP-M01 to AP-M42/.test(index), 'home page must not hardcode AP-M42');
  assert.ok(!/twenty-four|twenty-six|thirty-two/.test(index));

  const tools = read('src/pages/tools.astro');
  assert.ok(tools.includes('PILLARS.map'));
  assert.ok(tools.includes('{publishedCount} published identifiers across {totalIds} reserved'));
  assert.ok(!/8 scheduled<\/li>|7 published specifications<\/li>/.test(tools));
});

test('counters: the rendered taxonomy lede follows the data, not a typed number', () => {
  const taxonomy = read('src/pages/taxonomy.astro');
  assert.ok(
    taxonomy.includes('{PILLARS.length} structural pillars hold {totalIds} canonical identifiers, AP-M01 to {lastId};'),
  );
  assert.ok(taxonomy.includes('{publishedCount} of them are published with a full page and {scheduledCount} are scheduled.'));
});

test('AP-M02 and /scan share the capsule density scale and the 700/950 mg thresholds', () => {
  const spec = read('src/pages/specs/ap-m02.astro');
  assert.ok(spec.includes('0.55 to 0.80 g/mL'));
  assert.ok(spec.includes('520 to 760 mg'));
  assert.ok(spec.includes('900 to 950 mg'));
  assert.ok(spec.includes('0.95 to 1.0 g/mL'));

  const scanPage = read('src/pages/scan.astro');
  assert.ok(scanPage.includes('520 to 760 mg'));
  assert.ok(scanPage.includes('0.95 to 1.0 g/mL'));

  const engine = read('src/lib/scan-engine.mjs');
  assert.ok(engine.includes('upper fill zone for a standard size 00 capsule (0.95 mL); feasible only with high-density mineral powders or size 000 capsules'));
  assert.ok(engine.includes('exceeds the physical capacity of a size 00 hard capsule even at high powder density (~1.0 g/mL)'));
});

test('scan engine: 700 mg per capsule is INFO, 960 mg is WARN with the AP-M02 wording', () => {
  const info = analyzeLabel('Serving size: 1 capsule\nMagnesium bisglycinate 700 mg (providing 84 mg elemental magnesium)');
  const infoFill = info.findings.find((finding) => finding.spec === 'AP-M02' && /mg\/capsule/.test(finding.text));
  assert.ok(infoFill, 'expected a fill-volume finding at 700 mg per capsule');
  assert.equal(infoFill.status, 'INFO');
  assert.match(infoFill.text, /upper fill zone for a standard size 00 capsule/);

  const warn = analyzeLabel('Serving size: 1 capsule\nMagnesium bisglycinate 960 mg (providing 115 mg elemental magnesium)');
  const warnFill = warn.findings.find((finding) => finding.spec === 'AP-M02' && /960/.test(finding.text));
  assert.ok(warnFill, 'expected a fill-volume finding at 960 mg per capsule');
  assert.equal(warnFill.status, 'WARN');
  assert.match(warnFill.text, /exceeds the physical capacity of a size 00 hard capsule even at high powder density/);
});

test('AP-M12: UV-Vis is not intrinsically invalid; selectivity of the validated method is the boundary', () => {
  const source = read('src/pages/specs/ap-m12.astro');
  assert.match(source, /UV-Vis is not intrinsically invalid/);
  assert.match(source, /selectivity/);
  assert.match(source, /pure substance/);
  assert.match(source, /beta-NMN/);
  assert.match(source, /validation dossier/);
});

test('AP-M14: label similarity and price gap are a documentary indicator, not a proof', () => {
  const source = read('src/pages/specs/ap-m14.astro');
  assert.match(source, /documentary indicator, not a proof/);
  assert.match(source, /supply-chain traceability/);
  assert.match(source, /do not establish that no internal\s+research took place/);
});

test('AP-M19: predatory venues are distinguished from legitimate gold open access with an APC', () => {
  const source = read('src/pages/specs/ap-m19.astro');
  assert.match(source, /gold open access/);
  assert.match(source, /article\s+processing charges \(APC\)/);
  assert.match(source, /The\s+distinguishing property of a predatory venue is the absence of a real peer review/);
  assert.match(source, /the fee is a business model, not a\s+finding/);
});

test('audit engine: every jurisdiction declares legal status, source, date and population', () => {
  assert.equal(JURISDICTIONS.length, 5);
  for (const jurisdiction of JURISDICTIONS) {
    assert.ok(jurisdiction.legal_status && jurisdiction.legal_status.length > 8, `${jurisdiction.code} legal_status`);
    assert.ok(jurisdiction.source && jurisdiction.source.length > 5, `${jurisdiction.code} source`);
    assert.ok(jurisdiction.source_url.startsWith('https://'), `${jurisdiction.code} source_url`);
    assert.ok(jurisdiction.date && jurisdiction.date.length > 3, `${jurisdiction.code} date`);
    assert.equal(jurisdiction.population, 'Adults');
  }
  const byCode = Object.fromEntries(JURISDICTIONS.map((entry) => [entry.code, entry]));
  assert.match(byCode.eu.legal_status, /non-statutory/);
  assert.match(byCode.fr.legal_status, /Arrêté du 9 mai 2006/);
  assert.match(byCode.de.legal_status, /Non-binding scientific recommendation/);
  assert.match(byCode.lu.legal_status, /Binding statutory maximum/);
  assert.match(byCode.ch.legal_status, /Binding statutory maximum/);
  assert.match(byCode.ch.source, /RS 817\.022\.14|SR 817\.022\.14/);
});

test('audit page: ANSES opinion 2023-SA-0165, LSS minus P95 and the draft-order caveat are stated', () => {
  const page = read('src/pages/audit.astro');
  assert.ok(page.includes('2023-SA-0165'));
  assert.match(page, /31 July 2024/);
  assert.match(page, /LSS − P95/);
  assert.match(page, /INCA3/);
  assert.match(page, /ANSES_NOTE\.values\.map/);
  assert.match(page, /JURISDICTIONS\.map/);
  assert.equal(ANSES_NOTE.values.length, 4);
  const values = ANSES_NOTE.values.map((row) => `${row.nutrient} ${row.value}`).join(' | ');
  assert.match(values, /Zinc <= 9\.7 mg\/day/);
  assert.match(values, /Magnesium <= 250 mg\/day/);
  assert.match(values, /Selenium <= 67 µg\/day/);
  assert.match(values, /Vitamin B6 revised downward/);
  assert.match(ANSES_NOTE.caveat, /consultative scientific opinion on a draft order/);
  assert.match(ANSES_NOTE.caveat, /not a maximum level already in force/);
});

test('closure 42/42: taxonomy.json, the dataset and llms-full.txt carry 42 published and 0 scheduled', () => {
  const api = JSON.parse(read('public/api/v1/taxonomy.json'));
  const dataset = JSON.parse(read('public/data/ap-taxonomy-v1.0.json'));
  const llmsFull = read('public/llms-full.txt');
  const llms = read('public/llms.txt');
  for (const [label, doc] of [['api', api], ['dataset', dataset]]) {
    assert.equal(doc.specifications.length, 42, `${label} specifications`);
    const scheduled = (doc.map ?? []).filter((entry) => entry.status === 'scheduled');
    assert.equal(scheduled.length, 0, `${label} scheduled entries`);
    assert.equal((doc.map ?? []).filter((entry) => entry.status === 'published').length, 42, `${label} published map`);
  }
  let total = 0;
  for (const pillar of api.pillars) {
    assert.equal(pillar.scheduled.length, 0, `${pillar.id} still has a scheduled identifier`);
    assert.ok(pillar.published.length > 0, `${pillar.id} has no published specification`);
    total += pillar.published.length;
  }
  assert.equal(total, 42, 'the six pillars must hold 42 published identifiers');
  for (let index = 1; index <= 42; index += 1) {
    const code = `AP-M${String(index).padStart(2, '0')}`;
    assert.ok(llmsFull.includes(`# ${code} · `), `llms-full missing ${code}`);
  }
  assert.ok(llms.includes('42 published'));
  assert.ok(llms.includes('0 scheduled'));
});

test('closure 42/42: five tools live and a correction log reachable from the footer, tools and charter', () => {
  const tools = read('src/pages/tools.astro');
  const layout = read('src/layouts/BaseLayout.astro');
  const charter = read('src/pages/charter.astro');
  const log = read('src/pages/corrections-log.astro');
  const count = (source) => (source.match(/Live · v1\.0/g) ?? []).length;
  assert.ok(count(tools) >= 10, 'tools page must show the card and table Live badges for five tools');
  assert.ok(layout.includes('/corrections-log/'));
  assert.ok(tools.includes('/corrections-log/'));
  assert.ok(charter.includes('/corrections-log/'));
  for (const version of ['v1.0.0', 'v1.0.1', 'v1.1.0']) {
    assert.ok(log.includes(version), `correction log missing ${version}`);
  }
  assert.ok(log.includes('10.5281/zenodo.25690121'));
  assert.ok(log.includes('2023-SA-0165'));
  assert.ok(log.includes('42 canonical identifiers'));
  assert.ok(read('GOVERNANCE.md').includes('48 business hours'));
});
