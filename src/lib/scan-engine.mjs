/**
 * Deterministic label scanning engine — pure module, no DOM.
 * Five engines: proprietary blend bounds (AP-M01), mineral stoichiometry (AP-M03, AP-M08),
 * hard-capsule fill-volume physics (AP-M02), extraction ratios and form disclosures
 * (AP-M07, AP-M08, AP-M25), EU regulatory screening (AP-M33, AP-M36).
 * Statuses: PASS, INFO, WARN, MISSING.
 */

import { CORE_SALTS, CORE_NOVEL, CORE_MONACOLIN_AMENDMENT, CORE_RULES } from '../data/core/core-tables.mjs';

export const STATUS_ORDER = { PASS: 0, NOT_APPLICABLE: 1, INFO: 2, MISSING: 3, WARN: 4 };

export const NOVEL_FOOD_REF = 'https://eur-lex.europa.eu/eli/reg/2015/2283/oj';
export const NOVEL_FOOD_LIMITS_REF = 'https://xix.maison/en/dossiers/eu-novel-food-limits';

export const SPEC_LINKS = {
  'AP-M01': '/specs/ap-m01/',
  'AP-M02': '/specs/ap-m02/',
  'AP-M03': '/specs/ap-m03/',
  'AP-M07': '/specs/ap-m07/',
  'AP-M08': '/specs/ap-m08/',
};

/** Mineral salts, exact parity with AP-M08. */
export const MINERAL_SALTS = [
  {
    id: 'mg-bisglycinate',
    name: 'Magnesium bisglycinate (anhydrous)',
    formula: 'C4H8MgN2O4',
    mw: 172.42,
    element: 'Magnesium',
    percent: 14.10,
    hydration: 'anhydrous',
    passMax: 14.10,
    infoMax: 15.00,
    note: 'Theoretical maximum; commercial grades typically 10 to 14%.',
    infoNote: 'Borderline above 14.10% anhydrous ceiling — verify label rounding against minor buffering.',
    warnNote:
      'Mathematically inconsistent with pure unbuffered magnesium bisglycinate; consistent with buffering by a higher-density salt such as magnesium oxide (60.30%).',
    spec: 'AP-M03',
  },
  {
    id: 'mg-oxide',
    name: 'Magnesium oxide',
    formula: 'MgO',
    mw: 40.30,
    element: 'Magnesium',
    percent: 60.30,
    hydration: 'anhydrous',
    passMax: 60.30,
    infoMax: 60.30,
    note: 'Anhydrous.',
    warnNote: 'Exceeds the theoretical 60.30% elemental share of magnesium oxide.',
    spec: 'AP-M08',
  },
  {
    id: 'mg-citrate-3-2',
    name: 'Trimagnesium dicitrate (3:2, anhydrous)',
    formula: 'Mg3(C6H5O7)2',
    mw: 451.11,
    element: 'Magnesium',
    percent: 16.16,
    hydration: 'anhydrous',
    passMax: 16.16,
    infoMax: 17.00,
    note: 'Anhydrous; nonahydrate (613.25 g/mol): 11.89%; 1:1 hydrogen citrate: 11.34%.',
    infoNote: 'Above the 16.16% anhydrous ceiling, below the 17.0% tolerance — verify hydration state.',
    warnNote:
      'Exceeds the 16.16% anhydrous ceiling of trimagnesium dicitrate (11.89% nonahydrate; 11.34% for the 1:1 hydrogen citrate).',
    spec: 'AP-M08',
  },
  {
    id: 'mg-citrate-3-2-nonahydrate',
    name: 'Trimagnesium dicitrate (3:2, nonahydrate)',
    formula: 'Mg3(C6H5O7)2·9H2O',
    mw: 613.25,
    element: 'Magnesium',
    percent: 11.89,
    hydration: 'nonahydrate',
    passMax: 11.89,
    infoMax: 12.50,
    note: 'Nonahydrate.',
    infoNote: 'Above the 11.89% nonahydrate ceiling — verify hydration state and rounding.',
    warnNote: 'Exceeds the 11.89% ceiling of the nonahydrate (anhydrous ceiling 16.16%).',
    spec: 'AP-M08',
  },
  {
    id: 'mg-hydrogen-citrate',
    name: 'Magnesium hydrogen citrate (1:1, anhydrous)',
    formula: 'MgC6H6O7',
    mw: 214.41,
    element: 'Magnesium',
    percent: 11.34,
    hydration: 'anhydrous',
    passMax: 11.34,
    infoMax: 12.00,
    note: 'Anhydrous 1:1 hydrogen citrate.',
    infoNote: 'Above the 11.34% ceiling of the 1:1 hydrogen citrate — verify salt identity.',
    warnNote: 'Exceeds the 11.34% ceiling of magnesium hydrogen citrate (1:1).',
    spec: 'AP-M08',
  },
  {
    id: 'mg-malate-1-1',
    name: 'Monomagnesium malate (1:1, anhydrous)',
    formula: 'C4H4MgO5',
    mw: 156.38,
    element: 'Magnesium',
    percent: 15.54,
    hydration: 'anhydrous',
    passMax: 23.00,
    infoMax: 23.00,
    note: 'Anhydrous; trihydrate (210.42 g/mol): 11.55%.',
    infoNote:
      'Consistent with EFSA-evaluated di-magnesium malate (>=20% Mg, mean ~22.05%) rather than 1:1 monomagnesium malate (max 15.54%); confirm exact salt grade',
    warnNote:
      'Exceeds both 1:1 monomagnesium malate stoichiometry (max 15.54%) and di-magnesium malate stoichiometry (mean ~22.05%).',
    spec: 'AP-M03',
  },
  {
    id: 'mg-malate-1-1-trihydrate',
    name: 'Monomagnesium malate (1:1, trihydrate)',
    formula: 'C4H4MgO5·3H2O',
    mw: 210.42,
    element: 'Magnesium',
    percent: 11.55,
    hydration: 'trihydrate',
    passMax: 11.55,
    infoMax: 15.54,
    note: 'Trihydrate; anhydrous 15.54%.',
    infoNote: 'Above the 11.55% trihydrate ceiling but within the 15.54% anhydrous ceiling — verify hydration state.',
    warnNote: 'Exceeds the 15.54% anhydrous ceiling of 1:1 monomagnesium malate.',
    spec: 'AP-M08',
  },
  {
    id: 'fe-bisglycinate',
    name: 'Ferrous bisglycinate (anhydrous)',
    formula: 'C4H8FeN2O4',
    mw: 203.96,
    element: 'Iron',
    percent: 27.38,
    hydration: 'anhydrous',
    passMax: 27.38,
    infoMax: 31.49,
    note: 'Theoretical maximum; commercial grades typically 20 to 27%.',
    warnNote: 'Exceeds the 27.38% anhydrous ceiling of ferrous bisglycinate.',
    spec: 'AP-M08',
  },
  {
    id: 'zn-bisglycinate',
    name: 'Zinc bisglycinate (anhydrous)',
    formula: 'C4H8N2O4Zn',
    mw: 213.50,
    element: 'Zinc',
    percent: 30.62,
    hydration: 'anhydrous',
    passMax: 28.24,
    infoMax: 28.24,
    hydrationCeiling: 28.24,
    note: 'Anhydrous; monohydrate (231.51 g/mol): 28.24%. Commercial grades 20 to 28%.',
    infoNote: 'Borderline above the 30.62% anhydrous ceiling — verify rounding and hydration state.',
    warnNote: 'Exceeds the 30.62% anhydrous ceiling (28.24% monohydrate) of zinc bisglycinate.',
    spec: 'AP-M08',
  },
  {
    id: 'zn-bisglycinate-monohydrate',
    name: 'Zinc bisglycinate (monohydrate)',
    formula: 'C4H8N2O4Zn·H2O',
    mw: 231.51,
    element: 'Zinc',
    percent: 28.24,
    hydration: 'monohydrate',
    passMax: 28.24,
    infoMax: 29.00,
    note: 'Monohydrate.',
    infoNote: 'Above the 28.24% monohydrate ceiling — verify hydration state.',
    warnNote: 'Exceeds the 28.24% monohydrate ceiling (anhydrous ceiling 30.62%).',
    spec: 'AP-M08',
  },
  {
    id: 'zn-gluconate',
    name: 'Zinc gluconate (anhydrous)',
    formula: 'C12H22O14Zn',
    mw: 455.67,
    element: 'Zinc',
    percent: 14.35,
    hydration: 'anhydrous',
    passMax: 14.35,
    infoMax: 15.00,
    note: 'Anhydrous; trihydrate (509.72 g/mol): 12.83%.',
    infoNote: 'Above the 14.35% anhydrous ceiling — verify hydration state.',
    warnNote: 'Exceeds the 14.35% anhydrous ceiling (12.83% trihydrate) of zinc gluconate.',
    spec: 'AP-M08',
  },
  {
    id: 'zn-gluconate-trihydrate',
    name: 'Zinc gluconate (trihydrate)',
    formula: 'C12H22O14Zn·3H2O',
    mw: 509.72,
    element: 'Zinc',
    percent: 12.83,
    hydration: 'trihydrate',
    passMax: 12.83,
    infoMax: 13.50,
    note: 'Trihydrate.',
    infoNote: 'Above the 12.83% trihydrate ceiling — verify hydration state.',
    warnNote: 'Exceeds the 12.83% trihydrate ceiling (anhydrous ceiling 14.35%).',
    spec: 'AP-M08',
  },
  {
    id: 'zn-picolinate',
    name: 'Zinc picolinate (anhydrous)',
    formula: 'C12H8N2O4Zn',
    mw: 309.59,
    element: 'Zinc',
    percent: 21.12,
    hydration: 'anhydrous',
    passMax: 21.12,
    infoMax: 22.00,
    note: 'Anhydrous.',
    infoNote: 'Above the 21.12% anhydrous ceiling — verify salt identity and hydration state.',
    warnNote: 'Exceeds the 21.12% ceiling of zinc picolinate.',
    spec: 'AP-M08',
  },
  {
    id: 'zn-oxide',
    name: 'Zinc oxide',
    formula: 'ZnO',
    mw: 81.38,
    element: 'Zinc',
    percent: 80.34,
    hydration: 'anhydrous',
    passMax: 80.34,
    infoMax: 80.34,
    note: 'Anhydrous.',
    warnNote: 'Exceeds the theoretical 80.34% elemental share of zinc oxide.',
    spec: 'AP-M08',
  },
  {
    id: 'ca-carbonate',
    name: 'Calcium carbonate',
    formula: 'CaCO3',
    mw: 100.09,
    element: 'Calcium',
    percent: 40.04,
    hydration: 'anhydrous',
    passMax: 40.04,
    infoMax: 40.04,
    note: 'Anhydrous.',
    warnNote: 'Exceeds the theoretical 40.04% elemental share of calcium carbonate.',
    spec: 'AP-M08',
  },
  {
    id: 'ca-citrate',
    name: 'Tricalcium dicitrate (anhydrous)',
    formula: 'Ca3(C6H5O7)2',
    mw: null,
    element: 'Calcium',
    percent: 24.12,
    hydration: 'anhydrous',
    passMax: 24.12,
    infoMax: 25.00,
    note: 'Anhydrous; USP tetrahydrate (570.49 g/mol): 21.08%.',
    infoNote: 'Above the 24.12% anhydrous ceiling — verify hydration state.',
    warnNote: 'Exceeds the 24.12% anhydrous ceiling (21.08% USP tetrahydrate) of tricalcium dicitrate.',
    spec: 'AP-M08',
  },
  {
    id: 'ca-citrate-tetrahydrate',
    name: 'Tricalcium dicitrate (tetrahydrate, USP)',
    formula: 'Ca3(C6H5O7)2·4H2O',
    mw: 570.49,
    element: 'Calcium',
    percent: 21.08,
    hydration: 'tetrahydrate',
    passMax: 21.08,
    infoMax: 22.00,
    note: 'USP tetrahydrate.',
    infoNote: 'Above the 21.08% tetrahydrate ceiling — verify hydration state.',
    warnNote: 'Exceeds the 21.08% tetrahydrate ceiling (anhydrous ceiling 24.12%).',
    spec: 'AP-M08',
  },
];

const SALT_PATTERNS = [
  [/magnesium\s+hydrogen\s+citrate/, 'mg-hydrogen-citrate'],
  [/magnesium\s+(bisglycinate|glycinate)/, 'mg-bisglycinate'],
  [/magnesium\s+oxide/, 'mg-oxide'],
  [/trimagnesium\s+dicitrate|magnesium\s+citrate/, 'mg-citrate-3-2'],
  [/monomagnesium\s+malate|magnesium\s+malate|di-?magnesium\s+malate/, 'mg-malate-1-1'],
  [/zinc\s+(bisglycinate|glycinate)/, 'zn-bisglycinate'],
  [/(?:iron|ferrous)\s+(bisglycinate|glycinate)/, 'fe-bisglycinate'],
  [/zinc\s+gluconate/, 'zn-gluconate'],
  [/zinc\s+picolinate/, 'zn-picolinate'],
  [/zinc\s+oxide/, 'zn-oxide'],
  [/calcium\s+carbonate/, 'ca-carbonate'],
  [/tricalcium\s+dicitrate|calcium\s+citrate/, 'ca-citrate'],
];


const SALT_ALIASES = [
  [/bisglycinate?\s+de\s+magn[e\u00e9]sium|magn[e\u00e9]sium\s+bisglycinate?|magnesiumbisglycinat|magn[e\u00e9]siumbisglycinat/gi, 'magnesium bisglycinate'],
  [/citrate\s+de\s+magn[e\u00e9]sium|magnesiumcitrat|magn[e\u00e9]siumcitrat/gi, 'magnesium citrate'],
  [/oxyde\s+de\s+magn[e\u00e9]sium|magnesiumoxid|magn[e\u00e9]siumoxid/gi, 'magnesium oxide'],
  [/malate\s+de\s+magn[e\u00e9]sium|magnesiummalat/gi, 'magnesium malate'],
  [/glycinate?\s+de\s+zinc|zinkbisglycinat|zincbisglycinat/gi, 'zinc glycinate'],
  [/picolinate\s+de\s+zinc|zinkpicolinat|zincpicolinat/gi, 'zinc picolinate'],
  [/bisglycinate?\s+de\s+fer|ferbisglycinat|eisenbisglycinat|ferrous\s+bisglycinate/gi, 'iron bisglycinate'],
  [/gluconate\s+de\s+zinc|zinkgluconat|zincgluconat/gi, 'zinc gluconate'],
  [/oxyde\s+de\s+zinc|zinkoxid|zincoxid/gi, 'zinc oxide'],
  [/citrate\s+de\s+zinc|zinkcitrat/gi, 'zinc citrate'],
  [/carbonate\s+de\s+calcium|calciumcarbonat/gi, 'calcium carbonate'],
  [/citrate\s+de\s+calcium|calciumcitrat/gi, 'calcium citrate'],
];

function normalizeSaltWords(line) {
  let out = String(line ?? '');
  for (const [pattern, replacement] of SALT_ALIASES) out = out.replace(pattern, replacement);
  return out;
}

function findSaltInLine(line) {
  const normalized = normalizeSaltWords(line);
  const lower = normalized.toLowerCase();
  for (const [pattern, id] of SALT_PATTERNS) {
    const match = lower.match(pattern);
    if (match) return { salt: MINERAL_SALTS.find((salt) => salt.id === id), index: match.index };
  }
  return null;
}

const STOICH_CUE_RE = /providing|elemental|yielding|from\s+which|\bdont\b|\bdavon\b|of\s+which|\u00e9l\u00e9mentaire|elementares|equiv/i;

// Compound / elemental pairing on the salt declaration only, larger mass = compound (Python parity).
function pairSaltTokens(line, saltHit, tokens) {
  const anchor = saltHit.index ?? -1;
  let local = tokens.filter((token) => anchor >= 0 && token.index > anchor);
  if (local.length < 2) local = tokens.slice();
  const declaredCue =
    STOICH_CUE_RE.test(line)
    || tokens.some(
      (token) => /from\s*\(?\s*$/.test(token.before) || /from\s+$/.test(token.before)
        || SALT_AFTER_RE.test(token.after) || SALT_BEFORE_RE.test(token.before),
    );
  if (local.length < 2 || !declaredCue) return { compound: null, elemental: null };
  const ordered = local.slice().sort((a, b) => b.mg - a.mg);
  return { compound: ordered[0], elemental: ordered[1] };
}

/** Classify a ratio against a salt's thresholds. */
export function classifyRatio(salt, ratio) {
  if (!Number.isFinite(ratio)) {
    return { status: 'MISSING', detail: 'Compound and elemental masses are required to compute the ratio.' };
  }
  const ratioText = `${ratio.toFixed(2)}%`;
  if (ratio <= salt.passMax) {
    return {
      status: 'PASS',
      detail: `${ratioText} is consistent with ${salt.name} (ceiling ${salt.percent}%${salt.hydration === 'anhydrous' ? '' : `, ${salt.hydration}`}).`,
    };
  }
  if (ratio <= salt.infoMax) {
    return {
      status: 'INFO',
      detail: `${ratioText} is above the ${salt.passMax}% ceiling. ${salt.infoNote ?? 'Verify label rounding and salt grade.'}`,
    };
  }
  return {
    status: 'WARN',
    detail: `${ratioText} — ${salt.warnNote ?? `exceeds the ${salt.percent}% ceiling of ${salt.name}.`}`,
  };
}

/** Manual stoichiometry calculator (pure). */
export function calcStoichiometry(saltId, compoundMg, elementalMg) {
  const salt = MINERAL_SALTS.find((entry) => entry.id === saltId);
  if (!salt) {
    return { status: 'MISSING', ratio: null, salt: null, detail: 'Unknown salt identifier.' };
  }
  const compound = Number(compoundMg);
  const elemental = Number(elementalMg);
  if (!(compound > 0) || !(elemental > 0)) {
    return {
      status: 'MISSING',
      ratio: null,
      salt,
      detail: 'Enter a compound weight and an elemental mineral weight in milligrams.',
    };
  }
  const ratio = (elemental / compound) * 100;
  const verdict = classifyRatio(salt, ratio);
  return {
    status: verdict.status,
    ratio,
    salt,
    detail: verdict.detail,
    ceiling: salt.percent,
    spec: salt.spec,
  };
}

// ---------------------------------------------------------------------------
// Text parsing helpers
// ---------------------------------------------------------------------------

// Quantity token: a run of digits with optional separators, always ending on a digit.
const NUM = String.raw`(?:\d[\d.,]{0,14}\d|\d)`;
const MASS_RE = new RegExp(`(?<!\\d)(${NUM})\\s*(mg|mcg|µg|μg|ug|g|iu)(?![\\p{L}\\p{N}_])`, 'giu');

/**
 * Parse a printed quantity without ever turning a European decimal comma (1,5 mg; 0,500 mg)
 * into a US thousands grouping (15 mg; 500 mg), nor the reverse.
 *   - leading "0," or "0."            -> decimal (0,500 -> 0.500)
 *   - exact US grouping 1,000 / 1,500 -> thousands (1500)
 *   - full European 1.000,5           -> decimal (1000.5)
 *   - comma with 1 or 2 digits (1,5; 37,5; 12,50) -> decimal (1.5; 37.5; 12.5)
 */
export function toNumber(value) {
  const text = String(value ?? '').trim();
  if (!text) return Number.NaN;
  if (/^0[.,]\d{1,6}$/.test(text)) return Number.parseFloat(text.replace(',', '.'));
  if (/^\d{1,3}(,\d{3}){0,8}(\.\d{1,4})?$/.test(text)) return Number.parseFloat(text.replace(/,/g, ''));
  if (/^\d{1,3}(\.\d{3}){0,8},\d{1,4}$/.test(text)) return Number.parseFloat(text.replace(/\./g, '').replace(',', '.'));
  if (/^\d{1,9},\d{1,2}$/.test(text)) return Number.parseFloat(text.replace(',', '.'));
  return Number.parseFloat(text.replace(/,/g, '.'));
}

function toMg(value, unit) {
  const n = toNumber(value);
  const u = unit.toLowerCase();
  if (u === 'mg') return n;
  if (u === 'g') return n * 1000;
  if (u === 'iu') return null;
  return n / 1000; // mcg, µg, μg, ug
}

function extractTokens(line) {
  const tokens = [];
  for (const match of line.matchAll(MASS_RE)) {
    const unit = match[2].toLowerCase();
    tokens.push({
      raw: match[0],
      value: toNumber(match[1]),
      unit,
      mg: toMg(match[1], unit),
      index: match.index,
      before: line.slice(Math.max(0, match.index - 70), match.index).toLowerCase(),
      after: line.slice(match.index + match[0].length, match.index + match[0].length + 34).toLowerCase(),
    });
  }
  return tokens;
}

function isEquivalentToken(token) {
  // A cue closed inside a parenthesis ("(equiv. to 3,000 mg dry root) 300 mg") belongs to that
  // parenthesis only: strip complete groups before testing the top-level declaration.
  const before = token.before.replace(/\([^()]*\)/g, ' ');
  return (
    /(?:equiv(alent)?\.?\s*(to)?|\bdont\b|\bdavon\b|of\s+which|\u00e9quivalent|entspricht)/.test(before) ||
    /^\s*(dry|of dry|equiv|equivalent)/.test(token.after)
  );
}

const SALT_WORDS = '(?:magnesium|zinc|calcium)\\s+(?:bisglycinate|glycinate|citrate|dicitrate|malate|oxide|gluconate|picolinate|carbonate)|bisglycinate|dicitrate|gluconate|picolinate';
const SALT_AFTER_RE = new RegExp(`^\\s*(?:of\\s+)?${SALT_WORDS}`);
const SALT_BEFORE_RE = new RegExp(`(?:bisglycinate|glycinate|citrate|dicitrate|malate|oxide|gluconate|picolinate|carbonate)\\s*$`);

const escapeRegExp = (value) => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const SERVING_ADJECTIVES = (((CORE_RULES ?? {}).serving ?? {}).adjectives ?? ['vegetarian', 'plant', 'veggie', 'veg', 'hpmc', 'gelatin', 'hypromellose', 'soft']).map((word) => escapeRegExp(String(word).trim().toLowerCase())).join('|');
const SERVING_PREFIX = `(?:(?:${SERVING_ADJECTIVES})\\s+){0,2}`;
const SERVING_RULE_FORMS = (((CORE_RULES ?? {}).serving ?? {}).forms ?? []).map((form) => escapeRegExp(String(form).trim().toLowerCase())).filter(Boolean);
const SERVING_EXTRA_FORMS = ['capsules?', 'softgels?', 'tablets?', 'caplets?', 'gumm(?:yies|ies|y)', 'scoops?', 'grams?', 'veg(?:gie)?\\s*caps?', 'vcaps?', 'g[\\u00e9e]lules?', 'kapseln?', 'tabletten?', 'weichkapseln?', 'fruchtgummis?', 'gommes?', 'comprim[\\u00e9e]s?'];
const SERVING_FORMS = [...new Set([...SERVING_RULE_FORMS, ...SERVING_EXTRA_FORMS])].sort((a, b) => b.length - a.length).join('|');
const SERVING_FORMS_UNIT = SERVING_FORMS;
const SERVING_MASS = (((CORE_RULES ?? {}).serving ?? {}).mass_units ?? ['mg', 'g', 'grams', 'gram']).map(escapeRegExp).join('|');
const SERVING_MASS_RE = new RegExp(`(?:serving\\s*size|portion\\s*journali[e\\u00e8]re|verzehrempfehlung)\\s*:?\\s*\\d{1,5}(?:[.,]\\d{1,3})?\\s*(?:${SERVING_MASS})(?![\\p{L}\\p{N}_])`, 'iu');
const SERVING_RULES_RE = new RegExp(`\\b(1|2|3|4)\\s*(?:${SERVING_FORMS})\\b`, 'iu');

function countServing(text) {
  const lower = text.toLowerCase();
  if (SERVING_MASS_RE.test(lower)) return { count: 1, unit: 'scoop' };
  const patterns = [
    new RegExp(`serving\\s*size[^0-9]{0,20}(\\d{1,4})\\s{0,3}(?:\\([^)]*\\)\\s*)?${SERVING_PREFIX}(${SERVING_FORMS})`, 'i'),
    new RegExp(`(\\d{1,4})\\s{0,3}${SERVING_PREFIX}(${SERVING_FORMS_UNIT})\\b`, 'i'),
    /pro\s*tagesdosis\s*\(\s*(\d{1,3})\s*(kapseln?|tabletten?|softgels?)\s*\)/i,
    /pour\s+(\d{1,3})\s*(g[\u00e9e]lules?|comprim[\u00e9e]s?|capsules?|softgels?)/i,
    /verzehrempfehlung[^0-9]{0,20}(\d{1,3})\s*(kapseln?|tabletten?)/i,
    /\bpro\s+(kapsel|tablette)\b/i,
    /\bpar\s+(g[\u00e9e]lule|comprim[\u00e9e])\b/i,
  ];
  const explicit = lower.match(patterns[0]);
  if (explicit) return { count: Number(explicit[1]), unit: explicit[2].replace(/s$/, '') };
  for (const pattern of patterns.slice(2)) {
    const match = lower.match(pattern);
    if (match) {
      const count = match[1] && /^\d+$/.test(match[1]) ? Number(match[1]) : 1;
      const unit = (match[2] || match[1] || 'capsule').replace(/s$/, '');
      return { count, unit };
    }
  }
  for (const pattern of patterns) {
    const match = lower.match(pattern);
    if (match) {
      return { count: Number(match[1]), unit: match[2].replace(/s$/, '') };
    }
  }
  const ruled = lower.match(SERVING_RULES_RE);
  if (ruled) return { count: Number(ruled[1]), unit: ruled[2].replace(/s$/, '') };
  return { count: null, unit: null };
}

const COLUMN_SPLIT = /[|\t]/;

function columnCountsOf(line) {
  const cells = line.split(COLUMN_SPLIT).map((cell) => cell.trim());
  if (cells.length < 2) return null;
  if (cells.some((cell) => /\d[\d.,]*\s*(?:mg|mcg|\u00b5g|\u03bcg|ug|g|iu)\b/i.test(cell))) return null;
  const counts = [];
  for (const cell of cells) {
    const low = cell.toLowerCase();
    if (low.includes('%') || low.includes('nrv') || low.includes('reference')) {
      counts.push(0);
      continue;
    }
    const numbered = low.match(/(\d{1,3})\s*(?:kapseln?|capsules?|tabletten?|g[\u00e9e]lules?|comprim[\u00e9e]s?|softgels?)/);
    if (numbered) {
      counts.push(Number(numbered[1]));
      continue;
    }
    if (/par\s+g[\u00e9e]lule|pro\s+kapsel|per\s+(?:capsule|tablet|softgel)|pour\s+1\b|pro\s+tagesdosis|per\s+serving/.test(low)) {
      counts.push(1);
      continue;
    }
    counts.push(null);
  }
  if (!counts.some((count) => count)) return null;
  return counts;
}

function selectColumnTokens(line, tokens, counts, servingCount) {
  if (tokens.length < 2 || !counts) return tokens;
  const cells = line.split(COLUMN_SPLIT).map((cell) => cell.trim());
  if (cells.length !== counts.length) return tokens;
  const spans = [];
  let cursor = 0;
  for (const cell of cells) {
    const start = line.indexOf(cell, cursor);
    if (start < 0) return tokens;
    spans.push([start, start + cell.length]);
    cursor = start + cell.length;
  }
  const perCell = spans.map(([start, end]) => tokens.filter((token) => token.index >= start && token.index <= end));
  if (perCell.filter((group) => group.length > 0).length < 2) return tokens;
  let chosen = null;
  if (servingCount) {
    chosen = counts.findIndex((count, index) => count === servingCount && perCell[index].length > 0);
    if (chosen < 0) chosen = null;
  }
  if (chosen === null) {
    const first = perCell.findIndex((group) => group.length > 0);
    chosen = first >= 0 ? first : null;
  }
  return chosen === null ? tokens : perCell[chosen];
}

const euReferenceDate = (referenceDate) => (referenceDate ? String(referenceDate) : new Date().toISOString().slice(0, 10));
const EU_ALIASES = {
  beta_nmn: ['beta-nmn', 'beta nmn', 'nicotinamide mononucleotide', 'nmn'],
  coenzyme_q10: ['coenzyme q10', 'coenzym q10', 'coenzyme q-10', 'q10', 'ubiquinone'],
  ashwagandha: ['withania somnifera', 'ashwagandha'],
  urolithin_a: ['urolithin'],
  cbd: ['cannabidiol', 'cbd'],
  alpha_lipoic_acid: ['alpha-lipoic', 'alpha lipoic', 'acide alpha-lipoique'],
  trans_resveratrol: ['resveratrol'],
  pqq: ['pyrroloquinoline', 'pqq'],
  l_ergothioneine: ['ergothioneine'],
  nr_cl: ['nicotinamide riboside'],
  zinc_l_carnosine: ['l-carnosine'],
};

function egcgMass(line, tokens) {
  const low = line.toLowerCase();
  for (const token of tokens) {
    const before = low.slice(Math.max(0, token.index - 60), token.index);
    if (/egcg|catech|cat\u00e9ch/.test(before)) return token.mg;
  }
  const percent = line.match(/(\d{1,3}(?:[.,]\d{1,3})?)\s{0,3}%/);
  if (percent && tokens.length > 0) {
    const pct = toNumber(percent[1]);
    if (pct > 0 && pct <= 100) return Math.max(...tokens.map((token) => token.mg)) * pct / 100;
  }
  return null;
}

/** Compact EU screening: PROBABLE elevates the verdict, INFO never degrades a PASS. */
function euRegulatoryFlags(lines, referenceDate = null) {
  const reference = euReferenceDate(referenceDate);
  const flags = [];
  const seen = new Set();
  const add = (code, status, id) => {
    if (seen.has(code)) return;
    seen.add(code);
    flags.push({ code, status, id });
  };
  for (const line of lines) {
    const low = line.toLowerCase();
    const tokens = extractTokens(line).filter((token) => token.mg !== null);
    if (tokens.length === 0) continue;
    const dose = Math.max(...tokens.map((token) => token.mg));
    if (/monacolin|red yeast|rote[\s-]?reis|levure de riz|riz rouge/.test(low)) {
      add('annex_iii_part_a_monacolins', 'PROBABLE', 'red_yeast_rice_monacolins');
    }
    if (/egcg|catech|cat\u00e9ch/.test(low)) {
      const egcg = egcgMass(line, tokens);
      if (egcg !== null) {
        if (egcg >= 800) add('annex_iii_egcg_ceiling_exceeded', 'PROBABLE', 'green_tea_catechins_egcg');
        else add('annex_iii_egcg_within_cap', 'INFO', 'green_tea_catechins_egcg');
      }
    }
    for (const entry of CORE_NOVEL) {
      const keys = EU_ALIASES[entry.id] ?? [String(entry.label || '').toLowerCase()];
      if (!keys.some((key) => key && low.includes(key))) continue;
      if (entry.status === 'unauthorized_novel_food') add('unauthorized_novel_food', 'PROBABLE', entry.id);
      else if (entry.status === 'authorized_novel_food') {
        if (entry.max_per_day && dose > entry.max_per_day) add('novel_food_ceiling_exceeded', 'PROBABLE', entry.id);
        else if (entry.effective && String(entry.effective) > reference) add('authorized_novel_food_not_yet_applicable', 'PROBABLE', entry.id);
        else add('authorized_novel_food_within_ceiling', 'INFO', entry.id);
      } else if (entry.status === 'not_on_union_list_check_catalogue') {
        add('not_on_union_list_check_catalogue', 'INFO', entry.id);
      }
    }
  }
  return flags;
}

function detectFormat(text) {
  const lower = text.toLowerCase();
  if (/soft\s?gel|softgel|soft cap|liquid cap|weichkapsel|capsule molle/.test(lower)) return 'softgel';
  if (/hpmc|hypromellose|capsule|veggie cap|veg cap|gelatin cap|gelcap|g\u00e9lule|gelule|kapsel/.test(lower)) return 'capsule';
  if (/tablet|caplet|comprim|tablette|tabletten/.test(lower)) return 'tablet';
  if (/\bscoop\b|\bpowder\b|poudre|pulver|messl[o\u00f6]ffel/.test(lower)) return 'powder';
  if (/gummy|gummies|gomme|fruchtgummi/.test(lower)) return 'gummy';
  if (/\bml\b|\bdrops?\b|goutte|tropfen|liquid/.test(lower)) return 'liquid';
  if (/sachet|stick|beutel/.test(lower)) return 'sachet';
  return 'unknown';
}

const BLEND_RE = /(proprietary|synergistic)\b|\b(?:blend|matrix|complex)\b/i;

// ---------------------------------------------------------------------------
// The five engines
// ---------------------------------------------------------------------------

function worstStatus(findings) {
  let worst = 'PASS';
  for (const finding of findings) {
    if (STATUS_ORDER[finding.status] > STATUS_ORDER[worst]) worst = finding.status;
  }
  return worst;
}

function engineBlend(lines) {
  const findings = [];
  const blends = [];

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    if (!BLEND_RE.test(line)) continue;
    const tokens = extractTokens(line);
    if (tokens.length === 0) continue;
    const total = tokens[0].mg;
    if (!(total > 0)) continue;

    // Sub-ingredients: following lines that carry no mass unit.
    const items = [];
    for (let j = i + 1; j < lines.length; j += 1) {
      const next = lines[j];
      if (extractTokens(next).length > 0) break;
      if (/^serving|^supplement|^other ingredients|^amount per|^% ?(daily|dv)/i.test(next)) break;
      if (next.length < 2) break;
      items.push(next);
    }
    let ingredients = items;
    if (ingredients.length === 0) {
      // Inline list: "Blend 500 mg: item one, item two, item three"
      const after = line.slice(line.indexOf(tokens[0].raw) + tokens[0].raw.length).replace(/^[:,\s]+/, '');
      if (after.includes(',')) ingredients = after.split(/[,;]/).map((s) => s.trim()).filter(Boolean);
    }
    const n = Math.max(ingredients.length, 1);
    const bound = total / n;
    blends.push({ name: line, total, ingredients: n, bound });

    findings.push({
      status: 'WARN',
      spec: 'AP-M01',
      text: `Opaque blend "${line.split(/\d/)[0].trim() || 'blend'}" declares ${total} mg for ${n} ingredients without individual quantities; minimum-bound ceiling for each ingredient is ${(bound).toFixed(1)} mg (total / ${n}).${
        n >= 4 ? ' With 4 or more ingredients, the final components can approach trace amounts that cannot be verified.' : ''
      }`,
    });
  }

  if (findings.length === 0) {
    findings.push({ status: 'PASS', spec: 'AP-M01', text: 'No proprietary or opaque blend block was detected.' });
  }
  return { id: 'blend', spec: 'AP-M01', title: 'Proprietary Blend & Minimum-Bound Arithmetic', status: worstStatus(findings), findings, blends };
}

function engineStoichiometry(lines) {
  const findings = [];
  let mineralLines = 0;

  for (const line of lines) {
    const hit = findSaltInLine(line);
    if (!hit) continue;
    const salt = hit.salt;
    const tokens = extractTokens(line).filter((token) => token.mg !== null);
    if (tokens.length === 0) continue;

    const { compound, elemental } = pairSaltTokens(line, hit, tokens);

    mineralLines += 1;
    if (!compound || compound.mg === null) {
      findings.push({
        status: 'MISSING',
        spec: 'AP-M08',
        text: `${salt.name} detected without a compound mass in milligrams; stoichiometry not verifiable.`,
      });
      continue;
    }
    if (!elemental || elemental.mg === null) {
      findings.push({
        status: 'MISSING',
        spec: salt.spec,
        text: `${salt.name} declared at ${compound.mg} mg without an elemental amount; the label cannot be tested against the ${salt.percent}% ceiling.`,
      });
      continue;
    }
    const ratio = (elemental.mg / compound.mg) * 100;
    const verdict = classifyRatio(salt, ratio);
    findings.push({
      status: verdict.status,
      spec: salt.spec,
      text: `${salt.name}: ${elemental.mg} mg elemental from ${compound.mg} mg compound = ${ratio.toFixed(2)}%. ${verdict.detail}`,
    });
  }

  if (mineralLines === 0) {
    findings.push({
      status: 'MISSING',
      spec: 'AP-M08',
      text: 'No mineral salt with compound and elemental masses was detected; stoichiometry screen not applicable.',
    });
  }
  return {
    id: 'stoichiometry',
    spec: 'AP-M03 / AP-M08',
    title: 'Mineral Stoichiometry & Buffered Chelate Verification',
    status: worstStatus(findings),
    findings,
  };
}

/** Capsule volumes (AP-M02) and the two documented bulk density assumptions. */
export const CAPSULE_SIZES = {
  '0': { id: '0', label: 'Size 0', volumeMl: 0.68 },
  '00': { id: '00', label: 'Size 00', volumeMl: 0.95 },
  '000': { id: '000', label: 'Size 000', volumeMl: 1.37 },
};

export const DENSITY_ASSUMPTIONS = {
  standard: { id: 'standard', label: 'Standard / botanical', min: 0.55, max: 0.80 },
  mineral: { id: 'mineral', label: 'High-density mineral', min: 0.85, max: 1.00 },
};

export const DEFAULT_FILL_ASSUMPTIONS = { capsuleSize: '00', density: 'standard' };

const round1 = (value) => Math.round(value * 10) / 10;
const numberText = (value) => (Number.isInteger(value) ? String(value) : value.toFixed(1));

/**
 * Physical fill window of a two-piece capsule: volume (mL) x bulk density (g/mL) = mass (mg).
 * The window is the interval between the low and the high density of the stated assumption.
 */
export function capsuleCapacityWindow(options = {}) {
  const capsuleSize = CAPSULE_SIZES[options.capsuleSize] ? options.capsuleSize : DEFAULT_FILL_ASSUMPTIONS.capsuleSize;
  const densityKey = DENSITY_ASSUMPTIONS[options.density] ? options.density : DEFAULT_FILL_ASSUMPTIONS.density;
  const capsule = CAPSULE_SIZES[capsuleSize];
  const density = DENSITY_ASSUMPTIONS[densityKey];
  const windowMinMg = round1(capsule.volumeMl * density.min * 1000);
  const windowMaxMg = round1(capsule.volumeMl * density.max * 1000);
  return {
    capsuleSize,
    capsuleLabel: capsule.label,
    volumeMl: capsule.volumeMl,
    density: density.id,
    densityLabel: density.label,
    densityMin: density.min,
    densityMax: density.max,
    windowMinMg,
    windowMaxMg,
    note: `${capsule.label} capsule (${capsule.volumeMl} mL) at an assumed bulk density of ${density.min} to ${density.max} g/mL: window ${numberText(windowMinMg)} to ${numberText(windowMaxMg)} mg per capsule`,
  };
}

function engineFill(lines, meta, fillOptions) {
  const findings = [];
  const { format, servingCount, totalActiveMassMg } = meta;

  if (meta.ocrCorrupted || meta.servingRange || meta.noActiveMass) {
    return {
      id: 'fill', spec: 'AP-M02', title: 'Hard-Capsule Fill-Volume Physics', status: 'NOT_APPLICABLE',
      findings: [{
        status: 'NOT_APPLICABLE',
        spec: 'AP-M02',
        text: meta.ocrCorrupted
          ? 'OCR digit corruption detected: the declared mass cannot be trusted, so the fill-volume window is not scored.'
          : meta.noActiveMass
            ? 'No quantified active mass in the label text: the fill-volume window is not scored.'
            : 'The serving size is printed as a range: the serving count is ambiguous, so the fill-volume window is not scored.',
      }],
    };
  }

  if (format === 'capsule') {
    if (!servingCount) {
      findings.push({
        status: 'INFO',
        spec: 'AP-M02',
        text: 'Hard capsule format declared without a serving count; fill-volume check skipped.',
      });
    } else {
      const perCapsule = totalActiveMassMg / servingCount;
      const windowInfo = capsuleCapacityWindow(fillOptions);
      const windowRange = `${numberText(windowInfo.windowMinMg)} to ${numberText(windowInfo.windowMaxMg)} mg`;
      const assumptionText = `${windowInfo.capsuleLabel} capsule (${windowInfo.volumeMl} mL) at an assumed bulk density of ${windowInfo.densityMin} to ${windowInfo.densityMax} g/mL (${windowInfo.densityLabel})`;
      if (perCapsule > windowInfo.windowMaxMg) {
        findings.push({
          status: 'WARN',
          spec: 'AP-M02',
          text: `Declared powder mass is ${totalActiveMassMg.toFixed(1)} mg for ${servingCount} capsule(s) = ${perCapsule.toFixed(1)} mg/capsule — exceeds the physical capacity of a ${assumptionText}: the fill window is ${windowRange}. Verify whether dry-herb equivalents were summed or whether the serving size or form differs, or state a larger capsule size or the high-density mineral assumption.`,
        });
      } else if (perCapsule >= windowInfo.windowMinMg) {
        findings.push({
          status: 'INFO',
          spec: 'AP-M02',
          text: `Declared powder mass is ${totalActiveMassMg.toFixed(1)} mg for ${servingCount} capsule(s) = ${perCapsule.toFixed(1)} mg/capsule — within the fill window of a ${assumptionText}: ${windowRange}. The upper part of the range requires the assumed density to be met by the powder.`,
        });
      } else {
        findings.push({
          status: 'PASS',
          spec: 'AP-M02',
          text: `Declared powder mass is ${totalActiveMassMg.toFixed(1)} mg for ${servingCount} capsule(s) = ${perCapsule.toFixed(1)} mg/capsule, below the fill window floor of ${numberText(windowInfo.windowMinMg)} mg for a ${assumptionText}.`,
        });
      }
    }
  } else if (format === 'softgel' || format === 'tablet' || format === 'powder' || format === 'gummy') {
    findings.push({
      status: 'NOT_APPLICABLE',
      spec: 'AP-M02',
      text: `Dosage form detected: ${format}. The volume limit of two-piece dry hard capsules does not apply to this format.`,
    });
  } else {
    findings.push({
      status: 'NOT_APPLICABLE',
      spec: 'AP-M02',
      text: 'Dosage form not declared; two-piece hard-capsule fill-volume check skipped.',
    });
  }

  return { id: 'fill', spec: 'AP-M02', title: 'Hard-Capsule Fill-Volume Physics', status: worstStatus(findings), findings };
}

function engineExtracts(lines, meta) {
  const findings = [];

  for (const line of lines) {
    const ratioMatch = line.match(/\b(\d{1,3})\s*:\s*1\b/);
    if (!ratioMatch) continue;
    if (extractTokens(line).length === 0) continue;
    const titrated = /%|standardi[sz]ed|titrated/i.test(line);
    if (titrated) {
      findings.push({
        status: 'PASS',
        spec: 'AP-M07',
        text: `Extract ratio ${ratioMatch[0]} declared together with a marker titre or standardisation qualifier.`,
      });
    } else {
      findings.push({
        status: 'WARN',
        spec: 'AP-M07',
        text: `Extract ratio ${ratioMatch[0]} declared without a marker percentage or standardisation qualifier; the ratio states the starting-material mass, not the marker content.`,
      });
    }
  }

  const text = lines.join('\n');
  if (/folic\s+acid|cyanocobalamin/i.test(text)) {
    findings.push({
      status: 'INFO',
      spec: 'AP-M08',
      text: 'Synthetic form disclosed (validated and stable under EU/US frameworks; note distinction from methylated 5-MTHF / methylcobalamin forms).',
    });
  }
  if (/magnesium\s+oxide|zinc\s+oxide/i.test(text)) {
    findings.push({
      status: 'INFO',
      spec: 'AP-M08',
      text: 'Oxide salt disclosed (high elemental density, lower absorption reported in comparative studies; verify whether used solo or as buffer).',
    });
  }
  if (/liposom/i.test(text) && !/TEM|DLS|particle\s+size/i.test(text) && (meta.format === 'capsule' || meta.format === 'powder')) {
    findings.push({
      status: 'INFO',
      spec: 'AP-M25',
      text: 'Dry/capsule liposomal claim detected — verify whether TEM/DLS characterization and encapsulation efficiency data are published.',
    });
  }

  if (findings.length === 0) {
    findings.push({
      status: 'PASS',
      spec: 'AP-M07',
      text: 'No untitrated extract ratio, synthetic form disclosure or delivery-claim note was detected.',
    });
  }
  return {
    id: 'extracts',
    spec: 'AP-M07 / AP-M08 / AP-M25',
    title: 'Extraction Ratios, Form Disclosures & Delivery Claims',
    status: worstStatus(findings),
    findings,
  };
}

const NOVEL_RULES = [
  {
    id: 'nmn',
    match: /beta[- ]?nmn|β[- ]?nmn|nicotinamide\s+mononucleotide/i,
    kind: 'novel',
    limitMg: 300,
    info: 'beta-NMN within the 300 mg/day ceiling of Regulation (EU) 2026/2732 (adults excluding pregnant and lactating women; effective 4 January 2027; Article 26 data protection until 4 January 2032).',
    over: 'beta-NMN above 300 mg/day: Regulation (EU) 2026/2732 sets 300 mg/day for adults (excluding pregnant and lactating women), effective 4 January 2027, with 5-year Article 26 data protection until 4 January 2032; verify the authorised supply chain.',
  },
  {
    id: 'nr-malate',
    match: /nicotinamide\s+riboside\s+hydrogen\s+malate/i,
    kind: 'novel',
    alwaysWarn: true,
    warn:
      'Nicotinamide riboside hydrogen malate is not on the EU Novel Food Union List (Regulation (EU) 2017/2470); only nicotinamide riboside chloride is authorised ((EU) 2020/16, (EU) 2022/1160).',
  },
  {
    id: 'nr',
    match: /nicotinamide\s+riboside\s+chloride|nicotinamide\s+riboside/i,
    kind: 'novel',
    exclude: /hydrogen\s+malate/i,
    limitMg: 300,
    info: 'Nicotinamide riboside chloride within the 300 mg/day ceiling for adults (230 mg/day for pregnant and lactating women) under (EU) 2020/16 and (EU) 2022/1160.',
    over: 'Nicotinamide riboside chloride above 300 mg/day (adults; 230 mg/day for pregnant and lactating women) under (EU) 2020/16 and (EU) 2022/1160.',
  },
  {
    id: 'pqq',
    match: /\bpqq\b|pyrroloquinoline\s+quinone/i,
    kind: 'novel',
    limitMg: 20,
    info: 'PQQ within the 20 mg/day ceiling for adults under (EU) 2018/1122.',
    over: 'PQQ above the 20 mg/day ceiling for adults under (EU) 2018/1122.',
  },
  {
    id: 'ergothioneine',
    match: /ergothioneine/i,
    kind: 'novel',
    limitMg: 30,
    marker: 'ergothioneine',
    info: 'L-ergothioneine within the 30 mg/day ceiling for adults (20 mg/day for children above 3 years) under (EU) 2017/1281 and (EU) 2018/462; synthetic specification only.',
    over: 'L-ergothioneine above 30 mg/day for adults (20 mg/day for children above 3 years) under (EU) 2017/1281 and (EU) 2018/462; synthetic specification only.',
    extraWarn: /fermented|mushroom[- ]derived/i,
    extraWarnText:
      'Fermented or mushroom-derived L-ergothioneine is not the authorised form; the Union list authorises the synthetic specification only ((EU) 2017/1281, (EU) 2018/462).',
  },
  {
    id: 'astaxanthin',
    match: /astaxanthin/i,
    kind: 'novel',
    limitMg: 8,
    marker: 'astaxanthin',
    info: 'Astaxanthin (Haematococcus pluvialis) within the 8 mg/day ceiling for people above 14 years under (EU) 2023/1581 and (EU) 2024/1026; the anti-cumulation warning statement is mandatory.',
    over: 'Astaxanthin above the 8 mg/day ceiling for people above 14 years under (EU) 2023/1581 and (EU) 2024/1026; the anti-cumulation warning statement is mandatory.',
  },
  {
    id: 'citicoline',
    match: /citicoline|cdp[- ]choline/i,
    kind: 'novel',
    limitMg: 500,
    info: 'Citicoline within the 500 mg/day ceiling for adults.',
    over: 'Citicoline above the 500 mg/day ceiling for adults.',
  },
  {
    id: 'trans-resveratrol',
    match: /resveratrol/i,
    kind: 'novel',
    limitMg: 150,
    marker: 'resveratrol',
    info: 'Trans-resveratrol within the 150 mg/day ceiling for adults (purity >= 98%; medical supervision statement for people taking medicines).',
    over: 'Trans-resveratrol above the 150 mg/day ceiling for adults (purity >= 98%; medical supervision statement for people taking medicines).',
  },
  {
    id: 'mg-threonate',
    match: /magnesium\s+l?-?threonate/i,
    kind: 'novel',
    limitMg: 250,
    info: 'Magnesium L-threonate within the 250 mg/day elemental magnesium ceiling.',
    over: 'Magnesium L-threonate above the 250 mg/day elemental magnesium ceiling.',
    elemental: true,
  },
  {
    id: 'spermidine',
    match: /spermidine/i,
    kind: 'novel',
    limitMg: 6,
    marker: 'spermidine',
    info: 'Spermidine (wheat germ extract) within the 6 mg/day spermidine-equivalent ceiling.',
    over: 'Spermidine (wheat germ extract) above the 6 mg/day spermidine-equivalent ceiling.',
  },
  {
    id: 'urolithin-a',
    match: /urolithin/i,
    kind: 'novel',
    alwaysWarn: true,
    warn:
      'Not authorized on the EU Novel Food Union List (Regulation (EU) 2017/2470) for food supplements as of December 2026; check jurisdictional scope.',
  },
  {
    id: 'fisetin',
    match: /fisetin/i,
    kind: 'novel',
    alwaysWarn: true,
    warn:
      'Not authorized on the EU Novel Food Union List (Regulation (EU) 2017/2470) for food supplements as of December 2026; check jurisdictional scope.',
  },
  {
    id: 'pterostilbene',
    match: /pterostilbene/i,
    kind: 'novel',
    alwaysWarn: true,
    warn:
      'Not authorized on the EU Novel Food Union List (Regulation (EU) 2017/2470) for food supplements as of December 2026; check jurisdictional scope.',
  },
  {
    id: 'monacolin-k',
    match: /monacolin\s*k|red\s+yeast\s+rice/i,
    kind: 'annex3',
    alwaysWarn: true,
    warn:
      'Prohibited in EU food supplements under Commission Regulation (EU) 2026/2677 (Annex III Part A, published 9 December 2026, applicable 29 December 2026).',
  },
  {
    id: 'egcg',
    match: /egcg|green\s+tea\s+extract/i,
    kind: 'annex3',
    limitMg: 800,
    atOrAboveWarn: true,
    marker: 'egcg',
    unverifiedExtractText:
      'Extract mass declared without % EGCG disclosure — cannot verify daily EGCG against the 800 mg/day (EU) 2022/2340 limit.',
    info: 'Restricted under (EU) 2022/2340 (Annex III Part B): daily EGCG must remain below 800 mg/day with mandatory fasting, pregnancy, and age warnings.',
    over: 'Green tea EGCG at or above 800 mg/day: restricted under (EU) 2022/2340 (Annex III Part B) — daily EGCG must remain below 800 mg/day with mandatory fasting, pregnancy, and age warnings.',
  },
  {
    id: 'berberine',
    match: /berberine/i,
    kind: 'annex3',
    alwaysInfo: true,
    info: 'Subject to EU Article 8 evaluation and national advisories (ANSES/BfR); review glycemic and CYP450/P-gp interaction notices.',
  },
  {
    id: 'ashwagandha',
    match: /ashwagandha|withania\s+somnifera/i,
    kind: 'annex3',
    alwaysInfo: true,
    info: 'Fragmented EU national status (prohibited in Denmark; ANSES/BfR advisories; national proposals under review — no harmonized EU Annex III ban as of December 2026).',
  },
  {
    id: 'piperine',
    match: /piperine|bioperine/i,
    kind: 'annex3',
    alwaysInfo: true,
    info: 'Bioavailability enhancer / CYP450 and P-gp modulator; national nutrivigilance advisories (ANSES/BfR) apply to enhanced-bioavailability curcumin formulations.',
  },
];

function markerAdjacentMg(line, marker) {
  if (!marker) return null;
  const forward = new RegExp(`(?:${marker})[^0-9]{0,24}(${NUM})\\s*(mg|mcg|µg|μg|ug|g)\\b`, 'i');
  const matchForward = line.match(forward);
  if (matchForward) return toMg(matchForward[1], matchForward[2]);
  const backward = new RegExp(`(${NUM})\\s*(mg|mcg|µg|μg|ug|g)\\b\\s*(?:of\\s+)?(?:pure\\s+)?(?:${marker})`, 'i');
  const matchBackward = line.match(backward);
  if (matchBackward) return toMg(matchBackward[1], matchBackward[2]);
  return null;
}

function percentNear(line, marker) {
  if (!marker) return null;
  const pattern = /(\d{1,3}(?:[.,]\d{1,3})?)\s{0,3}%/g;
  const candidates = [];
  const markerRe = new RegExp(marker, 'i');
  for (const match of line.matchAll(pattern)) {
    const percent = toNumber(match[1]);
    if (!Number.isFinite(percent) || percent <= 0 || percent > 100) continue;
    const tail = line.slice(match.index + match[0].length, match.index + match[0].length + 40);
    const head = line.slice(Math.max(0, match.index - 40), match.index);
    candidates.push({ percent, near: markerRe.test(tail) || markerRe.test(head) });
  }
  if (candidates.length === 0) return null;
  const attached = candidates.find((candidate) => candidate.near);
  if (attached) return attached.percent;
  return candidates.length === 1 ? candidates[0].percent : null;
}

/**
 * Amount compared with a limit. Returns { mg, basis }:
 *   marker            explicit marker dose printed on the line (e.g. "EGCG 900 mg")
 *   percent           extract mass x standardisation percentage (1000 mg at 20% -> 200 mg)
 *   extract           raw extract mass, when the rule accepts the printed substance amount
 *   extract_unverified extract mass with no percentage and no marker dose: the rule cannot be checked
 *   none              no quantity printed
 */
function lineAmount(line, rule) {
  if (rule.amountPattern) {
    const match = line.match(rule.amountPattern);
    if (match) return { mg: toMg(match[1], match[2]), basis: 'marker' };
  }
  const explicit = markerAdjacentMg(line, rule.marker);
  if (explicit !== null) return { mg: explicit, basis: 'marker' };
  const tokens = extractTokens(line).filter((token) => token.mg !== null);
  if (tokens.length === 0) return { mg: null, basis: 'none' };
  const extract = tokens[0].mg;
  const percent = percentNear(line, rule.marker);
  if (percent !== null) return { mg: extract * (percent / 100), basis: 'percent', extractMg: extract, percent };
  if (rule.unverifiedExtractText) return { mg: null, basis: 'extract_unverified' };
  return { mg: extract, basis: 'extract' };
}

function engineRegulatory(lines) {
  const findings = [];
  let novelFoodDetected = false;

  for (const line of lines) {
    for (const rule of NOVEL_RULES) {
      if (!rule.match.test(line)) continue;
      if (rule.exclude && rule.exclude.test(line)) continue;

      const amountResult = lineAmount(line, rule);
      const amount = amountResult.mg;
      let pushed = false;

      if (rule.kind === 'novel') novelFoodDetected = true;

      if (rule.alwaysWarn) {
        findings.push({ status: 'WARN', spec: rule.kind === 'novel' ? 'AP-M33' : 'AP-M36', text: rule.warn });
        pushed = true;
      }
      if (rule.alwaysInfo) {
        findings.push({ status: 'INFO', spec: 'AP-M36', text: rule.info });
        pushed = true;
      }
      if (rule.limitMg !== undefined) {
        if (amountResult.basis === 'extract_unverified') {
          findings.push({
            status: 'INFO',
            spec: rule.kind === 'novel' ? 'AP-M33' : 'AP-M36',
            text: rule.unverifiedExtractText,
          });
        } else if (amount === null) {
          findings.push({
            status: 'INFO',
            spec: rule.kind === 'novel' ? 'AP-M33' : 'AP-M36',
            text: `${rule.info} Amount not stated on this line; ceiling not compared.`,
          });
        } else {
          const over = rule.atOrAboveWarn ? amount >= rule.limitMg : amount > rule.limitMg;
          const basisNote =
            amountResult.basis === 'percent'
              ? ` Computed marker dose: ${Number(amount.toFixed(2))} mg/day (${amountResult.extractMg} mg extract at ${amountResult.percent}% standardisation).`
              : '';
          findings.push({
            status: over ? 'WARN' : 'INFO',
            spec: rule.kind === 'novel' ? 'AP-M33' : 'AP-M36',
            text: (over ? rule.over : rule.info) + basisNote,
          });
          if (rule.extraWarn && rule.extraWarn.test(line)) {
            findings.push({ status: 'WARN', spec: 'AP-M33', text: rule.extraWarnText });
          }
        }
        pushed = true;
      }
      if (pushed) break;
    }
  }

  if (findings.length === 0) {
    findings.push({
      status: 'PASS',
      spec: 'AP-M33',
      text: 'No EU Novel Food substance or Annex III entry was detected on this label.',
    });
  }

  const citations = novelFoodDetected
    ? [
        { label: 'Regulation (EU) 2015/2283', url: NOVEL_FOOD_REF },
        { label: 'EU novel food limits reference', url: NOVEL_FOOD_LIMITS_REF },
      ]
    : [];

  return {
    id: 'regulatory',
    spec: 'AP-M33 / AP-M36',
    title: 'EU Regulatory, Novel Food & Annex III Screening',
    status: worstStatus(findings),
    findings,
    novelFoodDetected,
    citations,
  };
}

// ---------------------------------------------------------------------------
// Public entry point
// ---------------------------------------------------------------------------

export function analyzeLabel(rawText, options = {}) {
  const text = String(rawText ?? '');
  const fillOptions = {
    capsuleSize: options.capsuleSize ?? DEFAULT_FILL_ASSUMPTIONS.capsuleSize,
    density: options.density ?? DEFAULT_FILL_ASSUMPTIONS.density,
  };
  const referenceDate = options.referenceDate ?? null;
  const rawLines = text
    .split(/\r?\n/)
    .map((line) => line.replace(/(?<![A-Za-z\d\-])(\d{1,3})[\u00a0 ](\d{3})(?!\d)/g, '$1$2').replace(/\s+/g, ' ').trim())
    .filter((line) => line.length > 0);

  // Continuation lines that start with a parenthesis (common in OCR output and wrapped labels)
  // are joined to the previous line so "Magnesium bisglycinate 700 mg" and
  // "(providing 84 mg elemental magnesium)" are read as one declaration.
  const lines = [];
  for (const line of rawLines) {
    if (lines.length > 0 && /^\(/.test(line)) {
      lines[lines.length - 1] = `${lines[lines.length - 1]} ${line}`;
    } else {
      lines.push(line);
    }
  }

  // OCR may cut a number across two lines ("... oxide) 10" / "0mg (providing ...)"): rejoin it.
  const SPLIT_HEAD_RE = /^\d{1,7}\s*(?:mcg|mg|ug|\u00b5g|\u03bcg|g|iu)(?![\p{L}\p{N}_])/iu;
  for (let i = lines.length - 1; i > 0; i -= 1) {
    if (/(?<=\s)\d{1,7}$/.test(lines[i - 1]) && SPLIT_HEAD_RE.test(lines[i])) {
      lines[i - 1] = `${lines[i - 1]}${lines[i]}`;
      lines.splice(i, 1);
    }
  }

  const format = detectFormat(text);
  const serving = countServing(text);
  const servingCount = serving.count;
  const ocrCorrupted = /(?:5OO|2OO|lOO|I00|mcq|rn9)\b|\b\d+[OlI]\b/.test(text);
  const servingRange = /(?:serving\s*size|portion|verzehrempfehlung)[^0-9]{0,20}\d{1,3}\s*(?:to|a|[-\u2013\u2014])\s*\d{1,3}/i.test(text);
  const euFlags = euRegulatoryFlags(lines, referenceDate);

  const EQUIVALENT_LINE_RE = /\(\s*equiv|equiv(?:alent)?\.?\s+to\b/i;

  // Mass accounting with anti-double-counting rules (AP-M02 / AP-M07).
  let totalActiveMassMg = 0;
  let ingredientCount = 0;
  let columnCounts = null;
  let hasActiveMass = false;
  const countedEntries = [];

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    if (/^serving|^supplements? facts|^other ingredients|^amount per|^% ?(daily|dv)/i.test(line)) continue;

    const rawTokens = extractTokens(line).filter((token) => token.mg !== null);
    if (rawTokens.length > 0) hasActiveMass = true;
    if (rawTokens.length === 0) {
      const header = columnCountsOf(line);
      if (header) columnCounts = header;
      continue;
    }
    const declared = columnCounts ? selectColumnTokens(line, rawTokens, columnCounts, servingCount) : rawTokens;
    const tokens = declared.filter((token) => !isEquivalentToken(token));
    const hit = findSaltInLine(line);
    const pair = hit && declared.length >= 2 ? pairSaltTokens(line, hit, declared) : { compound: null, elemental: null };

    if (pair.compound) {
      if (!EQUIVALENT_LINE_RE.test(line)) {
        totalActiveMassMg += pair.compound.mg;
        countedEntries.push({ line, mg: pair.compound.mg });
      }
      ingredientCount += 1;
      continue;
    }
    if (tokens.length === 0) {
      // Blend block continuation lines are counted with the blend line.
      continue;
    }

    const blendHere = BLEND_RE.test(line);
    if (blendHere) {
      totalActiveMassMg += tokens.reduce((sum, token) => sum + token.mg, 0);
      countedEntries.push({ line, mg: tokens.reduce((sum, token) => sum + token.mg, 0) });
      // Count following name-only lines as ingredients.
      let items = 0;
      for (let j = i + 1; j < lines.length; j += 1) {
        const next = lines[j];
        if (extractTokens(next).length > 0) break;
        if (/^serving|^supplement|^other ingredients|^amount per|^% ?(daily|dv)/i.test(next)) break;
        items += 1;
      }
      ingredientCount += Math.max(items, 1);
      continue;
    }

    totalActiveMassMg += tokens.reduce((sum, token) => sum + token.mg, 0);
    countedEntries.push({ line, mg: tokens.reduce((sum, token) => sum + token.mg, 0) });
    ingredientCount += 1;
  }

  // AP-M02: an elemental mineral line is physically inside the salt line of the same mineral (Python parity).
  {
    const SALT_MARKERS = ['aspartate', 'bisglycinate', 'glycinate', 'citrate', 'oxide', 'carbonate', 'gluconate', 'malate',
      'taurate', 'threonate', 'lactate', 'sulfate', 'sulphate', 'phosphate', 'chloride', 'fumarate', 'succinate',
      'picolinate', 'orotate', 'acetate', 'chelate', 'hydroxide', 'ascorbate', 'pantothenate'];
    const MINERAL_WORDS = {
      magnesium: ['magnesium', 'magn\u00e9sium'], calcium: ['calcium'], zinc: ['zinc', 'zink'],
      iron: ['iron', 'fer', 'eisen'], potassium: ['potassium', 'kalium'],
      selenium: ['selenium', 's\u00e9l\u00e9nium', 'selen'], copper: ['copper', 'cuivre', 'kupfer'],
      manganese: ['manganese', 'mangan'],
    };
    const groups = new Map();
    countedEntries.forEach((entry, index) => {
      const low = entry.line.toLowerCase();
      const mineral = Object.keys(MINERAL_WORDS).find((name) => MINERAL_WORDS[name].some((word) => low.includes(word)));
      if (!mineral) return;
      const isSalt = SALT_MARKERS.some((marker) => low.includes(marker));
      const bucket = groups.get(mineral) || { elemental: [], salt: [] };
      bucket[isSalt ? 'salt' : 'elemental'].push(index);
      groups.set(mineral, bucket);
    });
    for (const bucket of groups.values()) {
      if (bucket.elemental.length === 0 || bucket.salt.length === 0) continue;
      const saltSum = bucket.salt.reduce((sum, index) => sum + countedEntries[index].mg, 0);
      for (const index of bucket.elemental) {
        if (countedEntries[index].mg > 0 && countedEntries[index].mg < saltSum) {
          totalActiveMassMg -= countedEntries[index].mg;
          countedEntries[index].dropped = true;
        }
      }
    }
  }

  const meta = {
    format,
    servingUnit: serving.unit,
    servingCount,
    ocrCorrupted,
    servingRange,
    noActiveMass: !hasActiveMass,
    totalActiveMassMg,
    mgPerCapsule: format === 'capsule' && servingCount ? totalActiveMassMg / servingCount : null,
    fillAssumptions: capsuleCapacityWindow(fillOptions),
    ingredientCount,
  };

  const engines = [
    engineBlend(lines),
    engineStoichiometry(lines),
    engineFill(lines, meta, fillOptions),
    engineExtracts(lines, meta),
    engineRegulatory(lines),
  ];
  if (euFlags.length > 0) meta.euRegulatoryFlags = euFlags;

  if ((ocrCorrupted || servingRange || !hasActiveMass) && text.trim().length > 0) {
    meta.ocrCorrupted = ocrCorrupted;
    engines.push({
      id: 'syntax',
      spec: 'AP-M01',
      title: 'Label Syntax & OCR Integrity',
      status: 'MISSING',
      findings: [
        {
          status: 'MISSING',
          spec: 'AP-M01',
          text: ocrCorrupted
            ? 'OCR_DIGIT_CORRUPTION: a numeric token carries a letter (O, l or I) or an unreadable unit; the declared mass cannot be trusted and no arithmetic conclusion is drawn.'
            : !hasActiveMass
              ? 'NO_QUANTIFIED_MASS: no active mass unit is printed in the label text; no arithmetic conclusion is drawn.'
              : 'AMBIGUOUS_SERVING_RANGE: the serving size is printed as a range; the serving count is ambiguous and no arithmetic conclusion is drawn.',
        },
      ],
      citations: [],
    });
  }

  if ((ocrCorrupted || servingRange || !hasActiveMass) && text.trim().length > 0) {
    // an unscoreable label publishes no residual blend or stoichiometry sub-verdict (parity with Python)
    const keep = engines.filter((engine) => engine.id !== 'blend' && engine.id !== 'stoichiometry');
    engines.length = 0;
    engines.push(...keep);
  }

  const summary = { PASS: 0, INFO: 0, WARN: 0, MISSING: 0 };
  const flat = [];
  for (const engine of engines) {
    for (const finding of engine.findings) {
      summary[finding.status] = (summary[finding.status] ?? 0) + 1;
      flat.push({ ...finding, engine: engine.id });
    }
  }

  const citations = engines.find((engine) => engine.id === 'regulatory')?.citations ?? [];

  return {
    meta,
    engines,
    findings: flat,
    citations,
    summary,
    overall: worstStatus(flat),
  };
}

/** Markdown report for clipboard export. */
export function toScanMarkdownReport(result, labelText = '') {
  const rows = [];
  rows.push('# Acta Probata — Label Scan Report');
  rows.push('');
  rows.push(`- Dosage form: ${result.meta.format}${result.meta.servingCount ? ` (${result.meta.servingCount} per serving)` : ''}`);
  rows.push(`- Declared powder mass counted: ${result.meta.totalActiveMassMg.toFixed(2)} mg`);
  if (result.meta.mgPerCapsule) rows.push(`- Mass per capsule: ${result.meta.mgPerCapsule.toFixed(1)} mg`);
  if (result.meta.fillAssumptions) {
    const fill = result.meta.fillAssumptions;
    rows.push(
      `- Fill assumption (AP-M02): ${fill.capsuleLabel} capsule (${fill.volumeMl} mL) x ${fill.densityMin} to ${fill.densityMax} g/mL = window ${numberText(fill.windowMinMg)} to ${numberText(fill.windowMaxMg)} mg per capsule`,
    );
  }
  rows.push(`- Distinct ingredient entries: ${result.meta.ingredientCount}`);
  rows.push(`- Findings: ${result.summary.PASS} PASS · ${result.summary.INFO} INFO · ${result.summary.WARN} WARN · ${result.summary.MISSING} MISSING`);
  rows.push('');
  rows.push('| Engine | Spec | Status |');
  rows.push('| --- | --- | --- |');
  for (const engine of result.engines) {
    rows.push(`| ${engine.title} | ${engine.spec} | ${engine.status} |`);
  }
  rows.push('');
  rows.push('## Findings');
  rows.push('');
  for (const finding of result.findings) {
    rows.push(`- **${finding.status}** (${finding.spec}) — ${finding.text}`);
  }
  if (result.citations.length > 0) {
    rows.push('');
    rows.push('## References');
    rows.push('');
    for (const citation of result.citations) rows.push(`- [${citation.label}](${citation.url})`);
  }
  rows.push('');
  rows.push('Tool: https://actaprobata.org/scan/ · Method: AP-M01, AP-M02, AP-M03, AP-M07, AP-M08 (https://actaprobata.org/taxonomy/)');
  if (labelText) {
    rows.push('');
    rows.push('## Label text analysed');
    rows.push('');
    rows.push('```');
    rows.push(labelText.trim());
    rows.push('```');
  }
  return rows.join('\n');
}


// ---------------------------------------------------------------------------
// Canonical core wiring (v2.0.0). Percentages and molar masses come from
// src/data/core/mineral_salts_v2.json (via core-tables.mjs); the Novel Food tri-state and the
// Annex III amendment come from src/data/core/eu_annex_iii_and_novel_food_v2.json.
const ALIAS_POLICY = (CORE_RULES ?? {}).ambiguous_alias_policy ?? {};
const MALATE_CEILING = Number(ALIAS_POLICY.malate_ceiling_percent ?? 23.0);
const HYDRATION_SPREAD_MAX = Number(ALIAS_POLICY.hydration_spread_max ?? 0.12);
const FAMILY_BY_ALIAS = new Map();
for (const entry of CORE_SALTS) {
  for (const alias of entry.ambiguous ?? []) {
    if (!FAMILY_BY_ALIAS.has(alias)) FAMILY_BY_ALIAS.set(alias, []);
    FAMILY_BY_ALIAS.get(alias).push(entry);
  }
}
for (const salt of MINERAL_SALTS) {
  const core = CORE_SALTS.find((entry) => entry.formula === salt.formula && entry.hydration === salt.hydration);
  if (core && core.percent != null) {
    salt.percent = core.percent;
    salt.passMax = core.percent;
    salt.mw = core.mw;
    if (/malate/i.test(salt.id)) {
      // di-magnesium malate is accepted up to the shared ceiling (never a breach)
      salt.passMax = MALATE_CEILING;
      salt.infoMax = MALATE_CEILING;
    }
  }
}

for (const entry of CORE_NOVEL) {
  if (entry.status !== 'not_on_union_list_check_catalogue') continue;
  const words = String(entry.label || entry.id).replace(/_/g, ' ').trim();
  const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  NOVEL_RULES.push({
    id: entry.id.replace(/_/g, '-'),
    match: new RegExp(escape(words).replace(/\\\s+/g, '\\s+'), 'i'),
    kind: 'novel',
    alwaysInfo: true,
    info:
      'Absent from the EU 2017/2470 Union List; absence does not imply prohibition (may be non-novel pre-1997 or subject to Member State national rules — verify the EU Novel Food Status Catalogue and national lists).',
  });
}

const monacolinRule = NOVEL_RULES.find((rule) => rule.id === 'monacolin-k');
if (monacolinRule && CORE_MONACOLIN_AMENDMENT) {
  monacolinRule.warn +=
    ' Existing stock lawfully placed on the market before entry into force may remain until 29 December 2027.';
  monacolinRule.coreAmendment = CORE_MONACOLIN_AMENDMENT.celex;
}
