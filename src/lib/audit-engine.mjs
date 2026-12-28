/**
 * Multi-bottle stack audit engine — pure module, no DOM.
 * Twelve micronutrients with EU NRV, EFSA UL / Safe Level (v11, August 2025), France DGCCRF/DGAL,
 * Germany BfR 006/2024, Luxembourg (August 2026, binding) and Switzerland (VNem, binding).
 * Statuses: PASS, INFO, WARN, CRITICAL.
 */

export const STATUS_ORDER = { PASS: 0, INFO: 1, WARN: 2, CRITICAL: 3 };

export const JURISDICTIONS = [
  {
    code: 'eu',
    label: 'EU / EFSA',
    binding: true,
    usesEfsa: true,
    legal_status: 'Toxicological UL / Safe Level (all sources, non-statutory)',
    source: 'EFSA UL Summary v11 (August 2025)',
    source_url: 'https://www.efsa.europa.eu/en/topics/topic/tolerable-upper-intake-levels',
    date: 'August 2025',
    population: 'Adults',
  },
  {
    code: 'fr',
    label: 'France (DGCCRF sanitary recommendations · three texts)',
    binding: false,
    legal_status:
      "Three layers: legacy Arrêté du 9 mai 2006 (partially annulled by the Conseil d'État, decision n° 295235 of 27 April 2011, for vitamins K, B1, B2, B5, B8 and B12) · DGCCRF sanitary recommendations (CA_Internet_RS_Nutriments.pdf), the operational benchmark · ANSES consultative opinion, consultative, draft order on hold in 2025",
    source: 'DGCCRF sanitary recommendations (CA_Internet_RS_Nutriments.pdf); Arrêté du 9 mai 2006 (legacy, partially annulled)',
    source_url: 'https://legifrance.gouv.fr/loda/id/JORFTEXT000000637294/',
    date: 'Arrêté 9 May 2006 · recommendations in force · ANSES opinion 31 July 2024',
    population: 'Adults',
  },
  {
    code: 'de',
    label: 'Germany (BfR 006/2024 · recommendation)',
    binding: false,
    legal_status: 'Non-binding scientific recommendation',
    source: 'BfR Opinion 006/2024 (updated maximum level proposals for vitamins and minerals)',
    source_url: 'https://doi.org/10.17590/20240222-140829-0',
    date: '2024',
    population: 'Adults',
  },
  {
    code: 'lu',
    label: 'Luxembourg (Aug 2026 · binding)',
    binding: true,
    legal_status: 'Binding statutory maximum',
    source: 'Luxembourg regulation on food supplements, nutrient maximum levels',
    source_url: 'https://legilux.public.lu/',
    date: 'August 2026',
    population: 'Adults',
  },
  {
    code: 'ch',
    label: 'Switzerland (VNem · binding)',
    binding: true,
    legal_status: 'Binding statutory maximum',
    source: 'FSVO/OSAV VNem (SR 817.022.14)',
    source_url: 'https://www.fedlex.admin.ch/eli/cc/2017/155/de',
    date: 'In force, as amended',
    population: 'Adults',
  },
];

/**
 * France: consultative scientific opinion on the draft revision of the nutrient order.
 * The ANSES consultative opinion on the draft nutrient order is not a ceiling in force.
 */
export const ANSES_NOTE = {
  reference: 'ANSES consultative opinion on the draft nutrient order (non-binding)',
  url: 'https://www.anses.fr/',
  population: 'Adults',
  method: 'Upper level recalculated as LSS - P95 (INCA3) on the French dietary distribution',
  values: [
    { nutrient: 'Zinc', value: '<= 9.7 mg/day' },
    { nutrient: 'Magnesium', value: '<= 250 mg/day' },
    { nutrient: 'Selenium', value: '<= 67 µg/day' },
    { nutrient: 'Vitamin B6', value: 'revised downward' },
  ],
  caveat:
    "The ANSES opinion is a consultative scientific opinion on a draft order revising the Arrêté du 9 mai 2006; it is not a maximum level already in force.",
};

export const REFERENCE_LINKS = {
  efsa: 'https://www.efsa.europa.eu/en/topics/topic/tolerable-upper-intake-levels',
  euNrv: 'https://eur-lex.europa.eu/eli/reg/2011/1169/oj',
  xixChecker: 'https://xix.maison/en/tools/eu-vitamin-mineral-limit-checker',
};

/**
 * Nutrient table. `limits` holds the national ceilings; `null` means no ceiling established.
 * Units are canonical per nutrient: mg for C, B5, B6, zinc, magnesium, iron; µg (or µg RE) otherwise.
 */
export const REFERENCE_CHECKED_AT = '2026-12-27';

const PROVENANCE = {
  'vitamin-c': 'EFSA UL summary v11 (Aug 2025); DGCCRF CA_Internet_RS_Nutriments.pdf; BfR 006/2024; LU Règlement grand-ducal (Aug 2026); VNem SR 817.022.14',
  'vitamin-d': 'EFSA UL summary v11 (Aug 2025); DGCCRF CA_Internet_RS_Nutriments.pdf; BfR 006/2024; LU Règlement grand-ducal (Aug 2026); VNem SR 817.022.14',
  'vitamin-k': 'DGCCRF Groupe A (quantum satis); CE n° 295235 (27 Apr 2011); BfR 006/2024; LU (Aug 2026); VNem SR 817.022.14',
  'vitamin-b5': 'EFSA UL summary v11 (Aug 2025, no UL); DGCCRF Groupe A; BfR 006/2024; LU (Aug 2026); VNem SR 817.022.14',
  'vitamin-b6': 'DGCCRF CA_Internet_RS_Nutriments.pdf (legacy 12.5 mg); EFSA UL 2023 (12 mg); BfR 006/2024; LU (Aug 2026); VNem SR 817.022.14',
  folate: 'EFSA UL summary v11 (Aug 2025); DGCCRF CA_Internet_RS_Nutriments.pdf; BfR 006/2024; LU (Aug 2026); VNem SR 817.022.14',
  'vitamin-b12': 'DGCCRF Groupe A; BfR 006/2024; LU (Aug 2026); VNem SR 817.022.14 (no EFSA UL)',
  'vitamin-a': 'EFSA UL summary v11 (Aug 2025); DGCCRF CA_Internet_RS_Nutriments.pdf; BfR 006/2024; LU (Aug 2026); VNem SR 817.022.14',
  'beta-carotene': 'DGCCRF CA_Internet_RS_Nutriments.pdf (non-binding advisory, smoker precaution); VNem SR 817.022.14 (1 µg RE = 6 µg, Dir. 2008/100/EC); EFSA 2012; ANSES 2023',
  zinc: 'EFSA UL summary v11 (Aug 2025); DGCCRF CA_Internet_RS_Nutriments.pdf; BfR 006/2024; LU (Aug 2026); VNem SR 817.022.14',
  magnesium: 'EFSA UL summary v11 (Aug 2025, supplemental salts only); DGCCRF CA_Internet_RS_Nutriments.pdf; BfR 006/2024; LU (Aug 2026); VNem SR 817.022.14',
  selenium: 'EFSA UL summary v11 (Aug 2025); DGCCRF CA_Internet_RS_Nutriments.pdf; BfR 006/2024; LU (Aug 2026); VNem SR 817.022.14',
  iron: 'EFSA safe level 40 mg (2024); DGCCRF CA_Internet_RS_Nutriments.pdf; BfR 006/2024; LU (Aug 2026); VNem SR 817.022.14',
};

import { CORE_LIMITS } from '../data/core/core-tables.mjs';

export const NUTRIENTS = [
  {
    id: 'vitamin-c',
    name: 'Vitamin C',
    unit: 'mg',
    nrv: 80,
    efsaUl: null,
    limits: { fr: 1000, de: 250, lu: 1000, ch: 750 },
    notes: 'France: DGCCRF/DGAL recommendation. Germany: BfR 250 mg. No EFSA UL established.',
  },
  {
    id: 'vitamin-d',
    name: 'Vitamin D3',
    unit: 'µg',
    nrv: 5,
    efsaUl: 100,
    limits: { fr: 50, de: 20, lu: 50, ch: 70 },
    notes: 'EFSA UL 100 µg (4000 IU). 1 µg = 40 IU.',
  },
  {
    id: 'vitamin-k',
    name: 'Vitamin K (K1/K2)',
    unit: 'µg',
    nrv: 75,
    efsaUl: null,
    limits: { fr: null, de: 25, lu: 112.5, ch: 225 },
    fr_label: 'Quantum satis (Group A)',
    notes:
      "France: vitamin K is Group A (low risk) in the DGCCRF sanitary recommendations, quantum satis, with the mandatory statement advising against use by people on anticoagulant therapy; the 25 µg ceiling of the Arrêté du 9 mai 2006 was annulled by the Conseil d'État (n° 295235, 27 April 2011). Germany: BfR 25 µg K2 / 80 µg K1. No EFSA UL established.",
  },
  {
    id: 'vitamin-b5',
    name: 'Vitamin B5',
    unit: 'mg',
    nrv: 6,
    efsaUl: null,
    limits: { fr: null, de: null, lu: null, ch: null },
    notes: 'France: Group A low risk. No EFSA UL established.',
  },
  {
    id: 'vitamin-b6',
    name: 'Vitamin B6',
    unit: 'mg',
    nrv: 1.4,
    efsaUl: 12,
    limits: { fr: 12.5, de: 0.9, lu: 4.2, ch: 15 },
    notes:
      'EFSA UL revised in 2023 to 12 mg. France: the DGCCRF recommendation prints 12.5 mg, computed as 50% of the former safety limit of 25 mg; the figure is superseded by the EFSA upper level of 12 mg. BfR 0.9 mg.',
  },
  {
    id: 'folate',
    name: 'Folate (B9, added forms)',
    unit: 'µg',
    nrv: 200,
    efsaUl: 1000,
    limits: { fr: 500, de: 200, lu: 400, ch: 750 },
    notes: 'EFSA UL 1000 µg for folic acid and 5-MTHF added forms. BfR 200 µg (400 µg in pregnancy).',
  },
  {
    id: 'vitamin-b12',
    name: 'Vitamin B12',
    unit: 'µg',
    nrv: 2.5,
    efsaUl: null,
    limits: { fr: null, de: 25, lu: null, ch: null },
    notes: 'France: Group A low risk. BfR 25 µg. No EFSA UL established.',
  },
  {
    id: 'vitamin-a',
    name: 'Vitamin A (preformed retinol)',
    unit: 'µg RE',
    nrv: 800,
    efsaUl: 3000,
    limits: { fr: 1000, de: 200, lu: 1200, ch: 0 },
    notes:
      'Preformed retinol only: 1 IU = 0.3 µg RE for all-trans retinol. EFSA UL 3000 µg RE, France DGCCRF 1000 µg RE, BfR 200 µg RE, Luxembourg 1200 µg RE, Switzerland bars retinol (0 µg). Provitamin A carotenoids (beta-carotene) are excluded from these ceilings and are tracked separately.',
  },
  {
    id: 'beta-carotene',
    name: 'Beta-carotene (provitamin A)',
    unit: 'mg',
    nrv: null,
    efsaUl: null,
    limits: { fr: 7, de: null, lu: null, ch: 8.16 },
    fr_label: '7 mg — non-binding advisory (smoker precaution)',
    fr_status: 'Non-binding advisory — smoker precaution',
    ch_label: '8.16 mg (1 360 µg RE, UE factor 1 µg RE = 6 µg)',
    ch_status: 'Binding statutory maximum (VNem, SR 817.022.14)',
    iuNote:
      'Beta-carotene in IU is ambiguous: the RE and RAE conversion factors vary by matrix (oil versus food). Enter beta-carotene in mg or µg.',
    advisory:
      'Beta-carotene at or above 7 mg/day (DGCCRF reference): non-binding advisory for smokers and former smokers (EFSA 2012 and ANSES advise against high-dose beta-carotene supplements in this group).',
    notes:
      'Provitamin A carotenoid: excluded from the EFSA 3 000 µg RE retinol UL and from the Swiss retinol prohibition. France: DGCCRF recommends at most 7 mg/day, a non-binding advisory with a smoker precaution; EFSA and ANSES advise against high-dose beta-carotene supplements in smokers and former smokers. Switzerland: VNem caps provitamin A carotenoids at 1 360 µg RE equivalent, i.e. 8.16 mg with the European conversion factor 1 µg RE = 6 µg beta-carotene (Directive 2008/100/EC), distinct from the US RAE factors. No EFSA UL for beta-carotene itself.',
  },
  {
    id: 'zinc',
    name: 'Zinc',
    unit: 'mg',
    nrv: 10,
    efsaUl: 25,
    limits: { fr: 15, de: 6.5, lu: 15, ch: 5.3 },
    notes: 'EFSA UL 25 mg. BfR 6.5 mg. Swiss VNem 5.3 mg.',
  },
  {
    id: 'magnesium',
    name: 'Magnesium (dissociable salts)',
    unit: 'mg',
    nrv: 375,
    efsaUl: 250,
    limits: { fr: 360, de: 250, lu: 562.5, ch: 375 },
    notes: 'EFSA UL 250 mg from supplemental salts only, excludes food. Switzerland: laxative notice above 250 mg.',
  },
  {
    id: 'selenium',
    name: 'Selenium',
    unit: 'µg',
    nrv: 55,
    efsaUl: 255,
    limits: { fr: 150, de: 40, lu: 82.5, ch: 165 },
    notes: 'EFSA UL revised in 2023 to 255 µg.',
  },
  {
    id: 'iron',
    name: 'Iron',
    unit: 'mg',
    nrv: 14,
    efsaUl: 40,
    limits: { fr: 14, de: 6, lu: 28, ch: 21 },
    notes: 'EFSA safe level 40 mg (2024).',
  },
];

const NUTRIENT_PATTERNS = [
  [/vitamin\s*d\s*3?|cholecalciferol|\bd3\b/i, 'vitamin-d'],
  [/vitamin\s*k|menaquinone|\bmk-?7\b|phylloquinone/i, 'vitamin-k'],
  [/vitamin\s*c|ascorbic\s+acid|\bascorbate\b/i, 'vitamin-c'],
  [/vitamin\s*b\s*-?\s*5|pantothenic/i, 'vitamin-b5'],
  [/vitamin\s*b\s*-?\s*6|pyridox/i, 'vitamin-b6'],
  [/folate|folic\s+acid|5-?mthf|methylfolate/i, 'folate'],
  [/vitamin\s*b\s*-?\s*12|cyanocobalamin|methylcobalamin|cobalamin/i, 'vitamin-b12'],
  [/beta[-\s]?carotene|provitamin\s*a/i, 'beta-carotene'],
  [/vitamin\s*a\b|retinol|retinyl/i, 'vitamin-a'],
  [/\bzinc\b/i, 'zinc'],
  [/magnesium/i, 'magnesium'],
  [/selenium|selenomethionine|selenite/i, 'selenium'],
  [/\biron\b|ferrous|ferric/i, 'iron'],
];

const OTHER_PATTERNS = {
  copper: [/\bcopper\b|cu\b/i],
  calcium: [/calcium/i],
  egcg: [/\begcg\b|green\s+tea/i],
  astaxanthin: [/astaxanthin/i],
  polyphenols: [/polyphenol|green\s+tea|\begcg\b|curcumin|turmeric/i],
  piperine: [/piperine|bioperine/i],
  berberine: [/berberine/i],
  stJohnsWort: [/st\.?\s*john'?s?\s*wort|hypericum/i],
  curcumin: [/curcumin|turmeric/i],
};

const UNIT_ALIASES = {
  mg: 'mg',
  g: 'g',
  mcg: 'µg',
  'µg': 'µg',
  μg: 'µg',
  ug: 'µg',
  iu: 'IU',
};

for (const nutrient of NUTRIENTS) {
  nutrient.provenance = PROVENANCE[nutrient.id] ?? '';
  nutrient.checked_at = REFERENCE_CHECKED_AT;
}

export function findNutrient(name) {
  const text = String(name ?? '');
  for (const [pattern, id] of NUTRIENT_PATTERNS) {
    if (pattern.test(text)) return NUTRIENTS.find((nutrient) => nutrient.id === id);
  }
  return null;
}

export const KNOWN_UNITS = ['mg', 'µg', 'g', 'IU'];

/** Normalise a printed unit. Returns { unit } or { error: 'MISSING_UNIT' | 'UNKNOWN_UNIT' }. */
export function normalizeUnit(unit) {
  const raw = String(unit ?? '').trim().toLowerCase().replace(/\s*re$/, '');
  if (!raw) return { error: 'MISSING_UNIT' };
  const normalized = UNIT_ALIASES[raw] ?? raw;
  if (!KNOWN_UNITS.includes(normalized)) return { error: 'UNKNOWN_UNIT' };
  return { unit: normalized };
}

function conversionFactor(nutrient, normalizedUnit) {
  const isMicro = nutrient.unit === 'µg' || nutrient.unit === 'µg RE';
  if (normalizedUnit === 'IU') {
    if (nutrient.id === 'vitamin-d') return 1 / 40;
    if (nutrient.id === 'vitamin-a') return 0.3;
    return null;
  }
  if (normalizedUnit === 'g') return 1000 * (isMicro ? 1000 : 1);
  if (normalizedUnit === 'mg') return isMicro ? 1000 : 1;
  if (normalizedUnit === 'µg') return isMicro ? 1 : 1 / 1000;
  return null;
}

/**
 * Convert an amount to the canonical unit of the nutrient. Returns null when the unit is missing,
 * unknown or not convertible for this nutrient. An explicit dose of 0 with a valid convertible unit
 * returns 0: an absent or invalid dose is rejected upstream, never folded into 0.
 */
export function toCanonical(nutrient, amount, unit) {
  const { unit: normalizedUnit, error } = normalizeUnit(unit);
  if (error) return null;
  const factor = conversionFactor(nutrient, normalizedUnit);
  if (factor === null) return null;
  const value = Number(amount);
  if (!Number.isFinite(value) || value < 0) return null;
  return value * factor;
}

function formatAmount(value, unit) {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  const rounded = Math.round(value * 100) / 100;
  return `${rounded} ${unit}`;
}

function jurisdictionLimit(nutrient, code) {
  if (code === 'eu') return nutrient.efsaUl;
  return nutrient.limits[code] ?? null;
}

function classifyRow(nutrient, total, jurisdiction) {
  const efsaLimit = nutrient.efsaUl;
  const efsaExceeded = efsaLimit !== null && total > efsaLimit;
  const limit = jurisdictionLimit(nutrient, jurisdiction.code);
  const exceedsLimit = limit !== null && total > limit;

  let status = 'PASS';
  if (efsaExceeded) status = 'CRITICAL';

  if (exceedsLimit && jurisdiction.code !== 'eu') {
    if (jurisdiction.binding && status !== 'CRITICAL') status = 'WARN';
    if (!jurisdiction.binding && status === 'PASS') status = 'INFO';
  }

  const pctNrv = nutrient.nrv ? (total / nutrient.nrv) * 100 : null;
  const pctUl = efsaLimit ? (total / efsaLimit) * 100 : null;
  const pctLimit = limit && limit > 0 ? (total / limit) * 100 : null;

  return {
    efsaUl: efsaLimit,
    efsaText: efsaLimit === null ? 'No EFSA UL established' : formatAmount(efsaLimit, nutrient.unit),
    pctNrv,
    pctUl,
    jurisdictionLimit: limit,
    jurisdictionPct: pctLimit,
    status,
  };
}

/**
 * Audit a stack: { products: [{ name, monthlyPrice, capsulesPerDay, ingredients: [{ name, dose, unit }] }], jurisdiction }
 */
function invalidResult(validationErrors, jurisdiction) {
  return {
    status: 'INVALID',
    validationErrors,
    assumptions: [],
    jurisdiction: jurisdiction ?? JURISDICTIONS[0],
    rows: [],
    duplicates: [],
    interactions: [],
    ledger: { capsulesPerDay: 0, monthlyCost: 0, cost90: 0, annualCost: 0 },
    summary: { PASS: 0, INFO: 0, WARN: 0, CRITICAL: 0 },
  };
}

export function auditStack(stack) {
  const jurisdictionCode = stack?.jurisdiction ?? 'eu';
  const jurisdiction = JURISDICTIONS.find((entry) => entry.code === jurisdictionCode) ?? JURISDICTIONS[0];
  const validationErrors = [];
  const assumptions = [];

  if (stack === null || typeof stack !== 'object' || Array.isArray(stack)) {
    return invalidResult(
      [{ code: 'INVALID_PAYLOAD', message: 'The stack must be an object with a products array.' }],
      jurisdiction,
    );
  }
  if (!Array.isArray(stack.products)) {
    return invalidResult(
      [{ code: 'INVALID_PAYLOAD', message: '"products" must be an array of products; nothing can be summed.' }],
      jurisdiction,
    );
  }

  const products = [];
  stack.products.forEach((rawProduct, productIndex) => {
    const product = rawProduct && typeof rawProduct === 'object' && !Array.isArray(rawProduct) ? rawProduct : {};
    const name = String(product.name ?? `Product ${productIndex + 1}`);
    if (!Array.isArray(product.ingredients)) {
      validationErrors.push({
        code: 'INVALID_PAYLOAD',
        message: `Product "${name}" has no ingredients array; it is ignored.`,
        product: name,
      });
      return;
    }
    const ingredients = [];
    product.ingredients.forEach((rawIngredient, ingredientIndex) => {
      const ingredient = rawIngredient && typeof rawIngredient === 'object' ? rawIngredient : {};
      const ingredientName = String(ingredient.name ?? `Ingredient ${ingredientIndex + 1}`);
      const label = { product: name, ingredient: ingredientName };
      const rawDose = ingredient.dose;
      const dose = rawDose === null || rawDose === undefined || rawDose === '' ? Number.NaN : Number(rawDose);
      const unitCheck = normalizeUnit(ingredient.unit);
      let rejected = false;
      if (!Number.isFinite(dose)) {
        validationErrors.push({ code: 'INVALID_DOSE', message: `"${ingredientName}": dose is missing or not a finite number; excluded from totals.`, ...label });
        rejected = true;
      } else if (dose < 0) {
        validationErrors.push({ code: 'NEGATIVE_DOSE', message: `"${ingredientName}": negative dose (${dose}) rejected; excluded from totals.`, ...label });
        rejected = true;
      }
      if (unitCheck.error === 'MISSING_UNIT') {
        validationErrors.push({ code: 'MISSING_UNIT', message: `"${ingredientName}": no unit printed; the dose is never read as mg by default; excluded from totals.`, ...label });
        rejected = true;
      } else if (unitCheck.error === 'UNKNOWN_UNIT') {
        validationErrors.push({ code: 'UNKNOWN_UNIT', message: `"${ingredientName}": unit "${String(ingredient.unit ?? '')}" is not one of mg, µg, g or IU; excluded from totals.`, ...label });
        rejected = true;
      }
      if (rejected) return;
      const nutrient = findNutrient(ingredientName);
      if (nutrient && ingredient.dose !== undefined && toCanonical(nutrient, dose, unitCheck.unit) === null) {
        validationErrors.push({
          code: 'UNCONVERTIBLE_UNIT',
          message:
            nutrient.iuNote && unitCheck.unit === 'IU'
              ? `"${ingredientName}": ${nutrient.iuNote}`
              : `"${ingredientName}": ${unitCheck.unit} cannot be converted for ${nutrient.name}; excluded from totals.`,
          ...label,
        });
        return;
      }
      if (nutrient && nutrient.id === 'vitamin-a' && unitCheck.unit === 'IU' && !/retinol|retinyl/i.test(ingredientName)) {
        assumptions.push({
          code: 'GENERIC_VITAMIN_A_IU',
          message:
            "Generic 'Vitamin A' in IU assumed as preformed retinol (1 IU = 0.3 µg RE). Provitamin A carotenoids (beta-carotene) are excluded from the EFSA 3,000 µg RE retinol UL — enter beta-carotene separately in mg or µg.",
        });
      }
      ingredients.push({ name: ingredientName, dose, unit: unitCheck.unit, valid: true });
    });
    products.push({
      name,
      monthlyPrice: Number(product.monthlyPrice) || 0,
      capsulesPerDay: Number(product.capsulesPerDay) || 0,
      ingredients,
    });
  });

  const totals = new Map();
  const presence = {};
  const otherTotals = { copper: 0, calcium: 0, egcg: 0, astaxanthin: 0, piperine: 0, berberine: 0, stJohnsWort: 0 };
  let polyphenolsOrGreenTea = false;

  for (const product of products) {
    for (const ingredient of product.ingredients) {
      const nutrient = findNutrient(ingredient.name);
      if (nutrient) {
        const converted = toCanonical(nutrient, ingredient.dose, ingredient.unit);
        if (converted === null) continue;
        const entry = totals.get(nutrient.id) ?? { total: 0, products: [] };
        entry.total += converted;
        entry.products.push(product.name);
        totals.set(nutrient.id, entry);
      }
      const text = ingredient.name;
      if (OTHER_PATTERNS.copper[0].test(text)) otherTotals.copper += 1;
      if (OTHER_PATTERNS.calcium[0].test(text)) otherTotals.calcium += 1;
      if (OTHER_PATTERNS.egcg[0].test(text)) {
        const mg = convertSimpleMg(ingredient.dose, ingredient.unit);
        if (mg !== null) otherTotals.egcg += mg;
      }
      if (OTHER_PATTERNS.astaxanthin[0].test(text)) {
        const mg = convertSimpleMg(ingredient.dose, ingredient.unit);
        if (mg !== null) otherTotals.astaxanthin += mg;
      }
      if (OTHER_PATTERNS.piperine[0].test(text)) otherTotals.piperine += 1;
      if (OTHER_PATTERNS.berberine[0].test(text)) otherTotals.berberine += 1;
      if (OTHER_PATTERNS.stJohnsWort[0].test(text)) otherTotals.stJohnsWort += 1;
      if (OTHER_PATTERNS.polyphenols[0].test(text)) polyphenolsOrGreenTea = true;
    }
  }

  const rows = NUTRIENTS.map((nutrient) => {
    const entry = totals.get(nutrient.id) ?? { total: 0, products: [] };
    const row = classifyRow(nutrient, entry.total, jurisdiction);
    return {
      id: nutrient.id,
      name: nutrient.name,
      unit: nutrient.unit,
      total: entry.total,
      products: [...new Set(entry.products)],
      nrv: nutrient.nrv,
      ...row,
      notes: nutrient.notes,
    };
  });

  // Silent duplicates: nutrient present in 2 or more products.
  const duplicates = rows
    .filter((row) => row.products.length >= 2)
    .map((row) => ({
      id: row.id,
      name: row.name,
      total: row.total,
      unit: row.unit,
      products: row.products,
    }));

  const byId = Object.fromEntries(rows.map((row) => [row.id, row]));
  const interactions = [];

  const zinc = byId.zinc?.total ?? 0;
  if (zinc >= 25 && otherTotals.copper === 0) {
    interactions.push({
      status: 'WARN',
      text: `Zinc total ${formatAmount(zinc, 'mg')} per day with no copper source in the stack: chronic high zinc intake may impair copper absorption via metallothionein induction.`,
    });
  }
  const iron = byId.iron?.total ?? 0;
  if (iron > 0 && (otherTotals.calcium > 0 || polyphenolsOrGreenTea)) {
    interactions.push({
      status: 'INFO',
      text: 'Iron with calcium or polyphenols / green tea in the same stack: luminal chelation and competitive absorption — separate timing by 2+ hours.',
    });
  }
  if ((byId['vitamin-k']?.total ?? 0) > 0) {
    interactions.push({
      status: 'INFO',
      text: 'Vitamin K: documented interaction with coumarin / VKA anticoagulants.',
    });
  }
  if (otherTotals.stJohnsWort > 0) {
    interactions.push({
      status: 'WARN',
      text: "St. John's Wort: CYP450 and P-gp induction — check concomitant prescription medications.",
    });
  } else if (otherTotals.piperine > 0 || otherTotals.berberine > 0) {
    interactions.push({
      status: 'INFO',
      text: 'Piperine / berberine: CYP450 and P-gp modulation — check concomitant prescription medications.',
    });
  }
  if (otherTotals.egcg >= 800) {
    interactions.push({
      status: 'WARN',
      text: `Cumulative EGCG ${formatAmount(otherTotals.egcg, 'mg')} per day at or above 800 mg/day: Regulation (EU) 2022/2340 (Annex III Part B).`,
    });
  }
  if (otherTotals.astaxanthin > 8) {
    interactions.push({
      status: 'WARN',
      text: `Cumulative astaxanthin ${formatAmount(otherTotals.astaxanthin, 'mg')} per day above 8 mg/day: Regulation (EU) 2023/1581.`,
    });
  }
  const betaCarotene = byId['beta-carotene']?.total ?? 0;
  if (betaCarotene >= 7) {
    interactions.push({
      status: 'INFO',
      text: `Beta-carotene ${formatAmount(betaCarotene, 'mg')} per day: France DGCCRF 7 mg/day is a non-binding advisory (smoker precaution), never a statutory ceiling — EFSA (2012) and ANSES advise against high-dose beta-carotene supplements in smokers and former smokers. Provitamin A is excluded from the EFSA retinol UL of 3 000 µg RE.`,
    });
  }

  const ledger = {
    capsulesPerDay: products.reduce((sum, product) => sum + product.capsulesPerDay, 0),
    monthlyCost: products.reduce((sum, product) => sum + product.monthlyPrice, 0),
    cost90: 0,
    annualCost: 0,
  };
  ledger.cost90 = ledger.monthlyCost * 3;
  ledger.annualCost = ledger.monthlyCost * 12;

  const summary = { PASS: 0, INFO: 0, WARN: 0, CRITICAL: 0 };
  for (const row of rows) summary[row.status] += 1;
  for (const interaction of interactions) {
    if (interaction.status === 'WARN') summary.WARN += 1;
    else if (interaction.status === 'INFO') summary.INFO += 1;
  }

  return {
    status: validationErrors.length ? 'INVALID' : 'OK',
    validationErrors,
    assumptions,
    jurisdiction,
    rows,
    duplicates,
    interactions,
    ledger,
    summary,
  };
}

function convertSimpleMg(dose, unit) {
  const value = Number(dose);
  if (!Number.isFinite(value) || value <= 0) return null;
  const normalized = UNIT_ALIASES[String(unit ?? '').trim().toLowerCase()] ?? String(unit ?? '').toLowerCase();
  if (normalized === 'mg') return value;
  if (normalized === 'µg') return value / 1000;
  if (normalized === 'g') return value * 1000;
  return null;
}

/** Markdown report for clipboard export. */
export function toAuditMarkdown(result) {
  const lines = [];
  lines.push('# Acta Probata — Multi-Bottle Stack Audit');
  lines.push('');
  lines.push(`- Jurisdiction selected: ${result.jurisdiction.label}`);
  lines.push(`- Capsules or servings per day: ${result.ledger.capsulesPerDay}`);
  lines.push(`- Monthly cost: ${result.ledger.monthlyCost.toFixed(2)} EUR · 90 days: ${result.ledger.cost90.toFixed(2)} EUR · year: ${result.ledger.annualCost.toFixed(2)} EUR`);
  lines.push(`- Row findings: ${result.summary.PASS} PASS · ${result.summary.INFO} INFO · ${result.summary.WARN} WARN · ${result.summary.CRITICAL} CRITICAL`);
  for (const assumption of result.assumptions ?? []) lines.push(`- Assumption (${assumption.code}): ${assumption.message}`);
  if (result.validationErrors?.length) {
    lines.push(`- Status: INVALID input — ${result.validationErrors.length} rejected entr${result.validationErrors.length === 1 ? 'y' : 'ies'} (not summed):`);
    for (const error of result.validationErrors) lines.push(`  - ${error.code}: ${error.message}`);
  }
  lines.push('');
  lines.push('| Nutrient | Total | % EU NRV | vs EFSA UL | vs jurisdiction | Status |');
  lines.push('| --- | --- | --- | --- | --- | --- |');
  for (const row of result.rows) {
    lines.push(
      `| ${row.name} | ${formatAmount(row.total, row.unit)} | ${row.pctNrv === null ? '—' : `${row.pctNrv.toFixed(0)}%`} | ${row.efsaText}${row.pctUl === null ? '' : ` (${row.pctUl.toFixed(0)}%)`} | ${row.jurisdictionLimit === null ? '—' : formatAmount(row.jurisdictionLimit, row.unit)} | ${row.status} |`,
    );
  }
  lines.push('');
  lines.push('## Duplicates');
  lines.push('');
  if (result.duplicates.length === 0) lines.push('- None.');
  for (const duplicate of result.duplicates) {
    lines.push(`- ${duplicate.name}: ${formatAmount(duplicate.total, duplicate.unit)} across ${duplicate.products.join(' + ')}`);
  }
  lines.push('');
  lines.push('## Interactions');
  lines.push('');
  if (result.interactions.length === 0) lines.push('- None detected.');
  for (const interaction of result.interactions) lines.push(`- **${interaction.status}** — ${interaction.text}`);
  lines.push('');
  lines.push('Tool: https://actaprobata.org/audit/ · EFSA UL summary report v11 (August 2025) · EU NRV Regulation (EU) No 1169/2011');
  return lines.join('\n');
}

/** Three synthetic demonstration stacks (generic names only, no commercial brand). */
export const DEMO_STACKS = {
  balanced: {
    jurisdiction: 'eu',
    products: [
      {
        name: 'Daily four-capsule protocol',
        monthlyPrice: 32,
        capsulesPerDay: 4,
        ingredients: [
          { name: 'Magnesium (as bisglycinate)', dose: 100, unit: 'mg' },
          { name: 'Vitamin D3', dose: 1000, unit: 'IU' },
          { name: 'Vitamin K2 (MK-7)', dose: 20, unit: 'µg' },
          { name: 'Zinc (as bisglycinate)', dose: 5, unit: 'mg' },
          { name: 'Vitamin B12 (methylcobalamin)', dose: 10, unit: 'µg' },
          { name: 'Selenium (selenomethionine)', dose: 50, unit: 'µg' },
          { name: 'Vitamin C', dose: 100, unit: 'mg' },
        ],
      },
    ],
  },
  overlapping: {
    jurisdiction: 'eu',
    products: [
      {
        name: 'Daily Multivitamin',
        monthlyPrice: 18,
        capsulesPerDay: 2,
        ingredients: [
          { name: 'Vitamin A (retinol)', dose: 800, unit: 'µg RE' },
          { name: 'Vitamin C', dose: 80, unit: 'mg' },
          { name: 'Vitamin D3', dose: 800, unit: 'IU' },
          { name: 'Vitamin B6', dose: 5, unit: 'mg' },
          { name: 'Zinc', dose: 15, unit: 'mg' },
          { name: 'Magnesium', dose: 50, unit: 'mg' },
        ],
      },
      {
        name: 'Magnesium Complex',
        monthlyPrice: 15,
        capsulesPerDay: 4,
        ingredients: [{ name: 'Magnesium (as bisglycinate)', dose: 200, unit: 'mg' }],
      },
      {
        name: 'B-Complex',
        monthlyPrice: 12,
        capsulesPerDay: 1,
        ingredients: [
          { name: 'Vitamin B6', dose: 10, unit: 'mg' },
          { name: 'Vitamin B12', dose: 50, unit: 'µg' },
          { name: 'Folate (5-MTHF)', dose: 400, unit: 'µg' },
          { name: 'Vitamin B5', dose: 5, unit: 'mg' },
        ],
      },
      {
        name: 'Immunity Zinc and D3',
        monthlyPrice: 14,
        capsulesPerDay: 2,
        ingredients: [
          { name: 'Zinc', dose: 15, unit: 'mg' },
          { name: 'Vitamin D3', dose: 2000, unit: 'IU' },
        ],
      },
      {
        name: 'Curcumin Booster with Piperine',
        monthlyPrice: 22,
        capsulesPerDay: 2,
        ingredients: [
          { name: 'Curcumin', dose: 500, unit: 'mg' },
          { name: 'Piperine', dose: 5, unit: 'mg' },
        ],
      },
    ],
  },
  crossBorder: {
    jurisdiction: 'eu',
    products: [
      {
        name: 'High-Dose D3, K2 and Selenium',
        monthlyPrice: 20,
        capsulesPerDay: 1,
        ingredients: [
          { name: 'Vitamin D3', dose: 5000, unit: 'IU' },
          { name: 'Vitamin K2 (MK-7)', dose: 100, unit: 'µg' },
          { name: 'Selenium', dose: 300, unit: 'µg' },
        ],
      },
      {
        name: 'Iron, Calcium and Retinol',
        monthlyPrice: 16,
        capsulesPerDay: 2,
        ingredients: [
          { name: 'Iron (as bisglycinate)', dose: 45, unit: 'mg' },
          { name: 'Calcium', dose: 200, unit: 'mg' },
          { name: 'Vitamin A (retinol)', dose: 1500, unit: 'µg RE' },
        ],
      },
    ],
  },
};


// Canonical core wiring (v2.0.0): the EFSA upper level of every nutrient is read from
// src/data/core/efsa_ul_and_national_limits_v2.json. A nutrient whose UL is not derived (iron,
// manganese) keeps null and carries the core status; absent national values stay null.
for (const nutrient of NUTRIENTS) {
  const core = CORE_LIMITS.find((row) => row.id === nutrient.id.replace(/-/g, '_'));
  if (!core) continue;
  nutrient.coreStatus = core.status;
  if (core.ul != null) {
    nutrient.efsaUl = core.ul;
  } else {
    // EFSA did not derive a UL: the safe level published in the same summary is used and labelled.
    const safe = /Safe level of intake of ([\d.]+)/.exec(core.note ?? '');
    nutrient.efsaUl = safe ? Number(safe[1]) : null;
    nutrient.efsaUlIsSafeLevel = Boolean(safe);
    nutrient.notes = `${nutrient.notes} EFSA did not derive an upper level (${core.status})${safe ? `; safe level of intake ${safe[1]} ${core.unit}` : ''}.`.trim();
  }
}
