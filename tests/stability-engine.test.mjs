import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  GAS_CONSTANT,
  DEFAULT_EA_KJ,
  REFERENCE_CONDITION,
  VAPOUR_PRESSURE_KPA,
  ICH_CONDITIONS,
  MATERIALS,
  DESICCANTS,
  DEMO_PRESETS,
  humidityScalingFactor,
  screenPackaging,
  arrheniusFactor,
  screenThermal,
  toStabilityMarkdown,
} from '../src/lib/stability-engine.mjs';

const ROOT = new URL('..', import.meta.url);
const read = (relative) => readFileSync(new URL(relative, ROOT), 'utf8');

test('constants: gas constant, default activation energy and reference condition', () => {
  assert.equal(GAS_CONSTANT, 8.3144626);
  assert.equal(DEFAULT_EA_KJ, 83.14);
  assert.deepEqual(REFERENCE_CONDITION, { temperatureC: 38, rhPercent: 90 });
  assert.equal(VAPOUR_PRESSURE_KPA[38], 6.63);
  assert.equal(VAPOUR_PRESSURE_KPA[25], 3.17);
});

test('vapour pressure scaling: reference condition returns 1', () => {
  assert.equal(humidityScalingFactor({ temperatureC: 38, rhPercent: 90 }), 1);
});

test('vapour pressure scaling: ICH Zone II 25 °C / 60% RH is about 0.319', () => {
  const factor = humidityScalingFactor({ temperatureC: 25, rhPercent: 60 });
  assert.ok(factor > 0.315 && factor < 0.322, `zone II factor ${factor}`);
  assert.equal(factor, 0.3188);
});

test('vapour pressure scaling: ICH Zone IVb 30 °C / 75% RH is about 0.534', () => {
  const factor = humidityScalingFactor({ temperatureC: 30, rhPercent: 75 });
  assert.ok(factor > 0.53 && factor < 0.538, `zone IVb factor ${factor}`);
});

test('vapour pressure scaling: accelerated 40 °C / 75% RH is about 0.928', () => {
  const factor = humidityScalingFactor({ temperatureC: 40, rhPercent: 75 });
  assert.ok(factor > 0.92 && factor < 0.935, `accelerated factor ${factor}`);
});

test('ICH conditions table: zone II, IVb, accelerated and raw', () => {
  assert.equal(ICH_CONDITIONS.length, 4);
  assert.equal(ICH_CONDITIONS[3].scalingFactor, 1);
});

test('daily ingress: monobloc aluminum at Zone II = WVTR x area x 1000 x factor', () => {
  const result = screenPackaging({ materialId: 'monobloc', conditionId: 'zone2', months: 24, desiccantId: 'sieve-4a', desiccantMassG: 2 });
  assert.equal(result.wvtr, 0.04);
  assert.equal(result.areaM2, 0.02);
  assert.equal(result.scalingFactor, 0.3188);
  const expected = 0.04 * 0.02 * 1000 * 0.3188;
  assert.ok(Math.abs(result.dailyMg - expected) < 0.002, `daily ${result.dailyMg}`);
  assert.ok(Math.abs(result.dailyMg - 0.255) < 0.002);
});

test('cumulative ingress over 24 months uses 30.4375 days per month', () => {
  const result = screenPackaging({ materialId: 'monobloc', conditionId: 'zone2', months: 24, desiccantId: 'sieve-4a', desiccantMassG: 2 });
  assert.equal(result.shelfDays, 730.5);
  assert.ok(Math.abs(result.totalIngressMg - result.dailyMg * 730.5) < 0.2);
  assert.ok(result.totalIngressMg > 180 && result.totalIngressMg < 192);
});

test('raw unscaled WVTR: scaling factor is 1 and ingress is the measured figure', () => {
  const result = screenPackaging({ materialId: 'mono-pe', conditionId: 'raw', months: 24, desiccantId: 'sieve-4a', desiccantMassG: 2 });
  assert.equal(result.scalingFactor, 1);
  assert.ok(Math.abs(result.dailyMg - 12.5) < 0.01);
});

test('desiccant capacity: 4A sieve holds 18% w/w and silica gel 10% w/w', () => {
  const sieve = screenPackaging({ materialId: 'hdpe', conditionId: 'zone2', desiccantId: 'sieve-4a', desiccantMassG: 2 });
  const silica = screenPackaging({ materialId: 'hdpe', conditionId: 'zone2', desiccantId: 'silica', desiccantMassG: 2 });
  assert.equal(sieve.capacityMg, 360);
  assert.equal(silica.capacityMg, 200);
});

test('4A sieve saturates 1.8 times later than silica gel at the same mass', () => {
  const sieve = screenPackaging({ materialId: 'hdpe', conditionId: 'zone2', desiccantId: 'sieve-4a', desiccantMassG: 2 });
  const silica = screenPackaging({ materialId: 'hdpe', conditionId: 'zone2', desiccantId: 'silica', desiccantMassG: 2 });
  assert.ok(sieve.saturationDays > silica.saturationDays);
  const ratio = sieve.saturationDays / silica.saturationDays;
  assert.ok(Math.abs(ratio - 1.8) < 0.02, `ratio ${ratio}`);
});

test('no desiccant: capacity 0, no saturation day and WARN', () => {
  const result = screenPackaging({ materialId: 'hdpe', conditionId: 'zone2', desiccantId: 'none', desiccantMassG: 0 });
  assert.equal(result.capacityMg, 0);
  assert.equal(result.saturationDays, null);
  assert.equal(result.status, 'WARN');
  assert.match(result.reading, /No desiccant declared/);
});

test('monobloc aluminum with 2 g of 4A sieve passes a 24-month dated period at Zone II', () => {
  const result = screenPackaging({ materialId: 'monobloc', conditionId: 'zone2', months: 24, desiccantId: 'sieve-4a', desiccantMassG: 2 });
  assert.ok(result.saturationDays > result.shelfDays);
  assert.ok(result.saturationDays > 1400 && result.saturationDays < 1420);
  assert.equal(result.status, 'PASS');
});

test('high-barrier Mono-PE pouch at the unscaled 38 °C / 90% RH stress saturates the 4A sieve in weeks', () => {
  const result = screenPackaging({ materialId: 'mono-pe', conditionId: 'raw', months: 24, desiccantId: 'sieve-4a', desiccantMassG: 2 });
  assert.equal(result.status, 'WARN');
  assert.ok(result.saturationDays > 28 && result.saturationDays < 30, `saturation ${result.saturationDays}`);
  assert.ok(result.saturationDays < result.shelfDays);
});

test('a desiccant that lasts to the dated period with less than 20% margin is INFO', () => {
  const result = screenPackaging({
    wvtr: 0.0565,
    areaM2: 0.025,
    conditionId: 'zone2',
    months: 24,
    desiccantId: 'sieve-4a',
    desiccantMassG: 2,
  });
  assert.equal(result.status, 'INFO');
  assert.ok(result.saturationDays > result.shelfDays);
  assert.ok(result.saturationDays < result.shelfDays * 1.2);
  assert.match(result.reading, /margin below 20%/);
});

test('uncoated PLA pouch fails the 12-month dated period in every zone', () => {
  for (const conditionId of ['zone2', 'zone4b', 'accelerated']) {
    const result = screenPackaging({ materialId: 'pla', conditionId, months: 12, desiccantId: 'sieve-4a', desiccantMassG: 2 });
    assert.equal(result.status, 'WARN', `PLA ${conditionId}`);
  }
});

test('materials and desiccants: five container presets and three desiccant grades', () => {
  assert.equal(MATERIALS.length, 5);
  assert.equal(DESICCANTS.length, 3);
  assert.deepEqual(
    MATERIALS.map((material) => material.wvtr),
    [0.01, 0.04, 0.5, 1.2, 30.0],
  );
  assert.equal(DESICCANTS[1].capacityFraction, 0.1);
});

test('Arrhenius: 25 °C to 40 °C at Ea 83.14 kJ/mol gives a factor between 4.95 and 5.02', () => {
  const { factor } = arrheniusFactor({ eaKJ: 83.14, temperatureRefC: 25, temperatureExpC: 40 });
  assert.ok(factor > 4.95 && factor < 5.02, `AF ${factor}`);
  assert.equal(factor, 4.985);
});

test('Arrhenius: 60 days at 40 °C are about 299 equivalent days at 25 °C', () => {
  const result = screenThermal({ eaKJ: 83.14, temperatureRefC: 25, temperatureExpC: 40, exposureDays: 60 });
  assert.ok(result.equivalentDays > 295 && result.equivalentDays < 303, `equivalent ${result.equivalentDays}`);
  assert.ok(Math.abs(result.equivalentDays - 299) < 1);
});

test('Arrhenius: equal temperatures give a factor of 1 and no acceleration', () => {
  const { factor } = arrheniusFactor({ eaKJ: 83.14, temperatureRefC: 25, temperatureExpC: 25 });
  assert.equal(factor, 1);
  const result = screenThermal({ eaKJ: 83.14, temperatureRefC: 25, temperatureExpC: 25, exposureDays: 60 });
  assert.equal(result.equivalentDays, 60);
  assert.equal(result.status, 'PASS');
});

test('Arrhenius: the factor of the reverse direction is the reciprocal', () => {
  const up = arrheniusFactor({ eaKJ: 83.14, temperatureRefC: 25, temperatureExpC: 40 }).factor;
  const down = arrheniusFactor({ eaKJ: 83.14, temperatureRefC: 40, temperatureExpC: 25 }).factor;
  assert.ok(Math.abs(up * down - 1) < 0.002, `${up} x ${down}`);
});

test('Arrhenius: local Q10 at 25 °C is about 3 for Ea 83.14 kJ/mol', () => {
  const { q10 } = arrheniusFactor({ eaKJ: 83.14, temperatureRefC: 25, temperatureExpC: 40 });
  assert.ok(q10 > 2.9 && q10 < 3.05, `Q10 ${q10}`);
});

test('Arrhenius: a lower activation energy gives a smaller acceleration', () => {
  const low = arrheniusFactor({ eaKJ: 50, temperatureRefC: 25, temperatureExpC: 40 }).factor;
  const high = arrheniusFactor({ eaKJ: 120, temperatureRefC: 25, temperatureExpC: 40 }).factor;
  assert.ok(low < high);
  assert.ok(low > 1);
});

test('thermal screening: a 60-day 40 °C excursion is WARN with the equivalent duration', () => {
  const result = screenThermal({ eaKJ: 83.14, temperatureRefC: 25, temperatureExpC: 40, exposureDays: 60, zeroOverage: true });
  assert.equal(result.status, 'WARN');
  assert.match(result.reading, /six months or more/);
  assert.ok(result.zeroOverageNote);
  assert.match(result.zeroOverageNote, /no overage at T0/);
});

test('thermal screening: a short warm excursion stays PASS and zero overage raises the reading to INFO', () => {
  const base = screenThermal({ eaKJ: 83.14, temperatureRefC: 25, temperatureExpC: 30, exposureDays: 10 });
  assert.equal(base.status, 'PASS');
  const flagged = screenThermal({ eaKJ: 83.14, temperatureRefC: 25, temperatureExpC: 30, exposureDays: 10, zeroOverage: true });
  assert.equal(flagged.status, 'INFO');
  assert.match(flagged.reading, /no legal overage at T0/);
});

test('thermal screening: an exposure of 40 days at 40 °C reaches WARN through the 180-day threshold', () => {
  const result = screenThermal({ eaKJ: 83.14, temperatureRefC: 25, temperatureExpC: 40, exposureDays: 40 });
  assert.equal(result.status, 'WARN');
  assert.ok(result.equivalentDays >= 180);
  assert.ok(result.equivalentDays < 205);
});

test('demo presets: three one-click presets with the documented statuses', () => {
  assert.equal(DEMO_PRESETS.length, 3);
  const [monobloc, monoPe, thermal] = DEMO_PRESETS;
  assert.equal(screenPackaging(monobloc.packaging).status, 'PASS');
  assert.equal(screenPackaging(monoPe.packaging).status, 'WARN');
  const t = screenThermal(thermal.thermal);
  assert.equal(t.status, 'WARN');
  assert.ok(t.factor > 4.95 && t.factor < 5.02);
  assert.ok(t.equivalentDays > 295 && t.equivalentDays < 303);
  assert.equal(thermal.thermal.zeroOverage, true);
});

test('markdown export: both modules, the status and the screening caveat', () => {
  const report = {
    packaging: screenPackaging(DEMO_PRESETS[1].packaging),
    thermal: screenThermal(DEMO_PRESETS[2].thermal),
  };
  const markdown = toStabilityMarkdown(report);
  assert.match(markdown, /Moisture ingress and desiccant saturation/);
  assert.match(markdown, /Arrhenius thermal acceleration/);
  assert.match(markdown, /Status: WARN/);
  assert.match(markdown, /never replaces real-time ICH Q1A\(R2\) HPLC stability testing/);
  assert.match(markdown, /actaprobata\.org\/stability-calc/);
});

test('stability page: banner, three presets, exports, SSR tables and JSON-LD nodes', () => {
  const source = read('src/pages/stability-calc.astro');
  assert.ok(
    source.includes(
      '100% client-side physical screening model — first-principles WVTR permeation and Arrhenius kinetic estimation.',
    ),
  );
  assert.ok(source.includes('never replaces real-time ICH Q1A(R2) HPLC stability testing'));
  for (const label of [
    'Monobloc aluminum + 2 g 4A sieve (24m, 25 C / 60% RH)',
    'High-barrier Mono-PE pouch + 2 g 4A sieve (24m, 38 C / 90% RH unscaled stress)',
    '60-day 40 C summer warehouse excursion (Ea = 83.14 kJ/mol, 0% legal overage)',
    'Copy Markdown Screening Report',
    'Export JSON',
  ]) {
    assert.ok(source.includes(label), `missing ${label}`);
  }
  assert.ok((source.match(/<table/g) ?? []).length >= 3);
  assert.match(source, /'@type': 'SoftwareApplication'/);
  assert.match(source, /'@type': 'TechArticle'/);
  assert.match(source, /Methodological limitations/);
  assert.match(source, /deliquescence relative humidity/);
  assert.match(source, /glass transition/);
  assert.match(source, /id="embed-bar"/);
  assert.ok(!source.includes('innerHTML'));
  assert.ok(!source.includes('cspConnectExtra'));
  assert.ok((source.match(/textContent/g) ?? []).length >= 5);
});
