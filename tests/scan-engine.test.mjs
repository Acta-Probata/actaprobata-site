import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MINERAL_SALTS,
  analyzeLabel,
  calcStoichiometry,
  toScanMarkdownReport,
} from '../src/lib/scan-engine.mjs';

const COMPLIANT = `Serving size: 3 HPMC capsules
Magnesium bisglycinate 700 mg (providing 84 mg elemental magnesium)
Botanical extract standardized to 5% marker 300 mg
PQQ 20 mg
Astaxanthin 6 mg`;

const BLEND_LABEL = `Serving size: 2 capsules
Longevity Matrix Proprietary Blend 1,100 mg
Lion's mane extract
Reishi extract
Cordyceps extract
Ashwagandha root
Rhodiola rosea
Bacopa monnieri
Ginkgo biloba
Curcumin
Resveratrol
Coenzyme Q10
Alpha-lipoic acid
Berberine
Magnesium (from 1,000 mg Magnesium Bisglycinate) 200 mg
Botanical Extract 10:1 (equiv. to 3,000 mg dry root) 300 mg`;

const NOVEL_LABEL = `Serving size: 2 HPMC capsules
Urolithin A 500 mg
Fisetin 100 mg
Red Yeast Rice (Monacolin K) 2.9 mg
Green Tea Extract (EGCG) 900 mg
beta-NMN 300 mg
Berberine HCl 500 mg
Ashwagandha root extract (Withania somnifera) 300 mg`;

const engine = (result, id) => result.engines.find((entry) => entry.id === id);
const texts = (engineResult) => engineResult.findings.map((finding) => `${finding.status} ${finding.spec} ${finding.text}`).join(' | ');

test('salt table: exact AP-M08 parity on the ten mineral families', () => {
  const byId = Object.fromEntries(MINERAL_SALTS.map((salt) => [salt.id, salt]));
  assert.equal(byId['mg-bisglycinate'].percent, 14.10);
  assert.equal(byId['mg-oxide'].percent, 60.30);
  assert.equal(byId['mg-citrate-3-2'].percent, 16.16);
  assert.equal(byId['mg-citrate-3-2-nonahydrate'].percent, 11.89);
  assert.equal(byId['mg-hydrogen-citrate'].percent, 11.34);
  assert.equal(byId['mg-malate-1-1'].percent, 15.54);
  assert.equal(byId['zn-bisglycinate'].percent, 30.62);
  assert.equal(byId['zn-bisglycinate-monohydrate'].percent, 28.24);
  assert.equal(byId['zn-gluconate'].percent, 14.35);
  assert.equal(byId['zn-gluconate-trihydrate'].percent, 12.83);
  assert.equal(byId['zn-picolinate'].percent, 21.12);
  assert.equal(byId['zn-oxide'].percent, 80.34);
  assert.equal(byId['ca-carbonate'].percent, 40.04);
  assert.equal(byId['ca-citrate'].percent, 24.12);
  assert.equal(byId['ca-citrate-tetrahydrate'].percent, 21.08);
});

test('compliant transparent label: no WARN finding in any engine', () => {
  const result = analyzeLabel(COMPLIANT);
  assert.equal(result.summary.WARN, 0);
  assert.equal(engine(result, 'blend').status, 'PASS');
  assert.equal(engine(result, 'stoichiometry').status, 'PASS');
  assert.equal(engine(result, 'fill').status, 'PASS');
  assert.equal(engine(result, 'extracts').status, 'PASS');
  assert.equal(result.meta.format, 'capsule');
  assert.equal(result.meta.servingCount, 3);
  assert.ok(Math.abs(result.meta.totalActiveMassMg - 1026) < 0.01);
  assert.ok(Math.abs(result.meta.mgPerCapsule - 342) < 0.01);
});

test('magnesium bisglycinate 1000 mg / 200 mg = 20% raises WARN AP-M03', () => {
  const result = analyzeLabel('Magnesium bisglycinate 1000 mg (providing 200 mg elemental magnesium)');
  const stoich = engine(result, 'stoichiometry');
  assert.equal(stoich.status, 'WARN');
  assert.match(texts(stoich), /AP-M03/);
  assert.match(texts(stoich), /magnesium oxide/);
});

test('magnesium bisglycinate 700 mg / 84 mg = 12% is PASS', () => {
  const result = analyzeLabel('Magnesium (from 700 mg Magnesium Bisglycinate) 84 mg');
  const stoich = engine(result, 'stoichiometry');
  assert.equal(stoich.status, 'PASS');
  assert.match(texts(stoich), /12\.00%/);
});

test('magnesium bisglycinate 700 mg / 100 mg = 14.29% is INFO borderline', () => {
  const result = analyzeLabel('Magnesium bisglycinate 700 mg (providing 100 mg elemental magnesium)');
  const stoich = engine(result, 'stoichiometry');
  assert.equal(stoich.status, 'INFO');
  assert.match(texts(stoich), /14\.29%/);
});

test('magnesium malate 1000 mg / 210 mg = 21% is INFO (di-magnesium malate), never WARN', () => {
  const result = analyzeLabel('Magnesium malate 1000 mg (providing 210 mg elemental magnesium)');
  const stoich = engine(result, 'stoichiometry');
  assert.equal(stoich.status, 'INFO');
  assert.match(texts(stoich), /di-magnesium malate/);
  assert.match(texts(stoich), /di-magnesium malate/);
  assert.doesNotMatch(texts(stoich), /WARN/);
});

test('magnesium malate 1000 mg / 300 mg = 30% raises WARN', () => {
  const result = analyzeLabel('Magnesium malate 1000 mg (providing 300 mg elemental magnesium)');
  const stoich = engine(result, 'stoichiometry');
  assert.equal(stoich.status, 'WARN');
});

test('anti-double-count: "from 700 mg Magnesium Bisglycinate" counts 700 mg, not 784 mg', () => {
  const result = analyzeLabel('Magnesium (from 700 mg Magnesium Bisglycinate) 84 mg');
  assert.ok(Math.abs(result.meta.totalActiveMassMg - 700) < 0.001);
});

test('anti-double-count: dry-herb equivalent 3,000 mg is not added to the 300 mg extract', () => {
  const result = analyzeLabel('Botanical Extract 10:1 (equiv. to 3,000 mg dry root) 300 mg');
  assert.ok(Math.abs(result.meta.totalActiveMassMg - 300) < 0.001);
});

test('anti-double-count: 1,500 IU is ignored and 37.5 mcg converts to 0.0375 mg', () => {
  const result = analyzeLabel('Vitamin D3 1,500 IU (37.5 mcg)');
  assert.ok(Math.abs(result.meta.totalActiveMassMg - 0.0375) < 0.0001);
});

test('hard capsule overflow: 2,400 mg in 2 HPMC capsules raises WARN AP-M02', () => {
  const result = analyzeLabel('Serving size: 2 HPMC capsules\nUrolithin A 1200 mg\nFisetin 1200 mg');
  const fill = engine(result, 'fill');
  assert.equal(fill.status, 'WARN');
  assert.match(texts(fill), /AP-M02/);
  assert.match(texts(fill), /1200\.0 mg\/capsule/);
});

test('softgel 2,400 mg in 2 softgels: no hard-capsule WARN', () => {
  const result = analyzeLabel('Serving size: 2 softgels\nUrolithin A 1200 mg\nFisetin 1200 mg');
  const fill = engine(result, 'fill');
  assert.equal(fill.status, 'NOT_APPLICABLE');
  assert.match(texts(fill), /does not apply/);
  assert.equal(result.meta.format, 'softgel');
});

test('powder 2,400 mg in 1 scoop: no hard-capsule WARN', () => {
  const result = analyzeLabel('Serving size: 1 scoop\nUrolithin A 1200 mg\nFisetin 1200 mg');
  const fill = engine(result, 'fill');
  assert.equal(fill.status, 'NOT_APPLICABLE');
  assert.equal(result.meta.format, 'powder');
});

test('proprietary blend: N=12 ingredients, 1,100 mg total, bound 91.7 mg, WARN AP-M01', () => {
  const result = analyzeLabel(BLEND_LABEL);
  const blend = engine(result, 'blend');
  assert.equal(blend.status, 'WARN');
  assert.equal(blend.blends.length, 1);
  assert.equal(blend.blends[0].ingredients, 12);
  assert.equal(blend.blends[0].total, 1100);
  assert.ok(Math.abs(blend.blends[0].bound - 1100 / 12) < 0.01);
  assert.match(texts(blend), /AP-M01/);
});

test('proprietary blend label: full scenario statuses (AP-M01, AP-M02, AP-M03, AP-M07)', () => {
  const result = analyzeLabel(BLEND_LABEL);
  assert.equal(engine(result, 'fill').status, 'WARN');
  assert.equal(engine(result, 'stoichiometry').status, 'WARN');
  assert.equal(engine(result, 'extracts').status, 'WARN');
  assert.match(texts(engine(result, 'extracts')), /AP-M07/);
  assert.equal(result.meta.format, 'capsule');
  assert.equal(result.meta.servingCount, 2);
});

test('folic acid and cyanocobalamin are INFO only, never WARN', () => {
  const result = analyzeLabel('Folic acid 400 mcg\nCyanocobalamin 100 mcg');
  const extracts = engine(result, 'extracts');
  assert.equal(extracts.status, 'INFO');
  assert.match(texts(extracts), /Synthetic form disclosed/);
  assert.equal(result.summary.WARN, 0);
});

test('monacolin K / red yeast rice is WARN under Regulation (EU) 2026/2677', () => {
  const result = analyzeLabel('Red Yeast Rice (Monacolin K) 2.9 mg');
  const reg = engine(result, 'regulatory');
  assert.equal(reg.status, 'WARN');
  assert.match(texts(reg), /2026\/2677/);
  assert.match(texts(reg), /Annex III Part A/);
});

test('Urolithin A and Fisetin are WARN: not on the EU Novel Food Union List', () => {
  const urolithin = analyzeLabel('Urolithin A 500 mg');
  assert.equal(engine(urolithin, 'regulatory').status, 'WARN');
  assert.match(texts(engine(urolithin, 'regulatory')), /Not authorized on the EU Novel Food Union List/);
  const fisetin = analyzeLabel('Fisetin 100 mg');
  assert.equal(engine(fisetin, 'regulatory').status, 'WARN');
});

test('EGCG: 900 mg raises WARN, 400 mg is INFO, both under (EU) 2022/2340', () => {
  const high = analyzeLabel('Green Tea Extract (EGCG) 900 mg');
  assert.equal(engine(high, 'regulatory').status, 'WARN');
  assert.match(texts(engine(high, 'regulatory')), /2022\/2340/);
  const low = analyzeLabel('Green Tea Extract (EGCG) 400 mg');
  assert.equal(engine(low, 'regulatory').status, 'INFO');
  assert.match(texts(engine(low, 'regulatory')), /2022\/2340/);
});

test('beta-NMN: 300 mg is INFO, 500 mg is WARN under (EU) 2026/2732', () => {
  const ok = analyzeLabel('beta-NMN 300 mg');
  assert.equal(engine(ok, 'regulatory').status, 'INFO');
  assert.match(texts(engine(ok, 'regulatory')), /2026\/2732/);
  const over = analyzeLabel('beta-NMN 500 mg');
  assert.equal(engine(over, 'regulatory').status, 'WARN');
  assert.match(texts(engine(over, 'regulatory')), /300 mg\/day/);
});

test('PQQ: 20 mg is INFO, 25 mg is WARN under (EU) 2018/1122', () => {
  const ok = analyzeLabel('PQQ 20 mg');
  assert.equal(engine(ok, 'regulatory').status, 'INFO');
  const over = analyzeLabel('PQQ 25 mg');
  assert.equal(engine(over, 'regulatory').status, 'WARN');
  assert.match(texts(engine(over, 'regulatory')), /2018\/1122/);
});

test('L-ergothioneine: synthetic 20 mg INFO, fermented 20 mg WARN, 40 mg WARN', () => {
  const synthetic = analyzeLabel('L-Ergothioneine 20 mg');
  assert.equal(engine(synthetic, 'regulatory').status, 'INFO');
  const fermented = analyzeLabel('Fermented L-ergothioneine 20 mg');
  assert.equal(engine(fermented, 'regulatory').status, 'WARN');
  const over = analyzeLabel('L-Ergothioneine 40 mg');
  assert.equal(engine(over, 'regulatory').status, 'WARN');
});

test('astaxanthin: 6 mg INFO, 9 mg WARN under (EU) 2023/1581 and (EU) 2024/1026', () => {
  const ok = analyzeLabel('Astaxanthin 6 mg');
  assert.equal(engine(ok, 'regulatory').status, 'INFO');
  const over = analyzeLabel('Astaxanthin 9 mg');
  assert.equal(engine(over, 'regulatory').status, 'WARN');
  assert.match(texts(engine(over, 'regulatory')), /2023\/1581/);
});

test('nicotinamide riboside chloride 350 mg WARN, hydrogen malate WARN as not on the Union List', () => {
  const nr = analyzeLabel('Nicotinamide riboside chloride 350 mg');
  assert.equal(engine(nr, 'regulatory').status, 'WARN');
  assert.match(texts(engine(nr, 'regulatory')), /2020\/16/);
  const malate = analyzeLabel('Nicotinamide riboside hydrogen malate 150 mg');
  assert.equal(engine(malate, 'regulatory').status, 'WARN');
  assert.match(texts(engine(malate, 'regulatory')), /hydrogen malate is not on the EU Novel Food Union List/);
});

test('citicoline 600 mg, resveratrol 200 mg, spermidine 8 mg, magnesium L-threonate 300 mg: WARN', () => {
  assert.equal(engine(analyzeLabel('Citicoline 600 mg'), 'regulatory').status, 'WARN');
  assert.equal(engine(analyzeLabel('Trans-resveratrol 200 mg'), 'regulatory').status, 'WARN');
  assert.equal(engine(analyzeLabel('Spermidine 8 mg'), 'regulatory').status, 'WARN');
  assert.equal(engine(analyzeLabel('Magnesium L-threonate 300 mg'), 'regulatory').status, 'WARN');
});

test('novel food co-citation: EUR-Lex 2015/2283 plus the verified xix.maison reference', () => {
  const result = analyzeLabel(NOVEL_LABEL);
  assert.ok(result.citations.length === 2);
  assert.equal(result.citations[0].url, 'https://eur-lex.europa.eu/eli/reg/2015/2283/oj');
  assert.equal(result.citations[1].url, 'https://xix.maison/en/dossiers/eu-novel-food-limits');
});

test('novel food label scenario: hard-capsule overflow plus regulatory WARN (Urolithin A, Fisetin, Monacolin K, EGCG)', () => {
  const result = analyzeLabel(NOVEL_LABEL);
  assert.equal(engine(result, 'fill').status, 'WARN');
  assert.equal(engine(result, 'regulatory').status, 'WARN');
  const reg = texts(engine(result, 'regulatory'));
  assert.match(reg, /Urolithin|Not authorized/);
  assert.match(reg, /2026\/2677/);
  assert.match(reg, /2022\/2340/);
  assert.equal(result.meta.format, 'capsule');
  assert.ok(result.meta.mgPerCapsule > 1100);
});

test('berberine, ashwagandha and piperine: INFO advisories only', () => {
  for (const text of ['Berberine 500 mg', 'Ashwagandha root 300 mg', 'Piperine 5 mg']) {
    const result = analyzeLabel(text);
    assert.equal(engine(result, 'regulatory').status, 'INFO');
    assert.equal(engine(result, 'regulatory').findings[0].status, 'INFO');
  }
});

test('liposomal capsule claim without TEM/DLS: INFO only', () => {
  const result = analyzeLabel('Serving size: 1 capsule\nLiposomal vitamin C 500 mg');
  const extracts = engine(result, 'extracts');
  assert.equal(extracts.status, 'INFO');
  assert.match(texts(extracts), /TEM\/DLS/);
});

test('magnesium oxide disclosure: INFO only, never WARN', () => {
  const result = analyzeLabel('Magnesium oxide 500 mg');
  const extracts = engine(result, 'extracts');
  assert.match(texts(extracts), /Oxide salt disclosed/);
  assert.equal(result.summary.WARN, 0);
});

test('manual stoichiometry calculator: bisglycinate 1000/200 WARN, 700/84 PASS, malate 1000/210 INFO', () => {
  assert.equal(calcStoichiometry('mg-bisglycinate', 1000, 200).status, 'WARN');
  assert.equal(calcStoichiometry('mg-bisglycinate', 700, 84).status, 'PASS');
  assert.equal(calcStoichiometry('mg-malate-1-1', 1000, 210).status, 'INFO');
  assert.equal(calcStoichiometry('mg-malate-1-1', 1000, 300).status, 'WARN');
  const calcium = calcStoichiometry('ca-citrate', 1000, 260);
  assert.equal(calcium.status, 'WARN');
  assert.ok(calcium.ratio > 25);
});

test('manual stoichiometry calculator: invalid input yields MISSING', () => {
  assert.equal(calcStoichiometry('mg-bisglycinate', 0, 100).status, 'MISSING');
  assert.equal(calcStoichiometry('unknown-salt', 1000, 100).status, 'MISSING');
});

test('empty label: engines report MISSING or INFO without exception', () => {
  const result = analyzeLabel('   ');
  assert.equal(result.engines.length, 5);
  assert.ok(result.summary.WARN === 0);
  assert.equal(engine(result, 'blend').status, 'PASS');
});

test('OCR-style wrapped label: a continuation line in parentheses is merged with its mineral line', () => {
  const wrapped = `Supplement Facts
Serving size: 3 HPMC capsules
Magnesium bisglycinate 700 mg
(providing 84 mg elemental magnesium)
Botanical extract standardized to 5% marker 300 mg
PQQ 20 mg
Astaxanthin 6 mg`;
  const result = analyzeLabel(wrapped);
  assert.equal(engine(result, 'stoichiometry').status, 'PASS');
  assert.equal(engine(result, 'fill').status, 'PASS');
  assert.ok(Math.abs(result.meta.totalActiveMassMg - 1026) < 0.01);
  assert.equal(result.summary.WARN, 0);
  assert.equal(result.summary.MISSING, 0);
});

test('markdown report contains engine table, findings and tool URL', () => {
  const result = analyzeLabel(COMPLIANT);
  const markdown = toScanMarkdownReport(result, COMPLIANT);
  assert.match(markdown, /# Acta Probata — Label Scan Report/);
  assert.match(markdown, /\| Engine \| Spec \| Status \|/);
  assert.match(markdown, /https:\/\/actaprobata\.org\/scan\//);
  assert.match(markdown, /Serving size: 3 HPMC capsules/);
});
