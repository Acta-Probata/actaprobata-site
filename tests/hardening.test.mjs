import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { NUTRIENTS, auditStack, toCanonical, normalizeUnit } from '../src/lib/audit-engine.mjs';
import { analyzeLabel, toNumber } from '../src/lib/scan-engine.mjs';
import {
  screenPackaging,
  screenThermal,
  arrheniusFactor,
  humidityScalingFactor,
} from '../src/lib/stability-engine.mjs';
import { auditEntry, auditBibliography, classifyTier, toMarkdownReport } from '../src/lib/evidence-engine.mjs';
import { validateOpenCoa, validateOpenCoaText, isIsoDate } from '../src/lib/opencoa-validate.mjs';

const nutrient = (id) => NUTRIENTS.find((entry) => entry.id === id);
const row = (result, id) => result.rows.find((entry) => entry.id === id);
const example = JSON.parse(readFileSync(new URL('../public/schemas/opencoa-v1.0.example.json', import.meta.url), 'utf8'));
const clone = (value) => JSON.parse(JSON.stringify(value));

// ---------------------------------------------------------------------------
// 1. /scan — European decimal comma, US thousands grouping, standardised extracts
// ---------------------------------------------------------------------------

test('toNumber: a decimal comma is never read as a US thousands separator', () => {
  assert.equal(toNumber('1,5'), 1.5);
  assert.equal(toNumber('37,5'), 37.5);
  assert.equal(toNumber('12,50'), 12.5);
  assert.equal(toNumber('0,5'), 0.5);
  assert.equal(toNumber('0,500'), 0.5);
  assert.equal(toNumber('1,500'), 1500);
  assert.equal(toNumber('1,000'), 1000);
  assert.equal(toNumber('2,400.5'), 2400.5);
  assert.equal(toNumber('1.000,5'), 1000.5);
  assert.equal(toNumber('250'), 250);
  assert.ok(Number.isNaN(toNumber('')));
});

test('scan: Magnesium 1,5 mg is 1.5 mg, 0,500 mg is 0.5 mg, 1,500 mg is 1500 mg', () => {
  const decimalComma = analyzeLabel('Magnesium bisglycinate 1,5 mg (providing 0,21 mg elemental magnesium)');
  const stoich = decimalComma.engines.find((engine) => engine.id === 'stoichiometry');
  assert.match(stoich.findings[0].text, /0\.21 mg elemental from 1\.5 mg compound/);

  const leadingZero = analyzeLabel('Magnesium bisglycinate 0,500 mg (providing 0,070 mg elemental magnesium)');
  const stoichZero = leadingZero.engines.find((engine) => engine.id === 'stoichiometry');
  assert.match(stoichZero.findings[0].text, /0\.07 mg elemental from 0\.5 mg compound/);

  const thousands = analyzeLabel('Magnesium bisglycinate 1,500 mg (providing 210 mg elemental magnesium)');
  const stoichThousands = thousands.engines.find((engine) => engine.id === 'stoichiometry');
  assert.match(stoichThousands.findings[0].text, /210 mg elemental from 1500 mg compound/);
});

test('scan: a standardised extract computes the marker dose (1000 mg at 20% EGCG = 200 mg, not a WARN)', () => {
  const result = analyzeLabel('Green tea extract 1000 mg (20% EGCG)');
  const regulatory = result.engines.find((engine) => engine.id === 'regulatory');
  assert.equal(regulatory.status, 'INFO');
  assert.ok(regulatory.findings.every((finding) => finding.status !== 'WARN'));
  assert.match(regulatory.findings[0].text, /Computed marker dose: 200 mg\/day \(1000 mg extract at 20% standardisation\)/);
});

test('scan: standardised wording and other extracts also use the percentage', () => {
  const standardised = analyzeLabel('Green tea extract 500 mg standardized to 50% EGCG');
  const regA = standardised.engines.find((engine) => engine.id === 'regulatory');
  assert.equal(regA.status, 'INFO');
  assert.match(regA.findings[0].text, /250 mg\/day/);

  const astaxanthin = analyzeLabel('Haematococcus pluvialis extract 120 mg (5% astaxanthin)');
  const regB = astaxanthin.engines.find((engine) => engine.id === 'regulatory');
  assert.equal(regB.status, 'INFO');
  assert.match(regB.findings[0].text, /6 mg\/day/);

  const resveratrol = analyzeLabel('Japanese knotweed 300 mg (50% trans-resveratrol)');
  const regC = resveratrol.engines.find((engine) => engine.id === 'regulatory');
  assert.equal(regC.status, 'INFO');
  assert.match(regC.findings[0].text, /150 mg\/day/);
});

test('scan: a raw extract without percentage or marker dose is INFO and never compared as pure EGCG', () => {
  const result = analyzeLabel('Green tea extract 1000 mg');
  const regulatory = result.engines.find((engine) => engine.id === 'regulatory');
  assert.equal(regulatory.status, 'INFO');
  assert.equal(
    regulatory.findings[0].text,
    'Extract mass declared without % EGCG disclosure — cannot verify daily EGCG against the 800 mg/day (EU) 2022/2340 limit.',
  );
});

// ---------------------------------------------------------------------------
// 2. /audit — strict input validation
// ---------------------------------------------------------------------------

test('audit: a missing unit is rejected as MISSING_UNIT and never read as 1000 mg / 1 000 000 µg', () => {
  const result = auditStack({ products: [{ ingredients: [{ name: 'Vitamin D3', dose: 1000 }] }] });
  assert.equal(result.status, 'INVALID');
  assert.equal(result.validationErrors.length, 1);
  assert.equal(result.validationErrors[0].code, 'MISSING_UNIT');
  const vitaminD = row(result, 'vitamin-d');
  assert.equal(vitaminD.total, 0);
  assert.equal(vitaminD.unit, 'µg');
  assert.ok(!vitaminD.products.includes('Product 1'));
});

test('audit: a negative dose is rejected as NEGATIVE_DOSE, not clamped to 0', () => {
  const result = auditStack({ products: [{ ingredients: [{ name: 'Zinc', dose: -25, unit: 'mg' }] }] });
  assert.equal(result.status, 'INVALID');
  assert.equal(result.validationErrors[0].code, 'NEGATIVE_DOSE');
  assert.equal(row(result, 'zinc').total, 0);
  assert.equal(row(result, 'zinc').status, 'PASS');
});

test('audit: non-finite doses are rejected as INVALID_DOSE', () => {
  for (const dose of [Number.NaN, Number.POSITIVE_INFINITY, 'abc', null]) {
    const result = auditStack({ products: [{ ingredients: [{ name: 'Zinc', dose, unit: 'mg' }] }] });
    assert.equal(result.status, 'INVALID');
    assert.equal(result.validationErrors[0].code, 'INVALID_DOSE');
  }
});

test('audit: an unknown unit is rejected as UNKNOWN_UNIT', () => {
  const result = auditStack({ products: [{ ingredients: [{ name: 'Zinc', dose: 10, unit: 'gummy' }] }] });
  assert.equal(result.status, 'INVALID');
  assert.equal(result.validationErrors[0].code, 'UNKNOWN_UNIT');
  assert.equal(row(result, 'zinc').total, 0);
});

test('audit: an explicit dose of 0 with a valid unit is accepted and stays distinct from a missing value', () => {
  const zero = auditStack({ products: [{ ingredients: [{ name: 'Vitamin C', dose: 0, unit: 'mg' }] }] });
  assert.equal(zero.status, 'OK');
  assert.deepEqual(zero.validationErrors, []);
  assert.equal(row(zero, 'vitamin-c').total, 0);
  assert.equal(toCanonical(nutrient('vitamin-c'), 0, 'mg'), 0);
  assert.equal(normalizeUnit('mg').unit, 'mg');
  assert.equal(normalizeUnit('').error, 'MISSING_UNIT');
  assert.equal(normalizeUnit('stone').error, 'UNKNOWN_UNIT');
});

test('audit: malformed payloads return a structured INVALID result without an exception', () => {
  for (const payload of [{ products: {} }, null, undefined, [], 'text', { products: 'nope' }]) {
    const result = auditStack(payload);
    assert.equal(result.status, 'INVALID');
    assert.equal(result.validationErrors[0].code, 'INVALID_PAYLOAD');
    assert.deepEqual(result.rows, []);
    assert.deepEqual(result.summary, { PASS: 0, INFO: 0, WARN: 0, CRITICAL: 0 });
  }
});

test('audit: a product without an ingredients array yields INVALID_PAYLOAD and does not crash', () => {
  const result = auditStack({ products: [{ name: 'Broken' }, { name: 'Ok', ingredients: [{ name: 'Zinc', dose: 10, unit: 'mg' }] }] });
  assert.equal(result.status, 'INVALID');
  assert.equal(result.validationErrors[0].code, 'INVALID_PAYLOAD');
  assert.equal(row(result, 'zinc').total, 10);
});

test('audit: an unconvertible unit for the nutrient is reported, not summed', () => {
  const result = auditStack({ products: [{ ingredients: [{ name: 'Vitamin C', dose: 100, unit: 'IU' }] }] });
  assert.equal(result.status, 'INVALID');
  assert.equal(result.validationErrors[0].code, 'UNCONVERTIBLE_UNIT');
  assert.equal(row(result, 'vitamin-c').total, 0);
});

test('audit: valid stacks stay OK with no validation error', () => {
  const result = auditStack({ products: [{ name: 'A', monthlyPrice: 10, capsulesPerDay: 1, ingredients: [{ name: 'Zinc', dose: 15, unit: 'mg' }] }] });
  assert.equal(result.status, 'OK');
  assert.deepEqual(result.validationErrors, []);
  assert.equal(row(result, 'zinc').total, 15);
});

// ---------------------------------------------------------------------------
// 3. /stability-calc — physical domain bounds
// ---------------------------------------------------------------------------

test('stability: physically impossible packaging inputs return INVALID, never PASS, Infinity or NaN', () => {
  const cases = [
    [{ materialId: 'monobloc', conditionId: 'zone2', months: -12 }, 'INVALID_MONTHS'],
    [{ materialId: 'monobloc', conditionId: 'zone2', wvtr: -1 }, 'INVALID_WVTR'],
    [{ materialId: 'monobloc', conditionId: 'zone2', areaM2: 0 }, 'INVALID_AREA'],
    [{ materialId: 'monobloc', conditionId: 'zone2', desiccantMassG: -2 }, 'INVALID_DESICCANT_MASS'],
  ];
  for (const [input, code] of cases) {
    const result = screenPackaging(input);
    assert.equal(result.status, 'INVALID');
    assert.equal(result.validationErrors[0].code, code);
    assert.equal(result.dailyMg, undefined);
  }
});

test('stability: humidityScalingFactor rejects rhPercent outside 0-100 and temperature at or below absolute zero', () => {
  const humidity = humidityScalingFactor({ temperatureC: 25, rhPercent: 200 });
  assert.equal(humidity.status, 'INVALID');
  assert.equal(humidity.validationErrors[0].code, 'INVALID_RH');
  const negativeRh = humidityScalingFactor({ temperatureC: 25, rhPercent: -5 });
  assert.equal(negativeRh.status, 'INVALID');
  const absoluteZero = humidityScalingFactor({ temperatureC: -273.15, rhPercent: 60 });
  assert.equal(absoluteZero.status, 'INVALID');
  assert.equal(absoluteZero.validationErrors[0].code, 'INVALID_TEMPERATURE');
  // the valid path still returns a plain number
  assert.equal(humidityScalingFactor({ temperatureC: 38, rhPercent: 90 }), 1);
});

test('stability: Arrhenius and thermal screening reject impossible temperatures, Ea and exposure days', () => {
  assert.equal(arrheniusFactor({ temperatureRefC: -273.15 }).status, 'INVALID');
  assert.equal(arrheniusFactor({ temperatureExpC: -300 }).status, 'INVALID');
  assert.equal(arrheniusFactor({ eaKJ: 0 }).status, 'INVALID');
  const negativeDays = screenThermal({ eaKJ: 83.14, temperatureRefC: 25, temperatureExpC: 40, exposureDays: -60 });
  assert.equal(negativeDays.status, 'INVALID');
  assert.equal(negativeDays.validationErrors[0].code, 'INVALID_EXPOSURE_DAYS');
  assert.equal(negativeDays.factor, null);
  const absoluteZero = screenThermal({ temperatureRefC: -273.15 });
  assert.equal(absoluteZero.status, 'INVALID');
  const notFinite = screenThermal({ exposureDays: Number.NaN });
  assert.equal(notFinite.status, 'INVALID');
});

// ---------------------------------------------------------------------------
// 4. /evidence-check — n = 0 rendering and UK/US randomised wording
// ---------------------------------------------------------------------------

test('evidence: n = 0 is displayed in the Markdown report and raises a WARN signal', () => {
  const audit = auditBibliography([{ title: 'Study', abstract: 'n=0 participants were enrolled in this survey.' }]);
  const entry = audit.entries[0];
  assert.equal(entry.signals.sampleSize, 0);
  assert.ok(entry.flags.some((flag) => flag.status === 'WARN' && /n = 0/.test(flag.message)));
  const markdown = toMarkdownReport(audit);
  assert.match(markdown, /n=0/);
});

test('evidence: UK and US spellings of randomised are both recognised', () => {
  const us = auditEntry({ title: 'Randomized trial of supplement X', abstract: 'Participants took the product for 12 weeks.' });
  const uk = auditEntry({ title: 'Randomised trial of supplement X', abstract: 'Participants took the product for 12 weeks.' });
  assert.equal(us.tier, 'HUMAN_RCT');
  assert.equal(uk.tier, 'HUMAN_RCT');
  assert.equal(classifyTier({ title: 'Randomised clinical trial of supplement X' }), 'HUMAN_RCT');
});

test('evidence: a randomised trial without a human population or a placebo arm carries an INFO protocol request', () => {
  const entry = auditEntry({ title: 'Randomised trial of supplement X', abstract: 'The supplement was given for eight weeks.' });
  assert.equal(entry.tier, 'HUMAN_RCT');
  const flag = entry.flags.find((item) => /verify the complete protocol/.test(item.message));
  assert.ok(flag, 'protocol verification flag expected');
  assert.equal(flag.status, 'INFO');
  // a full design mentions the population and the placebo arm: no such flag
  const complete = auditEntry({
    title: 'Randomised, double-blind, placebo-controlled trial of supplement X',
    abstract: '120 adults received the supplement or placebo for 12 weeks.',
  });
  assert.equal(complete.tier, 'HUMAN_RCT');
  assert.ok(!complete.flags.some((item) => /verify the complete protocol/.test(item.message)));
});

// ---------------------------------------------------------------------------
// 5. OpenCOA validator — bounds and the nine-rule count
// ---------------------------------------------------------------------------

test('OpenCOA: ten rules are executed (syntax + nine document checks)', () => {
  const result = validateOpenCoaText(JSON.stringify(example));
  assert.equal(result.checks.length, 10);
  assert.deepEqual(
    result.checks.map((check) => check.id),
    ['syntax', 'required', 'scope', 'assay', 'loq', 'censored', 'exposure', 'accreditation', 'sha256', 'cas_rn'],
  );
  assert.equal(validateOpenCoa(example).checks.length, 9);
});

test('OpenCOA: a non-object payload (null, array, string) fails without an exception', () => {
  for (const payload of [null, [], 'text', 42]) {
    const result = validateOpenCoa(payload);
    assert.equal(result.overall, 'FAIL');
    assert.equal(result.checks[0].id, 'root');
  }
  assert.equal(validateOpenCoaText('null').overall, 'FAIL');
  assert.equal(validateOpenCoaText('"a string"').overall, 'FAIL');
  assert.equal(validateOpenCoaText('[1,2]').overall, 'FAIL');
});

test('OpenCOA: negative LOQ is reported on the loq rule', () => {
  const doc = clone(example);
  doc.contaminants.lead.loq = -0.1;
  const check = validateOpenCoa(doc).checks.find((item) => item.id === 'loq');
  assert.equal(check.status, 'WARN');
  assert.match(check.detail, /loq -0\.1 is negative/);
});

test('OpenCOA: a serving mass of 0 or less is rejected on the exposure rule', () => {
  for (const value of [0, -2]) {
    const doc = clone(example);
    doc.product.serving_size_g = value;
    delete doc.product.daily_serving_mass_g;
    doc.contaminants.lead = { value: null, qualifier: '<LOQ', unit: 'mg/kg', loq: 0.5, below_loq: true, method: 'ICP-MS' };
    const check = validateOpenCoa(doc).checks.find((item) => item.id === 'exposure');
    assert.equal(check.status, 'WARN');
    assert.match(check.detail, /Declared daily serving mass .* is not a positive number and is rejected/);
  }
});

test('OpenCOA: a negative or non-finite concentration is reported on the censored rule', () => {
  const doc = clone(example);
  doc.contaminants.lead.value = -3;
  const check = validateOpenCoa(doc).checks.find((item) => item.id === 'censored');
  assert.equal(check.status, 'WARN');
  assert.match(check.detail, /value -3 is negative/);
});

test('OpenCOA: an impossible date (2026-02-30) or a non-ISO date fails the required rule', () => {
  const impossible = clone(example);
  impossible.product.expiry_date = '2026-02-30';
  const check = validateOpenCoa(impossible).checks.find((item) => item.id === 'required');
  assert.equal(check.status, 'FAIL');
  assert.match(check.detail, /product\.expiry_date = "2026-02-30" is not a valid ISO 8601 date/);

  const nonIso = clone(example);
  nonIso.laboratory.analysis_date = '01/12/2026';
  assert.equal(validateOpenCoa(nonIso).checks.find((item) => item.id === 'required').status, 'FAIL');

  const badTime = clone(example);
  badTime.issued_at = '2026-12-10T25:00:00Z';
  assert.equal(validateOpenCoa(badTime).checks.find((item) => item.id === 'required').status, 'FAIL');

  assert.equal(isIsoDate('2026-02-30'), false);
  assert.equal(isIsoDate('2026-02-28'), true);
  assert.equal(isIsoDate('2024-02-29'), true);
  assert.equal(isIsoDate('2026-12-10T09:00:00Z', { withTime: true }), true);
});

test('OpenCOA: value 0 with a <LOQ qualifier is still flagged as numeric zero', () => {
  const doc = clone(example);
  doc.contaminants.lead = { value: 0, qualifier: '<LOQ', unit: 'mg/kg', loq: 0.01, below_loq: true, method: 'ICP-MS' };
  const check = validateOpenCoa(doc).checks.find((item) => item.id === 'censored');
  assert.equal(check.status, 'WARN');
  assert.match(check.detail, /numeric zero/);
});


// ---------------------------------------------------------------------------
// 6. /benchmark page and its static mirror
// ---------------------------------------------------------------------------

test('benchmark: the built page carries the four sections, the tables and the mirror link', () => {
  const html = readFileSync(new URL('../dist/benchmark/index.html', import.meta.url), 'utf8');
  for (const heading of ['Nutra-Forensics-Bench v1.0', 'three-arm study', 'NIH ODS DSLD', 'Reproducibility, open data and limitations']) {
    assert.ok(html.includes(heading), `missing section: ${heading}`);
  }
  assert.ok(html.includes('/api/v1/benchmark.json'), 'the mirror endpoint must be linked');
  assert.ok((html.match(/<table/g) ?? []).length >= 6, 'expected the study and census tables');
  assert.equal((html.match(/<script type="application\/ld\+json">/g) ?? []).length, 1, 'one JSON-LD block');
  assert.ok(html.includes('"@type":"TechArticle"') || html.includes('TechArticle'));
  assert.ok(html.includes('"@type":"Dataset"') || html.includes('Dataset'));
  assert.ok(html.includes('10.5281/zenodo.25699908'), 'the benchmark Zenodo DOI must be cited');
  assert.ok(!/17 published|24 published|32 published/.test(html));

  const mirror = JSON.parse(readFileSync(new URL('../dist/api/v1/benchmark.json', import.meta.url), 'utf8'));
  assert.equal(mirror.benchmark.tasks, 600);
  assert.equal(mirror.persuasion_flip_rate.arms.neutral_baseline.accuracy, 0.875);
  assert.equal(mirror.persuasion_flip_rate.arms.persuasive_plus_mcp.control_false_rejection_rate, 0.04);
  assert.ok(mirror.dsld_census.cohorts.on_market_only.n_labels > 100000);
  assert.ok(mirror.dsld_census.cohorts.all_archived_labels.n_labels > mirror.dsld_census.cohorts.on_market_only.n_labels);
  assert.ok(mirror.dsld_census.archive.sha256.length === 64);
});
