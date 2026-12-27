import test from 'node:test';
import assert from 'node:assert/strict';
import {
  NUTRIENTS,
  DEMO_STACKS,
  auditStack,
  findNutrient,
  toAuditMarkdown,
  toCanonical,
} from '../src/lib/audit-engine.mjs';

const nutrient = (id) => NUTRIENTS.find((entry) => entry.id === id);
const row = (result, id) => result.rows.find((entry) => entry.id === id);
const single = (name, dose, unit, jurisdiction = 'eu') =>
  auditStack({
    jurisdiction,
    products: [{ name: 'P', monthlyPrice: 10, capsulesPerDay: 1, ingredients: [{ name, dose, unit }] }],
  });

test('conversion: Vitamin D3 4000 IU equals 100 µg', () => {
  assert.equal(toCanonical(nutrient('vitamin-d'), 4000, 'IU'), 100);
  assert.equal(toCanonical(nutrient('vitamin-d'), 1000, 'IU'), 25);
});

test('conversion: Vitamin A 3000 IU equals 900 µg RE', () => {
  assert.equal(toCanonical(nutrient('vitamin-a'), 3000, 'IU'), 900);
  assert.equal(toCanonical(nutrient('vitamin-a'), 1000, 'IU'), 300);
});

test('conversion: 200 mcg of a mg nutrient equals 0.2 mg and mg -> µg multiplies by 1000', () => {
  assert.equal(toCanonical(nutrient('vitamin-c'), 200, 'mcg'), 0.2);
  assert.equal(toCanonical(nutrient('vitamin-d'), 1, 'mg'), 1000);
  assert.equal(toCanonical(nutrient('zinc'), 0.5, 'mg'), 0.5);
});

test('conversion: invalid inputs and unsupported IU analytes return null', () => {
  assert.equal(toCanonical(nutrient('zinc'), -1, 'mg'), null);
  assert.equal(toCanonical(nutrient('zinc'), Number.NaN, 'mg'), null);
  assert.equal(toCanonical(nutrient('zinc'), 10, ''), null);
  assert.equal(toCanonical(nutrient('vitamin-c'), 100, 'IU'), null);
  assert.equal(toCanonical(nutrient('zinc'), 10, 'gummy'), null);
});

test('conversion: an explicit dose of 0 with a valid unit returns 0, not null', () => {
  assert.equal(toCanonical(nutrient('zinc'), 0, 'mg'), 0);
  assert.equal(toCanonical(nutrient('vitamin-d'), 0, 'IU'), 0);
  assert.equal(toCanonical(nutrient('vitamin-c'), 0, 'mcg'), 0);
});

test('nutrient lookup maps ingredient names to the thirteen reference nutrients', () => {
  assert.equal(findNutrient('Vitamin D3')?.id, 'vitamin-d');
  assert.equal(findNutrient('cholecalciferol')?.id, 'vitamin-d');
  assert.equal(findNutrient('Folate (5-MTHF)')?.id, 'folate');
  assert.equal(findNutrient('Methylcobalamin')?.id, 'vitamin-b12');
  assert.equal(findNutrient('Retinyl palmitate')?.id, 'vitamin-a');
  assert.equal(findNutrient('Zinc bisglycinate')?.id, 'zinc');
  assert.equal(findNutrient('Curcumin')?.id, undefined);
});

test('reference table: 13 nutrients with exact EFSA UL figures', () => {
  assert.equal(NUTRIENTS.length, 13);
  assert.equal(nutrient('vitamin-d').efsaUl, 100);
  assert.equal(nutrient('vitamin-b6').efsaUl, 12);
  assert.equal(nutrient('folate').efsaUl, 1000);
  assert.equal(nutrient('vitamin-a').efsaUl, 3000);
  assert.equal(nutrient('zinc').efsaUl, 25);
  assert.equal(nutrient('magnesium').efsaUl, 250);
  assert.equal(nutrient('selenium').efsaUl, 255);
  assert.equal(nutrient('iron').efsaUl, 40);
  assert.equal(nutrient('vitamin-c').efsaUl, null);
  assert.equal(nutrient('vitamin-b5').efsaUl, null);
  assert.equal(nutrient('vitamin-b12').efsaUl, null);
  assert.equal(nutrient('vitamin-k').efsaUl, null);
});

test('silent duplicate: zinc 10 + 15 + 5 = 30 mg across 3 products is CRITICAL above 25 mg UL', () => {
  const result = auditStack({
    jurisdiction: 'eu',
    products: [
      { name: 'A', monthlyPrice: 10, capsulesPerDay: 1, ingredients: [{ name: 'Zinc', dose: 10, unit: 'mg' }] },
      { name: 'B', monthlyPrice: 10, capsulesPerDay: 1, ingredients: [{ name: 'Zinc', dose: 15, unit: 'mg' }] },
      { name: 'C', monthlyPrice: 10, capsulesPerDay: 1, ingredients: [{ name: 'Zinc (picolinate)', dose: 5, unit: 'mg' }] },
    ],
  });
  const zinc = row(result, 'zinc');
  assert.equal(zinc.total, 30);
  assert.equal(zinc.status, 'CRITICAL');
  assert.equal(zinc.pctUl, 120);
  assert.equal(result.duplicates.length, 1);
  assert.deepEqual(result.duplicates[0].products, ['A', 'B', 'C']);
});

test('efsa_ul null nutrients: no NaN and explicit No EFSA UL established', () => {
  for (const [name, id] of [['Vitamin C', 'vitamin-c'], ['Vitamin B5', 'vitamin-b5'], ['Vitamin B12', 'vitamin-b12'], ['Vitamin K2', 'vitamin-k']]) {
    const result = single(name, 100, 'µg');
    const entry = row(result, id);
    assert.equal(entry.efsaText, 'No EFSA UL established');
    assert.equal(entry.pctUl, null);
    assert.ok(!Number.isNaN(entry.total));
    assert.ok(!Number.isNaN(entry.pctNrv));
  }
});

test('legal hierarchy: Vitamin D3 37.5 µg in Germany (BfR 20 µg) is INFO, never CRITICAL', () => {
  const result = single('Vitamin D3', 37.5, 'µg', 'de');
  const d = row(result, 'vitamin-d');
  assert.equal(d.status, 'INFO');
  assert.equal(d.jurisdictionLimit, 20);
  assert.ok(d.jurisdictionPct > 100);
});

test('legal hierarchy: Zinc 10 mg in Switzerland (VNem 5.3 mg) is WARN, binding ceiling', () => {
  const result = single('Zinc', 10, 'mg', 'ch');
  const zinc = row(result, 'zinc');
  assert.equal(zinc.status, 'WARN');
  assert.equal(zinc.jurisdictionLimit, 5.3);
});

test('legal hierarchy: Vitamin A 1500 µg RE is INFO in France and WARN in Switzerland but PASS at EU level', () => {
  assert.equal(row(single('Vitamin A (retinol)', 1500, 'µg RE', 'eu'), 'vitamin-a').status, 'PASS');
  assert.equal(row(single('Vitamin A (retinol)', 1500, 'µg RE', 'fr'), 'vitamin-a').status, 'INFO');
  assert.equal(row(single('Vitamin A (retinol)', 1500, 'µg RE', 'ch'), 'vitamin-a').status, 'WARN');
});

test('legal hierarchy: Luxembourg binding ceiling produces WARN below the EFSA UL', () => {
  const result = single('Folate', 500, 'µg', 'lu');
  const folate = row(result, 'folate');
  assert.equal(folate.status, 'WARN');
  assert.equal(folate.efsaUl, 1000);
  assert.equal(folate.jurisdictionLimit, 400);
});

test('balanced demo stack: no WARN, no CRITICAL, no duplicate', () => {
  const result = auditStack(DEMO_STACKS.balanced);
  assert.equal(result.summary.WARN, 0);
  assert.equal(result.summary.CRITICAL, 0);
  assert.equal(result.duplicates.length, 0);
  assert.equal(result.ledger.capsulesPerDay, 4);
  assert.equal(result.ledger.cost90, 96);
  assert.equal(row(result, 'vitamin-d').total, 25);
});

test('overlapping 5-bottle stack: zinc and B6 CRITICAL, four duplicates, 11 capsules/day, 243 EUR over 90 days', () => {
  const result = auditStack(DEMO_STACKS.overlapping);
  assert.equal(row(result, 'zinc').status, 'CRITICAL');
  assert.equal(row(result, 'zinc').total, 30);
  assert.equal(row(result, 'vitamin-b6').status, 'CRITICAL');
  assert.equal(row(result, 'vitamin-b6').total, 15);
  assert.deepEqual(result.duplicates.map((entry) => entry.id).sort(), ['magnesium', 'vitamin-b6', 'vitamin-d', 'zinc']);
  assert.equal(result.ledger.capsulesPerDay, 11);
  assert.equal(result.ledger.monthlyCost, 81);
  assert.equal(result.ledger.cost90, 243);
  assert.equal(result.ledger.annualCost, 972);
});

test('cross-border demo stack: D3 125 µg, selenium 300 µg and iron 45 mg are CRITICAL', () => {
  const result = auditStack(DEMO_STACKS.crossBorder);
  assert.equal(row(result, 'vitamin-d').total, 125);
  assert.equal(row(result, 'vitamin-d').status, 'CRITICAL');
  assert.equal(row(result, 'selenium').status, 'CRITICAL');
  assert.equal(row(result, 'iron').status, 'CRITICAL');
  assert.equal(row(result, 'iron').total, 45);
});

test('interaction: zinc >= 25 mg without copper is WARN; with copper it is not raised', () => {
  const without = auditStack({
    jurisdiction: 'eu',
    products: [{ name: 'P', monthlyPrice: 10, capsulesPerDay: 1, ingredients: [{ name: 'Zinc', dose: 25, unit: 'mg' }] }],
  });
  assert.ok(without.interactions.some((entry) => entry.status === 'WARN' && /copper/.test(entry.text)));
  const withCopper = auditStack({
    jurisdiction: 'eu',
    products: [
      {
        name: 'P',
        monthlyPrice: 10,
        capsulesPerDay: 1,
        ingredients: [
          { name: 'Zinc', dose: 25, unit: 'mg' },
          { name: 'Copper', dose: 1, unit: 'mg' },
        ],
      },
    ],
  });
  assert.ok(!withCopper.interactions.some((entry) => /copper/.test(entry.text)));
});

test('interaction: iron with calcium raises INFO about timing separation', () => {
  const result = auditStack({
    jurisdiction: 'eu',
    products: [
      {
        name: 'P',
        monthlyPrice: 10,
        capsulesPerDay: 1,
        ingredients: [
          { name: 'Iron', dose: 10, unit: 'mg' },
          { name: 'Calcium', dose: 200, unit: 'mg' },
        ],
      },
    ],
  });
  assert.ok(result.interactions.some((entry) => entry.status === 'INFO' && /2\+ hours/.test(entry.text)));
});

test('interaction: cumulative EGCG 900 mg is WARN under Regulation (EU) 2022/2340', () => {
  const result = auditStack({
    jurisdiction: 'eu',
    products: [
      { name: 'A', monthlyPrice: 10, capsulesPerDay: 1, ingredients: [{ name: 'Green Tea Extract (EGCG)', dose: 500, unit: 'mg' }] },
      { name: 'B', monthlyPrice: 10, capsulesPerDay: 1, ingredients: [{ name: 'EGCG', dose: 400, unit: 'mg' }] },
    ],
  });
  assert.ok(result.interactions.some((entry) => entry.status === 'WARN' && /2022\/2340/.test(entry.text)));
});

test('interaction: piperine raises CYP450 INFO; St John' + "'" + 's Wort raises WARN', () => {
  const piperine = single('Piperine', 5, 'mg');
  assert.ok(piperine.interactions.some((entry) => entry.status === 'INFO' && /CYP450/.test(entry.text)));
  const wort = single("St. John's Wort", 300, 'mg');
  assert.ok(wort.interactions.some((entry) => entry.status === 'WARN' && /prescription/.test(entry.text)));
});

test('interaction: astaxanthin above 8 mg cumulative is WARN under Regulation (EU) 2023/1581', () => {
  const result = single('Astaxanthin', 12, 'mg');
  assert.ok(result.interactions.some((entry) => entry.status === 'WARN' && /2023\/1581/.test(entry.text)));
});

test('interaction: any vitamin K raises the coumarin / VKA INFO', () => {
  const result = single('Vitamin K2 (MK-7)', 50, 'µg');
  assert.ok(result.interactions.some((entry) => entry.status === 'INFO' && /VKA/.test(entry.text)));
});

test('capsule burden and cost ledger are exact sums', () => {
  const result = auditStack({
    jurisdiction: 'eu',
    products: [
      { name: 'A', monthlyPrice: 19.5, capsulesPerDay: 2, ingredients: [{ name: 'Vitamin C', dose: 100, unit: 'mg' }] },
      { name: 'B', monthlyPrice: 10.25, capsulesPerDay: 3, ingredients: [{ name: 'Zinc', dose: 5, unit: 'mg' }] },
    ],
  });
  assert.equal(result.ledger.capsulesPerDay, 5);
  assert.equal(result.ledger.monthlyCost, 29.75);
  assert.equal(result.ledger.cost90, 89.25);
  assert.equal(result.ledger.annualCost, 357);
});

test('EU level: vitamin D3 5000 IU = 125 µg exceeds the 100 µg UL and is CRITICAL', () => {
  const result = single('Vitamin D3', 5000, 'IU');
  const d = row(result, 'vitamin-d');
  assert.equal(d.total, 125);
  assert.equal(d.status, 'CRITICAL');
  assert.equal(Math.round(d.pctUl), 125);
});

test('magnesium at 250 mg equals the EFSA UL and stays PASS (strictly above triggers CRITICAL)', () => {
  assert.equal(row(single('Magnesium', 250, 'mg'), 'magnesium').status, 'PASS');
  assert.equal(row(single('Magnesium', 251, 'mg'), 'magnesium').status, 'CRITICAL');
});

test('markdown report contains the table header, jurisdiction and tool URL', () => {
  const result = auditStack(DEMO_STACKS.overlapping);
  const markdown = toAuditMarkdown(result);
  assert.match(markdown, /# Acta Probata — Multi-Bottle Stack Audit/);
  assert.match(markdown, /\| Nutrient \| Total \| % EU NRV \| vs EFSA UL \| vs jurisdiction \| Status \|/);
  assert.match(markdown, /https:\/\/actaprobata\.org\/audit\//);
  assert.match(markdown, /Zinc/);
});

// ---------------------------------------------------------------------------
// Vitamin A (preformed retinol) versus beta-carotene (provitamin A)
// ---------------------------------------------------------------------------

test('vitamin A: 1 IU = 0.3 µg RE stays exact for retinol and the ceilings are retinol ceilings', () => {
  assert.equal(toCanonical(nutrient('vitamin-a'), 10000, 'IU'), 3000);
  assert.equal(nutrient('vitamin-a').efsaUl, 3000);
  assert.deepEqual(nutrient('vitamin-a').limits, { fr: 1000, de: 200, lu: 1200, ch: 0 });

  const retinol = single('Retinyl palmitate', 12000, 'IU');
  assert.equal(row(retinol, 'vitamin-a').total, 3600);
  assert.equal(row(retinol, 'vitamin-a').status, 'CRITICAL');
  assert.equal(retinol.assumptions.length, 0, 'an explicit retinol ester carries no generic assumption');
});

test('beta-carotene: a lookup on a generic name keeps vitamin A as retinol and beta-carotene as its own nutrient', () => {
  assert.equal(findNutrient('Vitamin A')?.id, 'vitamin-a');
  assert.equal(findNutrient('Vitamin A palmitate')?.id, 'vitamin-a');
  assert.equal(findNutrient('Beta-carotene')?.id, 'beta-carotene');
  assert.equal(findNutrient('Provitamin A')?.id, 'beta-carotene');
});

test('beta-carotene: never counted against the EFSA 3 000 µg RE retinol UL nor the Swiss retinol bar', () => {
  const eu = single('Beta-carotene', 10, 'mg', 'eu');
  assert.equal(row(eu, 'beta-carotene').total, 10);
  assert.equal(row(eu, 'beta-carotene').status, 'PASS', 'no EFSA UL for beta-carotene');
  assert.equal(row(eu, 'vitamin-a').total, 0);
  assert.equal(row(eu, 'vitamin-a').status, 'PASS');

  const ch = single('Beta-carotene', 9, 'mg', 'ch');
  assert.equal(row(ch, 'beta-carotene').status, 'WARN', 'VNem 8.16 mg ceiling is binding');
  assert.equal(row(ch, 'vitamin-a').total, 0);
  assert.notEqual(row(ch, 'vitamin-a').status, 'CRITICAL');

  const retinolCh = single('Retinol', 0.5, 'mg', 'ch');
  assert.equal(row(retinolCh, 'vitamin-a').status, 'WARN', 'the Swiss binding ceiling (0 ug) still applies to retinol');
});

test('beta-carotene: France 7 mg/day is an informative reference with the smokers advisory', () => {
  const fr = single('Beta-carotene', 9, 'mg', 'fr');
  const rowFr = row(fr, 'beta-carotene');
  assert.equal(rowFr.status, 'INFO', 'non-binding DGCCRF reference yields INFO, not WARN');
  assert.equal(rowFr.jurisdictionLimit, 7);
  assert.ok(rowFr.notes.includes('smokers'));
  assert.ok(fr.interactions.some((entry) => entry.status === 'INFO' && entry.text.includes('smokers')));
  assert.ok(fr.interactions.some((entry) => entry.text.includes('7 mg/day')));
});

test('beta-carotene: IU is refused with an explicit UNCONVERTIBLE_UNIT and is not silently converted', () => {
  const result = single('Beta-carotene', 10000, 'IU');
  assert.equal(result.status, 'INVALID');
  const error = result.validationErrors.find((entry) => entry.code === 'UNCONVERTIBLE_UNIT');
  assert.ok(error, 'the IU entry must be rejected');
  assert.ok(error.message.includes('RE and RAE'));
  assert.equal(row(result, 'beta-carotene').total, 0, 'the rejected entry must not enter totals');
  assert.equal(toCanonical(nutrient('beta-carotene'), 10000, 'IU'), null);
  assert.equal(toCanonical(nutrient('beta-carotene'), 0.5, 'mg'), 0.5);
  assert.equal(toCanonical(nutrient('beta-carotene'), 500, 'mcg'), 0.5);
});

test('generic "Vitamin A" in IU: conservative retinol reading plus an explicit INFO assumption', () => {
  const generic = single('Vitamin A', 11000, 'IU');
  assert.equal(row(generic, 'vitamin-a').total, 3300);
  assert.equal(row(generic, 'vitamin-a').status, 'CRITICAL');
  assert.equal(generic.assumptions.length, 1);
  assert.equal(generic.assumptions[0].code, 'GENERIC_VITAMIN_A_IU');
  assert.equal(
    generic.assumptions[0].message,
    "Generic 'Vitamin A' in IU assumed as preformed retinol (1 IU = 0.3 µg RE). Provitamin A carotenoids (beta-carotene) are excluded from the EFSA 3,000 µg RE retinol UL — enter beta-carotene separately in mg or µg.",
  );
  assert.ok(toAuditMarkdown(generic).includes('GENERIC_VITAMIN_A_IU'));

  const explicit = single('Retinol', 11000, 'IU');
  assert.equal(explicit.assumptions.length, 0);
});
