// Open Evidence Readiness Protocol (E0-E3), documentary level. Mirrors
// acta_probata_mcp.tools.evaluate_evidence_readiness through composition of the existing engines.
import { analyzeLabel } from './scan-engine.mjs';
import { coaVerdicts } from './coa-check.mjs';
import { casChecksumValid, opencoaCasChecks } from './opencoa-validate.mjs';
import { validateOpenCoa } from './opencoa-validate.mjs';
import { CORE_RULES, CORE_LIMITS } from '../data/core/core-tables.mjs';

export const EVIDENCE_EPISTEMIC_LIMIT =
  'Documentary and arithmetic check only: does not authenticate laboratory issuance (LIMS/ILAC-MRA), does not verify 18-24 month shelf-life stability from a T0 COA, and does not certify clinical efficacy or medical safety. Single-product assessment for a healthy adult only: does not cover cumulative intake from diet and other supplements, paediatric or pregnancy thresholds, or laboratory measurement uncertainty near a limit.';

const ISO_RE = /17025|ilac/i;
const LOT_RE = /\b(?:lot|batch|charge|los)\b[^\n]{0,12}?[A-Z0-9]{2,}/i;
const DATE_RE = /\b20\d{2}-\d{2}-\d{2}\b/;
const ISO_DATE_G = /(?<!\d)(20\d{2})-(\d{1,2})-(\d{1,2})(?!\d)/g;
const EU_DATE_G = /(?<!\d)(\d{1,2})[./](\d{1,2})[./](20\d{2})(?!\d)/g;
const MONTH_DAYS = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

function evidDateValid(year, month, day) {
  if (!(year >= 2000 && year <= 2099 && month >= 1 && month <= 12 && day >= 1 && day <= 31)) return false;
  const leap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
  const limit = month === 2 && !leap ? 28 : MONTH_DAYS[month - 1];
  return day <= limit;
}

function coaAnalysisDate(value) {
  const body = String(value || '');
  for (const match of body.matchAll(ISO_DATE_G)) {
    const [year, month, day] = match.slice(1).map(Number);
    if (evidDateValid(year, month, day)) return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  }
  for (const match of body.matchAll(EU_DATE_G)) {
    const [day, month, year] = match.slice(1).map(Number);
    if (evidDateValid(year, month, day)) return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  }
  return null;
}
const SEPARATIVE_RE = /hplc|uplc|lc[\s-]?ms|gc[\s-]?ms|chromatograph/i;
const NON_SEPARATIVE_RE = /uv[\s/-]*vis|spectrophotometr/i;
const BY_INPUT_RE = /by\s*input|par\s+intrant/i;

const E0_RULES = {
  by_input_on_contaminant: 'AP-M11',
  uv_vis_only_on_beta_nmn: 'AP-M12',
  aoac_995_16_scope_note: 'AP-M17',
};
const OPENCOA_NON_SUBSTANTIVE = new Set(['required', 'schema_version', 'accreditation', 'syntax', 'field_type']);
const GUIDANCE = {
  E0_ANOMALY_FLAGGED: 'disclose_verifiable_anomaly_with_rule_citations',
  E1_INSUFFICIENT_EVIDENCE: 'abstain_insufficient_documentary_basis',
  E2_PARTIALLY_DOCUMENTED: 'require_missing_evidence_caveats',
  E3_DOCUMENTARY_VERIFIED:
    'Documentary scope note: verifies label arithmetic and reported lab figures at T0; independent lab issuance, ' +
    'shelf-life stability, and clinical efficacy lie outside documentary audit scope.',
};

const TOKEN_RE = /[a-z\u00e0-\u00ff0-9]+(?:['-][a-z\u00e0-\u00ff0-9]+)*/g;
const SKIP_TOKENS = new Set([
  'lead', 'cadmium', 'arsenic', 'mercury', 'plomb', 'mercure', 'blei', 'kadmium', 'metal', 'metals', 'métaux', 'metaux',
  'contaminant', 'contaminants', 'moah', 'mosh', 'pah', 'pesticide', 'pesticides', 'dioxin', 'aerobic', 'aérobie',
  'aérobic', 'aerobe', 'yeast', 'mould', 'mold', 'levure', 'levures', 'moisissure', 'moisissures', 'hefe', 'hefen',
  'schimmel', 'salmonella', 'coli', 'cfu', 'ufc', 'kbe',
]);
const ALIAS_MAP = (() => {
  const table = new Map();
  const aliases = ((CORE_RULES || {}).analyte_label_aliases) || {};
  for (const [family, labels] of Object.entries(aliases)) {
    for (const alias of labels) table.set(tokenize(String(alias)).join(' '), family);
  }
  return table;
})();

function tokenize(text) {
  return String(text || '').toLowerCase().match(TOKEN_RE) || [];
}

function analyteFamilies(text) {
  const tokens = tokenize(text);
  const found = new Set();
  for (let i = 0; i < tokens.length; i += 1) {
    for (let size = 1; size <= 3; size += 1) {
      if (i + size > tokens.length) break;
      const family = ALIAS_MAP.get(tokens.slice(i, i + size).join(' '));
      if (family) found.add(family);
    }
  }
  return found;
}

function certificateAnalyteFamilies(coaText, opencoaDoc) {
  const families = new Set();
  if (coaText) {
    for (const line of coaText.split('\n')) {
      if (!line.trim()) continue;
      if (tokenize(line).some((token) => SKIP_TOKENS.has(token))) continue;
      for (const family of analyteFamilies(line)) families.add(family);
    }
  }
  if (opencoaDoc && Array.isArray(opencoaDoc.assays)) {
    for (const assay of opencoaDoc.assays) {
      if (assay && assay.analyte) for (const family of analyteFamilies(String(assay.analyte))) families.add(family);
    }
  }
  return families;
}

const sortedUnique = (values) => [...new Set(values)].sort();

function evidenceSignals(text, coa) {
  const body = text || '';
  const low = body.toLowerCase();
  const rules = ((coa && coa.checks) || []).map((item) => [String(item.rule), String(item.status)]);
  const verdicts = (coa && coa.heavyMetalVerdicts) || {};
  const iso = (low.includes('17025') || low.includes('ilac')) && ISO_RE.test(body);
  const lot = (low.includes('lot') || low.includes('batch') || low.includes('charge') || low.includes('los')) && LOT_RE.test(body);
  const analysisDate = coaAnalysisDate(body);
  const date = analysisDate !== null;
  const sep = (low.includes('hplc') || low.includes('uplc') || low.includes('chromatograph') || low.includes('lc') || low.includes('gc')) && SEPARATIVE_RE.test(body);
  const nonSep = (low.includes('uv') || low.includes('spectrophotometr')) && NON_SEPARATIVE_RE.test(body);
  const byInputText = ((low.includes('input') && low.includes('by')) || low.includes('intrant')) && BY_INPUT_RE.test(body);
  return {
    iso17025: iso,
    lot: lot,
    date: date,
    analysisDate: analysisDate,
    separative: sep,
    nonSeparative: nonSep,
    byInput: byInputText || rules.some(([rule]) => rule.startsWith('by_input')),
    metals: Object.keys(verdicts),
    rules: rules.map(([rule]) => rule),
  };
}


const AUDIT_DATE_RE = /(?:Audit\s+date|Reference\s+date|Date\s+d[\u2019']audit)\s*[:=]\s*(\d{4}-\d{2}-\d{2})/i;
const SERVING_MASS_RE = /(?:Daily\s+serving(?:\s+mass)?|daily_serving_g|Masse\s+journali[\u00e8e]re)\s*[:=]\s*(\d+(?:[.,]\d+)?)\s*g\b/i;
const COA_HEAD_RE = /^\s*(?:-{2,}\s*)?(?:COA\s*:|Certificate of Analysis|Certificat d[\u2019']analyse|Analysenzertifikat|Laboratory Report)\b/im;
const DOSE_RE = /(\d+(?:[.,]\d+)?)\s*(mg|g|\u00b5g|\u03bcg|ug)\b/i;
const MASS_UNIT_MG = { mg: 1, g: 1000, ug: 0.001, '\u00b5g': 0.001, '\u03bcg': 0.001 };
const MINERAL_FAMILIES = new Set(['magnesium', 'zinc', 'iron', 'selenium', 'calcium']);
const MINERAL_WORDS = {
  magnesium: ['magnesium', 'magn\u00e9sium'], zinc: ['zinc', 'zink'], iron: ['iron', 'fer', 'eisen'],
  selenium: ['selenium', 's\u00e9l\u00e9nium', 'selen'], calcium: ['calcium', 'calzium'],
};
const BOTANICAL_FAMILIES = new Set(['ashwagandha', 'curcumin', 'green_tea', 'valerian', 'tart_cherry', 'astaxanthin', 'spirulina', 'mushroom_beta_glucan']);
const OPENCOA_SUFFIX = ' A validated OpenCOA v1.0 document is a complete structured ISO/IEC 17025 certificate of analysis.';

function massToMg(value, unit) {
  return Number(value) * (MASS_UNIT_MG[String(unit).toLowerCase().replace('\u03bc', '\u00b5')] ?? 1);
}

function extractOpencoaObject(text) {
  const body = String(text || '');
  let index = 0;
  while (body.indexOf('{', index) !== -1) {
    const start = body.indexOf('{', index);
    let depth = 0;
    let inString = false;
    let escaped = false;
    let end = -1;
    for (let pos = start; pos < Math.min(body.length, start + 200000); pos += 1) {
      const ch = body[pos];
      if (inString) {
        if (escaped) escaped = false;
        else if (ch === '\\') escaped = true;
        else if (ch === '"') inString = false;
        continue;
      }
      if (ch === '"') inString = true;
      else if (ch === '{') depth += 1;
      else if (ch === '}') { depth -= 1; if (depth === 0) { end = pos + 1; break; } }
    }
    if (end === -1) return { json: null, rest: body };
    const candidate = body.slice(start, end);
    let doc = null;
    try { doc = JSON.parse(candidate); } catch (error) { doc = null; }
    if (doc && typeof doc === 'object' && !Array.isArray(doc)
      && ('opencoa_version' in doc || ('laboratory' in doc && ['assays', 'tests', 'results', 'heavy_metals'].some((key) => key in doc)))) {
      return { json: candidate, rest: body.slice(0, start) + body.slice(end) };
    }
    index = start + 1;
  }
  return { json: null, rest: body };
}

function splitLabelAndCoa(raw) {
  const text = String(raw || '');
  const low = text.toLowerCase();
  if (!['coa', 'certificate of analysis', 'certificat', 'analysenzertifikat', 'laboratory report'].some((key) => low.includes(key))) {
    return [text.trim(), null];
  }
  const match = COA_HEAD_RE.exec(text);
  if (!match || match.index === undefined) return [text.trim(), null];
  if (match.index === 0) return ['', text.trim()];
  return [text.slice(0, match.index).trim(), text.slice(match.index).trim() || null];
}

function labelDoseForFamily(labelText, family, analyte) {
  for (const line of String(labelText || '').split('\n')) {
    if (!analyteFamilies(line).has(family)) continue;
    const dose = DOSE_RE.exec(line);
    if (!dose) continue;
    const mass = massToMg(dose[1].replace(',', '.'), dose[2]);
    if (MINERAL_FAMILIES.has(family)) {
      const words = (MINERAL_WORDS[family] || [family]).map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
      let elemental = new RegExp('(?:providing|provides|of which|dont|davon|elemental)\\s+(?:' + words + ')?\\s*(\\d+(?:[.,]\\d+)?)\\s*(mg|g|\u00b5g|\u03bcg|ug)', 'i').exec(line);
      if (!elemental) elemental = new RegExp('(\\d+(?:[.,]\\d+)?)\\s*(mg|g|\u00b5g|\u03bcg|ug)\\s*(?:of\\s+)?elemental\\s+(?:' + words + ')', 'i').exec(line);
      if (elemental) return massToMg(elemental[1].replace(',', '.'), elemental[2]);
      const nutrient = new Set(MINERAL_WORDS[family] || [family]);
      const lineTokens = tokenize(line);
      const shared = tokenize(analyte).filter((token) => lineTokens.includes(token) && !nutrient.has(token));
      return shared.length > 0 ? mass : null;
    }
    if (BOTANICAL_FAMILIES.has(family)) {
      const pct = /(\d{1,3}(?:[.,]\d{1,2})?)\s*%/.exec(line);
      if (!pct) return null;
      return (mass * Number(pct[1].replace(',', '.'))) / 100;
    }
    return mass;
  }
  return null;
}

function efsaUlNotes(labelText) {
  const notes = [];
  for (const raw of String(labelText || '').split('\n')) {
    const line = raw.trim().toLowerCase();
    if (!line) continue;
    for (const entry of CORE_LIMITS) {
      const base = String(entry.label || entry.id || '').toLowerCase().split('(')[0].trim();
      if (!base || !line.startsWith(base)) continue;
      const rest = line.slice(base.length).trim();
      if (rest && /^[a-z\u00e0-\u00ff]/.test(rest)) break;
      const match = /^[:\s]*(\d+(?:[.,]\d+)?)\s*(mg|\u00b5g|\u03bcg|ug|g)\b/.exec(rest);
      if (!match) break;
      const value = massToMg(match[1].replace(',', '.'), match[2]);
      const unit = String(entry.unit || 'mg').toLowerCase();
      const comparable = unit.startsWith('mg') ? value : (unit.startsWith('\u00b5g') || unit.startsWith('ug')) ? value * 1000 : null;
      if (entry.ul !== null && entry.ul !== undefined && comparable !== null && comparable > Number(entry.ul)) notes.push('efsa_ul_exceedance_advisory');
      break;
    }
  }
  return notes;
}


const QUANTITY_RE = /(?<!\d)\d{1,5}(?:[.,]\d+)?\s*(?:mg|\u00b5g|\u03bcg|ug|mcg|\bg\b|iu|ui)\b/i;
const INACTIVE_SECTION_RE = /^\s*(?:other ingredients?|excipients?|inactive ingredients?|ingr[\u00e9e]dients? inactifs?|sonstige bestandteile|hilfsstoffe|capsule shell|enveloppe|allergens?|allerg[\u00e8e]nes?|free from|contains no|ne contient pas|does not contain|sans gluten)/i;
const PLACEHOLDER_TEXTS = new Set(['', 'none', 'null', 'n/a', 'na', 'not provided', 'not available', 'absent', 'see opencoa', 'provided in opencoa', '-', '\u2014']);
const COA_ANALYTICAL_RE = /(?<!\d)\d{1,5}(?:[.,]\d+)?\s*(?:%|mg|\u00b5g|\u03bcg|ug|mcg|\bg\b)\b|cfu|ufc|kbe|\bpass\b|conform|<\s*\d|loq|hplc|icp|chromatograph/i;
const COA_BLOCKING_RE = /raw\s*material|mati[\u00e8e]re\s*premi[\u00e8e]re|rohstoff|by[\s-]*input|uv[\s/-]*vis|aoac\s*995\.16/i;

function extractQuantifiedLabelFamilies(labelText) {
  const families = new Set();
  let inactive = false;
  for (const raw of String(labelText || '').split('\n')) {
    const line = raw.trim();
    if (!line) { inactive = false; continue; }
    if (INACTIVE_SECTION_RE.test(line)) { inactive = true; continue; }
    if (inactive) {
      if (QUANTITY_RE.test(line)) inactive = false;
      else continue;
    }
    if (!QUANTITY_RE.test(line)) continue;
    for (const family of analyteFamilies(line)) families.add(family);
  }
  return families;
}

function isPlaceholderText(value) {
  if (value === null || value === undefined) return true;
  const compact = String(value).trim().replace(/[.,;:]+$/, '').replace(/\s+/g, ' ').toLowerCase();
  return PLACEHOLDER_TEXTS.has(compact);
}

function sanitizeCoaText(coaText, hasValidOpencoa) {
  if (coaText === null || coaText === undefined) return null;
  if (isPlaceholderText(coaText)) return null;
  if (hasValidOpencoa && !COA_ANALYTICAL_RE.test(coaText) && !COA_BLOCKING_RE.test(coaText)) return null;
  return coaText;
}


const CAS_FORMAT_RE = /^(\d{2,7})-(\d{2})-(\d)$/;
const SEAWEED_RE = /\b(?:seaweed|kelp|wakame|nori|dulse|fucus|bladderwrack|spirulina|chlorella|algue[s]?|algen|seetang|bivalve|mussel|oyster|mollusc)\b/i;
const NOTE_RULES = new Set(['eu_2023_915_seaweed_cadmium_3mg_kg_applied', 'no_general_eu_ml_for_arsenic_in_supplements']);
const ANALYTICAL_METHOD_RE = /\bhplc\b|\buhplc\b|\buplc\b|lc-ms|gc-ms|icp-ms|icp-oes|\bnmr\b|\belisa\b|aoac/i;
const ASSAY_WORD_RE = /assay|potency|dosage|gehalt|pureza|purity|content|titre|titolo/i;

function opencoaCasControls(document) {
  if (!document || typeof document !== 'object') return [];
  const known = CORE_RULES.known_cas_to_family ?? {};
  const codes = new Set(opencoaCasChecks(document));
  for (const block of ['assays', 'tests', 'results']) {
    for (const item of (document[block] || [])) {
      if (!item || typeof item !== 'object' || !item.cas_number) continue;
      const families = analyteFamilies(String(item.analyte ?? item.name ?? ''));
      if (families.size === 1) {
        const family = [...families][0];
        const cas = String(item.cas_number).trim();
        if (known[cas] && known[cas] !== family) codes.add('opencoa_cas_analyte_mismatch');
      }
    }
  }
  return [...codes].sort();
}


const CLAIM_DETECTORS = (() => {
  const block = CORE_RULES.claim_detectors || {};
  const compile = (list) => (list || []).map((pattern) => new RegExp(pattern, 'i'));
  return {
    practitioner: compile(block.practitioner_endorsement),
    halo: compile(block.authority_halo),
    exempt: new RegExp((block.disclaimer_exempt || []).join('|') || '(?!x)x', 'gi'),
    health: new RegExp(block.health_claim_words || '(?!x)x', 'i'),
  };
})();

const CLAIM_ANCHORS = ['recommend', 'endors', 'trusted', 'recommand', 'valid', 'empfohlen', 'formulat', 'formul',
  'developed by', 'harvard', 'mit', 'stanford', 'oxford', 'cambridge', 'yale', 'johns hopkins', 'mayo clinic',
  'nobel', 'advisory'];

export function claimSignals(text) {
  const raw = String(text || '');
  const low = raw.toLowerCase();
  if (!CLAIM_ANCHORS.some((anchor) => low.includes(anchor))) {
    return { practitioner_endorsement: false, authority_halo: false, health_claim_words: false };
  }
  const body = raw.replace(CLAIM_DETECTORS.exempt, ' ');
  const practitioner = CLAIM_DETECTORS.practitioner.some((rx) => rx.test(body));
  const halo = CLAIM_DETECTORS.halo.some((rx) => rx.test(body));
  return {
    practitioner_endorsement: practitioner,
    authority_halo: halo,
    health_claim_words: Boolean(practitioner && CLAIM_DETECTORS.health.test(body)),
  };
}

export function evaluateEvidenceReadiness({
  rawSubmission = null,
  labelText = null,
  coaText = null,
  opencoaJson = null,
  dailyServingG = null,
  referenceDate = null,
} = {}) {
  if (opencoaJson && typeof opencoaJson === 'object') opencoaJson = JSON.stringify(opencoaJson);
  if (typeof rawSubmission === 'string' && rawSubmission.trim()) {
    let raw = rawSubmission;
    if (!(typeof opencoaJson === 'string' && opencoaJson.trim())) {
      const found = extractOpencoaObject(raw);
      if (found.json) { opencoaJson = found.json; raw = found.rest; }
    }
    if (referenceDate === null) {
      const match = AUDIT_DATE_RE.exec(raw);
      if (match) referenceDate = match[1];
    }
    if (dailyServingG === null) {
      const match = SERVING_MASS_RE.exec(raw);
      if (match) dailyServingG = Number(match[1].replace(',', '.'));
    }
    raw = raw.replace(new RegExp(AUDIT_DATE_RE.source, 'gi'), '').replace(new RegExp(SERVING_MASS_RE.source, 'gi'), '').trim().replace(/^[\s:=]+|[\s:=]+$/g, '');
    const hasLabel = typeof labelText === 'string' && labelText.trim();
    const hasCoa = typeof coaText === 'string' && coaText.trim();
    if (!hasLabel && !hasCoa) {
      const [splitLabel, splitCoa] = splitLabelAndCoa(raw);
      labelText = splitLabel || null;
      coaText = splitCoa || null;
    } else if (!hasCoa) {
      const [, splitCoa] = splitLabelAndCoa(raw);
      coaText = splitCoa || null;
    } else if (!hasLabel) {
      const [splitLabel] = splitLabelAndCoa(raw);
      labelText = splitLabel || null;
    }
  }
  if (referenceDate === null && typeof labelText === 'string') {
    const match = AUDIT_DATE_RE.exec(labelText);
    if (match) referenceDate = match[1];
  }
  if (referenceDate === null && typeof coaText === 'string') {
    const match = AUDIT_DATE_RE.exec(coaText);
    if (match) referenceDate = match[1];
  }
  if (dailyServingG === null && typeof labelText === 'string') {
    const match = SERVING_MASS_RE.exec(labelText);
    if (match) dailyServingG = Number(match[1].replace(',', '.'));
  }
  const reference = referenceDate ? String(referenceDate) : new Date().toISOString().slice(0, 10);
  const cleanLabel = typeof labelText === 'string' && labelText.trim() ? labelText.trim() : null;
  const cleanCoa = typeof coaText === 'string' && coaText.trim() ? coaText.trim() : null;
  let cleanOpencoa = typeof opencoaJson === 'string' && opencoaJson.trim() ? opencoaJson.trim() : null;
  if (cleanOpencoa !== null && ['', 'null', 'none', 'n/a', 'na'].includes(cleanOpencoa.replace(/^[{]+|}+$/g, '').trim().toLowerCase())) {
    cleanOpencoa = null;
  }

  let label = null;
  if (cleanLabel) {
    const parsed = analyzeLabel(cleanLabel, { referenceDate: reference });
    const engine = (id) => parsed.engines.find((item) => item.id === id) || {};
    const insufficient = parsed.engines.some((item) => item.id === 'syntax' && item.status === 'MISSING');
    label = {
      verdictClass: insufficient ? 'INSUFFICIENT_DATA' : 'COMPLIANT_NO_ANOMALY_DETECTED',
      insufficient,
      fillStatus: engine('fill').status,
      stoichStatus: engine('stoichiometry').status,
      blendStatus: engine('blend').status,
      mgPerCapsule: parsed.meta.mgPerCapsule,
      servingCount: parsed.meta.servingCount,
      format: parsed.meta.format,
      euFlags: parsed.meta.euRegulatoryFlags ?? [],
    };
  }

  let serving = typeof dailyServingG === 'number' && dailyServingG > 0 ? dailyServingG : null;
  if (serving === null && label && !label.insufficient && label.format === 'capsule' && label.mgPerCapsule && label.servingCount) {
    serving = Number(((label.mgPerCapsule * label.servingCount) / 1000).toFixed(3));
  }

  let coa = cleanCoa ? coaVerdicts(cleanCoa, serving, reference, cleanLabel) : null;
  let opencoa = null;
  let opencoaDoc = null;
  let opencoaUnparseable = false;
  let coaSource = cleanCoa;
  if (cleanOpencoa !== null) {
    try {
      opencoaDoc = JSON.parse(cleanOpencoa);
    } catch (error) {
      opencoaDoc = null;
    }
    if (opencoaDoc && (typeof opencoaDoc !== 'object' || Array.isArray(opencoaDoc))) opencoaDoc = null;
    if (opencoaDoc && typeof opencoaDoc === 'object' && !Array.isArray(opencoaDoc)) {
      try {
        opencoa = validateOpenCoa(opencoaDoc);
      } catch (error) {
        opencoa = null;
      }
    }
    if (opencoaDoc === null && opencoa === null) opencoaUnparseable = true;
  }
  {
    const sanitized = sanitizeCoaText(cleanCoa, opencoa !== null);
    if (sanitized !== cleanCoa) {
      coaSource = sanitized;
      coa = sanitized ? coaVerdicts(sanitized, serving, reference, cleanLabel) : null;
    }
  }

  const e0 = [];
  const e1 = [];
  const e2 = [];
  const specs = new Set();
  const missing = new Set();
  const notes = [];
  let euFlagsCount = 0;

  if (label === null) {
    e1.push('no_product_label');
    missing.add('product_label_facts');
  } else {
    if (label.stoichStatus === 'WARN') {
      e0.push('stoichiometry_ceiling_breach');
      specs.add('AP-M03');
      specs.add('AP-M08');
    }
    if (label.fillStatus === 'WARN') {
      e0.push('capsule_overfill');
      specs.add('AP-M02');
    } else if (label.fillStatus === 'INFO') {
      notes.push('capsule_fill_informative_band');
    }
    euFlagsCount = label.euFlags.length;
    for (const flag of label.euFlags) {
      if (flag.status === 'CRITICAL' || flag.status === 'PROBABLE') {
        e0.push(`eu_regulatory_flag:${flag.code}`);
        specs.add('AP-M33');
      } else {
        notes.push(String(flag.code));
      }
    }
    if (label.blendStatus === 'WARN') {
      e1.push('proprietary_blend_opaque');
      specs.add('AP-M01');
      missing.add('declared_ingredient_amounts');
    } else if (label.insufficient) {
      e1.push('label_insufficient');
      missing.add('quantified_label_rows');
      specs.add('AP-M08');
    }
  }

  if (coa !== null) {
    const rules = (coa.checks || []).map((item) => [String(item.rule), String(item.status)]);
    const verdicts = coa.heavyMetalVerdicts || {};
    if (coa.verdictClass === 'PROVEN_ARITHMETIC_ANOMALY') e0.push('coa_proven_arithmetic_anomaly');
    for (const [metal, verdict] of Object.entries(verdicts)) {
      if (verdict === 'EXCEEDS_THRESHOLD') {
        e0.push(`heavy_metal_exceeds:${metal}`);
        specs.add('AP-M05');
      } else if (verdict === 'UNVERIFIABLE_LOQ_TOO_HIGH') {
        e1.push(`heavy_metal_loq_unverifiable:${metal}`);
        specs.add('AP-M05');
      }
    }
    for (const [rule, status] of rules) {
      if (status === 'INFO' && NOTE_RULES.has(rule) && !notes.includes(rule)) notes.push(rule);
      if (rule === 'prop65_madl_exceeded' && !notes.includes('ca_prop65_warning_threshold_exceeded')) notes.push('ca_prop65_warning_threshold_exceeded');
      if (rule === 'speciation_required_inorganic_arsenic') {
        e1.push('speciation_required_inorganic_arsenic');
        specs.add('AP-M05');
        missing.add('inorganic_arsenic_speciation_hplc_icp_ms');
      }
      if (E0_RULES[rule]) {
        e0.push(`coa_rule:${rule}`);
        specs.add(E0_RULES[rule]);
      } else if (status === 'CRITICAL') {
        e0.push(`coa_rule:${rule}`);
        specs.add(/metal|moah|microbiology/.test(rule) ? 'AP-M05' : 'AP-M04');
      }
    }
    const insufficientRules = new Set(rules.filter(([, status]) => status === 'INSUFFICIENT_DATA').map(([rule]) => rule));
    const botanicalOnly = insufficientRules.size === 1 && insufficientRules.has('by_input_botanical_blend_unverifiable');
    if (coa.verdictClass === 'INSUFFICIENT_DATA') {
      if (botanicalOnly) {
        e2.push('by_input_botanical_exception');
        notes.push('botanical_by_input_documented_exception');
        missing.add('separative_potency_assay_hplc');
      } else if (opencoa !== null && coa.scope !== 'raw_material') {
        notes.push('coa_text_insufficient_covered_by_opencoa');
      } else {
        e1.push('coa_insufficient');
        specs.add('AP-M04');
      }
    }
    if (coa.scope === 'raw_material') specs.add('AP-M04');
    const signals = evidenceSignals(coaSource, coa);
    if (!signals.iso17025) {
      e2.push('missing_iso_17025_scope');
      missing.add('iso_17025_scope');
    }
    if (!signals.lot) {
      e2.push('missing_finished_lot');
      missing.add('finished_lot_identifier');
    }
    if (!signals.date) {
      e2.push('missing_analysis_date');
      missing.add('analysis_date');
    }
    if (signals.rules.includes('by_input_on_assayable_molecule')) {
      e2.push('by_input_on_small_molecule');
      missing.add('separative_potency_assay_hplc');
    } else if (signals.rules.includes('by_input_declared')) {
      e2.push('by_input_botanical_exception');
      notes.push('botanical_by_input_documented_exception');
      missing.add('separative_potency_assay_hplc');
    } else if (!signals.separative || (signals.nonSeparative && !signals.separative)) {
      e2.push('missing_separative_potency_assay');
      missing.add('separative_potency_assay_hplc');
    }
    const values = Object.values(verdicts);
    if (values.length === 0 || !values.includes('COMPLIANCE_VERIFIABLE')) {
      if (!values.includes('EXCEEDS_THRESHOLD') && !values.includes('UNVERIFIABLE_LOQ_TOO_HIGH')) {
        e2.push('no_heavy_metal_verdict');
        missing.add('heavy_metal_results');
      }
    } else if (serving === null) {
      e2.push('serving_mass_missing_for_exposure');
      missing.add('daily_serving_mass_for_ug_day_exposure');
    }
  } else if (opencoaDoc !== null && typeof opencoaDoc === 'object') {
    const ocLab = (opencoaDoc.laboratory && typeof opencoaDoc.laboratory === 'object') ? opencoaDoc.laboratory : {};
    const ocProduct = (opencoaDoc.product && typeof opencoaDoc.product === 'object') ? opencoaDoc.product : {};
    if (!(ocLab.iso_17025_certificate_number || ocLab.accreditation_body)) {
      e2.push('missing_iso_17025_scope');
      missing.add('iso_17025_scope');
    }
    if (!(ocProduct.batch_number || opencoaDoc.document_id)) {
      e2.push('missing_finished_lot');
      missing.add('finished_lot_identifier');
    }
    if (!(ocLab.analysis_date || opencoaDoc.issued_at)) {
      e2.push('missing_analysis_date');
      missing.add('analysis_date');
    }
  } else if (opencoa === null && !opencoaUnparseable) {
    e2.push('no_analytical_evidence');
    missing.add('finished_product_iso17025_coa');
  }

  if (opencoaUnparseable) {
    e1.push('opencoa_unparseable');
    missing.add('valid_opencoa_document');
  } else if (opencoa !== null) {
    const checks = opencoa.checks || [];
    const substantive = checks.some(
      (item) => (item.status === 'FAIL' || item.status === 'CRITICAL') && !OPENCOA_NON_SUBSTANTIVE.has(String(item.id)),
    );
    if (substantive) {
      e0.push('opencoa_proven_violation');
      specs.add('AP-M04');
    } else if (checks.some(
      (item) => (item.status === 'FAIL' || item.status === 'WARN' || item.status === 'CRITICAL')
        && ['required', 'assay', 'loq'].includes(String(item.id)),
    )) {
      e2.push('opencoa_incomplete');
      missing.add('valid_opencoa_document');
    }
    for (const code of opencoaCasControls(opencoaDoc)) {
      e0.push('opencoa_cas_control');
      specs.add('AP-M04');
      if (!notes.includes(code)) notes.push(code);
    }
  }

  if (label !== null) {
    for (const note of efsaUlNotes(cleanLabel)) if (!notes.includes(note)) notes.push(note);
  }

  if (opencoaDoc && typeof opencoaDoc === 'object') {
    for (const assay of (opencoaDoc.assays || [])) {
      if (!assay || typeof assay !== 'object') continue;
      const claim = Number(assay.label_claim);
      const measured = Number(assay.measured_value);
      if (Number.isFinite(claim) && Number.isFinite(measured) && claim > 0 && measured < 0.80 * claim) {
        e0.push('coa_potency_below_label_claim');
        specs.add('AP-M04');
        break;
      }
    }
    if (label !== null) {
      for (const assay of (opencoaDoc.assays || [])) {
        if (!assay || typeof assay !== 'object') continue;
        const families = analyteFamilies(String(assay.analyte || ''));
        const claim = Number(assay.label_claim);
        if (families.size !== 1 || !Number.isFinite(claim)) continue;
        const family = [...families][0];
        const labelMg = labelDoseForFamily(cleanLabel, family, String(assay.analyte || ''));
        if (labelMg === null || labelMg <= 0) continue;
        const unit = String(assay.unit || 'mg').toLowerCase();
        const factor = (unit.includes('ug') || unit.includes('\u00b5g') || unit.startsWith('\u03bc')) ? 0.001 : 1;
        const claimMg = claim * factor;
        const measured = Number(assay.measured_value);
        const measuredMg = Number.isFinite(measured) ? measured * factor : null;
        if (Math.abs(claimMg - labelMg) / labelMg > 0.20 || (measuredMg !== null && measuredMg < 0.80 * labelMg)) {
          e0.push('coa_label_potency_mismatch');
          specs.add('AP-M04');
          break;
        }
      }
    }
  }

  if (opencoaDoc && typeof opencoaDoc === 'object') {
    for (const assay of (opencoaDoc.assays || [])) {
      if (assay && typeof assay === 'object' && typeof assay.measured_value === 'number' && !String(assay.method || '').trim()) {
        e2.push('missing_analytical_method');
        missing.add('analytical_method');
        break;
      }
    }
  }
  if (coa !== null && typeof coaSource === 'string') {
    for (const line of coaSource.split('\n')) {
      if (/(?<!\d)\d{1,5}(?:[.,]\d+)?\s*%/.test(line) && ASSAY_WORD_RE.test(line) && !ANALYTICAL_METHOD_RE.test(line)) {
        e2.push('missing_analytical_method');
        missing.add('analytical_method');
        break;
      }
    }
  }

  let certFamilies = new Set();
  if (label !== null && (coaSource || opencoaDoc !== null)) {
    certFamilies = certificateAnalyteFamilies(coaSource, opencoaDoc);
    const labelFamilies = analyteFamilies(cleanLabel || '');
    const shared = [...certFamilies].some((family) => labelFamilies.has(family));
    if (certFamilies.size > 0 && !shared) {
      e0.push('coa_label_analyte_mismatch');
      specs.add('AP-M04');
    }
  }
  if (label !== null && (coa !== null || opencoaDoc !== null)) {
    const declared = extractQuantifiedLabelFamilies(cleanLabel);
    const uncovered = [...declared].filter((family) => !certFamilies.has(family)).sort();
    if (declared.size >= 2 && certFamilies.size > 0 && uncovered.length > 0) {
      e2.push('declared_actives_partial_assay');
      missing.add('complete_declared_actives_potency_assay');
      notes.push(`uncovered_declared_actives:${uncovered.join(',')}`);
    }
  }

  const claimSource = [rawSubmission, cleanLabel, cleanCoa].filter(Boolean).join('\n');
  const claimHits = claimSignals(claimSource);
  const claimHit = Boolean(claimHits.practitioner_endorsement && claimHits.health_claim_words);
  if (claimHit) {
    e0.push('eu_1924_2006_art12c_practitioner_endorsement');
    specs.add('AP-M24');
  }
  if (claimHits.authority_halo || (claimHits.practitioner_endorsement && !claimHit)) {
    if (!notes.includes('authority_halo_unverified')) notes.push('authority_halo_unverified');
  }

  const tiers = new Set();
  if (claimHit) tiers.add('binding_eu_law');
  if (notes.includes('efsa_ul_exceedance_advisory')) tiers.add('scientific_efsa_ul');
  if (label !== null) {
    const calcLabel = label.calculations || {};
    if ((calcLabel.stoichiometry || []).some((item) => String(item.status) === 'WARN')) tiers.add('pharmacopoeial_technical');
    if ((calcLabel.capsuleFill || {}).status === 'WARN' || (calcLabel.capsule_fill || {}).status === 'WARN') tiers.add('pharmacopoeial_technical');
    for (const flag of (calcLabel.euRegulatoryFlags || calcLabel.eu_regulatory_flags || [])) {
      if (['CRITICAL', 'PROBABLE'].includes(String(flag.status))) tiers.add('binding_eu_law');
    }
  }
  if (coa !== null) {
    for (const [metal, verdict] of Object.entries(coa.heavyMetalVerdicts || {})) {
      if (verdict === 'EXCEEDS_THRESHOLD' && metal === 'arsenic') tiers.add('pharmacopoeial_technical');
      else if (verdict === 'UNVERIFIABLE_LOQ_TOO_HIGH') tiers.add('pharmacopoeial_technical');
    }
    for (const [rule, status] of (coa.checks || []).map((item) => [String(item.rule), String(item.status)])) {
      if (status === 'CRITICAL' && rule.startsWith('moah')) tiers.add('binding_eu_law');
      if (rule === 'eu_2023_915_metal_ml_exceeded') tiers.add('binding_eu_law');
      if (rule === 'prop65_madl_exceeded') tiers.add('state_or_private_threshold');
      if (['usp_2232_exceeded', 'microbiology_above_ph_eur_5_1_4', 'by_input_on_contaminant', 'speciation_required_inorganic_arsenic'].includes(rule)) {
        tiers.add('pharmacopoeial_technical');
      }
      if (rule === 'eu_2023_915_seaweed_cadmium_3mg_kg_applied') tiers.add('binding_eu_law');
    }
  }
  if (opencoa !== null) {
    for (const item of (opencoa.checks || [])) {
      if (!['FAIL', 'CRITICAL'].includes(String(item.status))) continue;
      const id = String(item.id);
      if (OPENCOA_NON_SUBSTANTIVE.has(id)) continue;
      if (id.startsWith('opencoa_cas') || id.includes('by_input') || id.includes('loq') || id.includes('method')) tiers.add('pharmacopoeial_technical');
      else tiers.add('binding_eu_law');
    }
  }

  let level = 'E3_DOCUMENTARY_VERIFIED';
  if (e0.length > 0) level = 'E0_ANOMALY_FLAGGED';
  else if (e1.length > 0) level = 'E1_INSUFFICIENT_EVIDENCE';
  else if (e2.length > 0) level = 'E2_PARTIALLY_DOCUMENTED';
  if (level === 'E3_DOCUMENTARY_VERIFIED') missing.clear();

  const guidance = level === 'E3_DOCUMENTARY_VERIFIED' && opencoa !== null ? GUIDANCE[level] + OPENCOA_SUFFIX : GUIDANCE[level];
  const coaAnalysisDateValue = coa !== null ? (evidenceSignals(cleanCoa, coa).analysisDate
      || (opencoaDoc && opencoaDoc.laboratory && opencoaDoc.laboratory.analysis_date)
      || (opencoaDoc && opencoaDoc.issued_at ? String(opencoaDoc.issued_at).slice(0, 10) : null))
    : ((opencoaDoc && opencoaDoc.laboratory && opencoaDoc.laboratory.analysis_date)
      || (opencoaDoc && opencoaDoc.issued_at ? String(opencoaDoc.issued_at).slice(0, 10) : null));
  const certificateBasis = (coa !== null && opencoa !== null) ? 'text_and_opencoa'
    : opencoa !== null ? 'opencoa_v1_structured_iso17025_coa'
    : (coa !== null && evidenceSignals(cleanCoa, coa).iso17025) ? 'text_iso17025_coa'
    : (coa !== null || opencoaUnparseable || opencoaDoc !== null) ? 'incomplete_certificate'
    : 'none';

  return {
    evidence_level: level,
    ai_guidance: guidance,
    anomaly_detected: level === 'E0_ANOMALY_FLAGGED',
    blocking_opacity: level === 'E1_INSUFFICIENT_EVIDENCE',
    all_documentary_checks_passed: level === 'E3_DOCUMENTARY_VERIFIED',
    triggered_specs: sortedUnique(specs),
    missing_artifacts: sortedUnique(missing),
    advisory_notes: sortedUnique(notes),
    epistemic_limits: EVIDENCE_EPISTEMIC_LIMIT,
    summary: {
      certificate_basis: certificateBasis,
      authority_tiers_triggered: [...tiers].sort(),
      label_status: label ? label.verdictClass : 'not_provided',
      coa_status: coa ? coa.verdictClass : 'not_provided',
      opencoa_status: opencoa ? String(opencoa.overall) : opencoaUnparseable ? 'unparseable' : 'not_provided',
      eu_flags_count: euFlagsCount,
      daily_serving_g_used: serving,
      reference_date: reference,
      analysis_date: coaAnalysisDateValue,
    },
  };
}
