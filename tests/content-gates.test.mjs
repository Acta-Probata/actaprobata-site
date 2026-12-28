import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PILLARS, SPECIFICATIONS, OPENCOA_STANDARD, buildTaxonomyMap } from '../src/data/api-source.mjs';
import { JURISDICTIONS, NUTRIENTS, ANSES_NOTE } from '../src/lib/audit-engine.mjs';
import { analyzeLabel, capsuleCapacityWindow, toScanMarkdownReport } from '../src/lib/scan-engine.mjs';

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

test('AP-M02 and /scan share the capsule fill window: volume x bulk density', () => {
  const spec = read('src/pages/specs/ap-m02.astro');
  assert.ok(spec.includes('522.5 to 760 mg'));
  assert.ok(spec.includes('807.5 to 950 mg'));
  assert.ok(spec.includes('753.5 to 1096 mg'));
  assert.ok(spec.includes('0.55 to 0.80 g/mL'));
  assert.ok(spec.includes('0.85 to 1.00 g/mL'));

  const scanPage = read('src/pages/scan.astro');
  assert.ok(scanPage.includes('522.5 to 760 mg'));
  assert.ok(scanPage.includes('807.5 to 950 mg'));
  assert.ok(scanPage.includes('id="capsule-size"'));
  assert.ok(scanPage.includes('id="density-assumption"'));
  assert.ok(scanPage.includes('Size 00 (0.95 mL, default)'));
  assert.ok(scanPage.includes('Standard / Botanical (0.55–0.80 g/mL, default)'));

  assert.equal(capsuleCapacityWindow({ capsuleSize: '00', density: 'standard' }).windowMinMg, 522.5);
  assert.equal(capsuleCapacityWindow({ capsuleSize: '00', density: 'standard' }).windowMaxMg, 760);
  assert.equal(capsuleCapacityWindow({ capsuleSize: '00', density: 'mineral' }).windowMinMg, 807.5);
  assert.equal(capsuleCapacityWindow({ capsuleSize: '00', density: 'mineral' }).windowMaxMg, 950);
  assert.equal(capsuleCapacityWindow({ capsuleSize: '000', density: 'standard' }).windowMaxMg, 1096);
  assert.equal(capsuleCapacityWindow({ capsuleSize: '0', density: 'standard' }).windowMaxMg, 544);
  assert.equal(capsuleCapacityWindow().capsuleSize, '00', 'the default capsule size is size 00');
  assert.equal(capsuleCapacityWindow().density, 'standard', 'the default density is the standard assumption');
});

test('scan engine: the fill verdict follows the stated assumptions and names them', () => {
  const label = (mg) => `Serving size: 1 capsule\nMagnesium bisglycinate ${mg} mg (providing ${Math.round(mg * 0.141)} mg elemental magnesium)`;
  const finding = (result) => result.findings.find((item) => item.spec === 'AP-M02' && /mg\/capsule/.test(item.text));

  const info = analyzeLabel(label(700));
  assert.equal(finding(info).status, 'INFO');
  assert.match(finding(info).text, /Size 00 capsule \(0\.95 mL\) at an assumed bulk density of 0\.55 to 0\.8 g\/mL/);
  assert.match(finding(info).text, /522\.5 to 760 mg/);

  const warn = analyzeLabel(label(960));
  assert.equal(finding(warn).status, 'WARN');
  assert.match(finding(warn).text, /exceeds the physical capacity/);

  const pass = analyzeLabel(label(400));
  assert.equal(finding(pass).status, 'PASS');
  assert.match(finding(pass).text, /below the fill window floor of 522\.5 mg/);

  // the same mass on a bigger capsule or under the mineral assumption changes the verdict and says so
  const bigCapsule = analyzeLabel(label(960), { capsuleSize: '000', density: 'mineral' });
  assert.equal(finding(bigCapsule).status, 'PASS');
  assert.match(finding(bigCapsule).text, /Size 000 capsule \(1\.37 mL\) at an assumed bulk density of 0\.85 to 1 g\/mL/);
  const mineral = analyzeLabel(label(960), { capsuleSize: '00', density: 'mineral' });
  assert.equal(finding(mineral).status, 'WARN');
  assert.equal(mineral.meta.fillAssumptions.windowMaxMg, 950);

  // the markdown export carries the assumptions line
  const report = toScanMarkdownReport(info, label(700));
  assert.match(report, /Fill assumption \(AP-M02\): Size 00 capsule \(0\.95 mL\) x 0\.55 to 0\.8 g\/mL = window 522\.5 to 760 mg per capsule/);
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

test('audit page: ANSES consultative opinion, LSS minus P95 and the draft-order caveat are stated', () => {
  const page = read('src/pages/audit.astro');
  assert.ok(page.includes('ANSES consultative opinion'));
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
  assert.ok(log.includes('consultative opinion'));
  assert.ok(log.includes('42 canonical identifiers'));
  assert.ok(read('GOVERNANCE.md').includes('48 business hours'));
});

test('France: three texts separated, vitamin K quantum satis, B6 superseded note', () => {
  const fr = JURISDICTIONS.find((entry) => entry.code === 'fr');
  assert.match(fr.source, /DGCCRF sanitary recommendations \(CA_Internet_RS_Nutriments\.pdf\)/);
  assert.match(fr.legal_status, /Conseil d'État, decision n° 295235 of 27 April 2011/);
  assert.match(fr.legal_status, /vitamins K, B1, B2, B5, B8 and B12/);
  assert.match(fr.legal_status, /ANSES consultative opinion/);

  const vitaminK = NUTRIENTS.find((entry) => entry.id === 'vitamin-k');
  assert.equal(vitaminK.limits.fr, null, 'vitamin K has no French ceiling: the 2006 value was annulled');
  assert.equal(vitaminK.fr_label, 'Quantum satis (Group A)');
  assert.match(vitaminK.notes, /n° 295235, 27 April 2011/);
  assert.match(vitaminK.notes, /anticoagulant/);

  const vitaminB6 = NUTRIENTS.find((entry) => entry.id === 'vitamin-b6');
  assert.equal(vitaminB6.limits.fr, 12.5);
  assert.match(vitaminB6.notes, /superseded by the EFSA upper level of 12 mg/);

  // the DGCCRF figures are unchanged
  const figures = Object.fromEntries(NUTRIENTS.map((entry) => [entry.id, entry.limits.fr]));
  assert.equal(figures['vitamin-c'], 1000);
  assert.equal(figures['vitamin-d'], 50);
  assert.equal(figures['folate'], 500);
  assert.equal(figures['magnesium'], 360);
  assert.equal(figures['selenium'], 150);
  assert.equal(figures['zinc'], 15);
  assert.equal(figures['iron'], 14);

  const page = read('src/pages/audit.astro');
  assert.ok(page.includes('CA_Internet_RS_Nutriments.pdf'));
  assert.ok(page.includes('France: three texts, three legal statuses'));
  assert.ok(page.includes("Conseil d'État decision n° 295235 of 27 April 2011"));
});
