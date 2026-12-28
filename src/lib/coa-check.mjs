/**
 * Deterministic analysis engine for /coa-check (PDF certificate inspector).
 * Pure functions: no network, no DOM, no pdf.js dependency. Receives the extracted
 * metadata + text layer and returns neutral statuses only: PASS, INFO, WARN, MISSING.
 */

import { CORE_RULES } from '../data/core/core-tables.mjs';

const COA_RULES = (CORE_RULES ?? {}).coa_markers ?? {};
const COA_METAL_ALIASES = COA_RULES.metals ?? {
  lead: ['lead', 'pb', 'plomb', 'blei'],
  cadmium: ['cadmium', 'cd', 'kadmium'],
  mercury: ['mercury', 'hg', 'mercure', 'quecksilber'],
  arsenic: ['arsenic', 'as', 'arsen'],
};
const coaRegex = (labels, flags = false, boundaries = false) =>
  new RegExp(
    `${boundaries ? '\\b(?:' : ''}${labels.map((label) => String(label).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')}${boundaries ? ')\\b' : ''}`,
    flags ? 'i' : '',
  );
const COA_MOAH_RE = coaRegex(COA_RULES.moah_labels ?? ['moah'], true);
const COA_RAW_RE = coaRegex(COA_RULES.raw_material_labels ?? ['raw material'], true);
const COA_SPECIATION_ABSENT_RE = coaRegex(COA_RULES.speciation_absent ?? ['not speciated'], true);
const COA_PROP65 = COA_RULES.prop65_madl_ug_per_day ?? { lead: 0.5, cadmium: 4.1, arsenic: 10.0, mercury: 0.3 };
const COA_USP = COA_RULES.usp_2232_pde_ug_per_day ?? { lead: 5.0, cadmium: 5.0, arsenic: 15.0, mercury: 15.0 };
const COA_EU_CAPS = COA_RULES.eu_2023_915_mg_per_kg ?? { lead: 3.0, cadmium: 1.0, mercury: 0.1 };
const COA_MOAH_CAPS = COA_RULES.moah_max_mg_per_kg ?? { '2027-01-01': 10.0, '2030-01-01': 5.0 };
const COA_PH_EUR = COA_RULES.ph_eur_5_1_4_cfu_per_g ?? { total_aerobic: 10000, yeast_mould: 100 };
const COA_LOQ_ROOM = Number(COA_RULES.loq_verifiable_mg_per_kg ?? 0.1);
const COA_BLEND_PCT_MIN = Number(COA_RULES.by_input_blend_min_percentages ?? 2);
const COA_MICRO_LABELS = COA_RULES.microbiology_labels ?? {
  total_aerobic: ['total aerobic', 'tvc', 'tamc', 'aerobic plate', 'aérobic', 'aerobe'],
  yeast_mould: ['yeast', 'mould', 'mold', 'levure', 'moisissure', 'hefe', 'schimmel'],
};
const COA_CONTAMINANT_LABELS = COA_RULES.contaminant_labels ?? ['lead', 'cadmium', 'arsenic', 'mercury', 'metal', 'contaminant', 'moah', 'mosh', 'pah', 'pesticide', 'dioxin'];
const COA_AEROBIC_RE = coaRegex(COA_MICRO_LABELS.total_aerobic ?? ['total aerobic'], true, true);
const COA_YEAST_RE = coaRegex(COA_MICRO_LABELS.yeast_mould ?? ['yeast'], true, true);

const EDITING_TOOLS = [
  'Adobe Photoshop',
  'Adobe Illustrator',
  'Illustrator',
  'Canva',
  'InDesign',
  'Figma',
  'Smallpdf',
  'iLovePDF',
  'Sejda',
  'PDFescape',
  'Preview',
  'Microsoft Word',
  'Google Docs',
];

const ACCREDITATION_BODIES = [
  'COFRAC',
  'DAkkS',
  'UKAS',
  'ANAB',
  'A2LA',
  'IAS',
  'ACCREDIA',
  'ENAC',
  'RvA',
  'SAS',
  'SCC',
  'BELAC',
  'ILAC-MRA',
];

const METALS = [
  { key: 'lead', label: 'Lead (Pb)', pattern: /\blead\b|\bPb\b/i },
  { key: 'cadmium', label: 'Cadmium (Cd)', pattern: /\bcadmium\b|\bCd\b/i },
  { key: 'mercury', label: 'Mercury (Hg)', pattern: /\bmercury\b|\bHg\b/i },
  { key: 'arsenic', label: 'Arsenic (As)', pattern: /\barsenic\b|\bAs\b/i },
];

const MICROBIOLOGY = [
  { label: 'TAMC', pattern: /TAMC|total aerobic microbial|total plate count/i },
  { label: 'TYMC', pattern: /TYMC|total yeast|yeast|mold/i },
  { label: 'E. coli', pattern: /E\.?\s?coli/i },
  { label: 'Salmonella', pattern: /salmonella/i },
  { label: 'Staphylococcus', pattern: /staphylococcus/i },
  { label: 'Pharmacopoeial reference', pattern: /Eur\.?\s?Ph\.?|European Pharmacopoeia|USP\s*<2021>|USP\s*2021/i },
];

/** Parse a PDF date string such as D:20261201090000Z (and ISO 8601) into a UTC Date, or null. */
export function parsePdfDate(value) {
  if (!value || typeof value !== 'string') return null;
  const pdf = /^D:(\d{4})(\d{2})?(\d{2})?(\d{2})?(\d{2})?(\d{2})?/.exec(value.trim());
  if (pdf) {
    const [, y, mo = '01', d = '01', h = '00', mi = '00', s = '00'] = pdf;
    const date = new Date(Date.UTC(Number(y), Number(mo) - 1, Number(d), Number(h), Number(mi), Number(s)));
    return Number.isNaN(date.getTime()) ? null : date;
  }
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function monthsBetween(from, to) {
  return (to.getTime() - from.getTime()) / (1000 * 60 * 60 * 24 * 30.4375);
}

function pushCheck(checks, check) {
  checks.push(check);
}

/**
 * Analyse an extracted PDF certificate.
 * @param {object} input
 * @param {Record<string, unknown>} [input.metadata]  PDF Info dictionary (Creator, Producer, CreationDate, ModDate, ...)
 * @param {string} [input.text]                        Concatenated text layer of all pages
 * @param {number} [input.pageCount]
 * @param {number} [input.sizeBytes]
 * @param {string} [input.sha256]                      Lowercase hex SHA-256 of the file
 * @param {number|Date} [input.now]                    Reference instant for report-age arithmetic
 */
const COA_UNIT_MG_KG = {
  'mg/kg': 1, ppm: 1, 'µg/g': 1, 'μg/g': 1, 'ug/g': 1,
  'µg/kg': 0.001, 'μg/kg': 0.001, 'ug/kg': 0.001, ppb: 0.001, 'ng/g': 0.001,
};
const COA_EU_LIMITS = { lead: 3.0, cadmium: 1.0, mercury: 0.1, arsenic: 3.0 };
const COA_USP_PDE = { lead: 5.0, cadmium: 5.0, arsenic: 15.0, mercury: 15.0 };
const COA_MOAH_LEGAL = 10.0;
const COA_VALUE_RE = /(?<!\d)(\d{1,7}(?:[.,]\d{1,6})?)\s*(mg\s*\/\s*kg|ppm|µg\s*\/\s*kg|μg\s*\/\s*kg|ug\s*\/\s*kg|ppb|ng\s*\/\s*g|µg\s*\/\s*g|μg\s*\/\s*g|ug\s*\/\s*g)/i;
const COA_LOQ_RE = /(?:LOQ|LOD|RL|reporting limit|quantification|below reporting limit)[^0-9]{0,20}(\d{1,7}(?:[.,]\d{1,6})?)\s*(mg\s*\/\s*kg|ppm|µg\s*\/\s*g|μg\s*\/\s*g|ug\s*\/\s*g)/i;
const COA_CENSORED_RE = /(?<![0-9])<\s*\d|\bND\b|\bBRL\b|<\s*RL\b|<\s*LOQ\b|<\s*DL\b|not detected|below reporting limit|below the reporting limit/i;
const COA_METAL_RES = Object.entries(COA_METAL_ALIASES).map(([metal, aliases]) => [metal, coaRegex(aliases, true, true)]);
const COA_MADL_RE = /(?:prop\s*65|madl)[^\n]{0,40}?\b(lead|cadmium|arsenic|mercury|pb|cd|as|hg)\b[^\n]{0,12}?(\d{1,6}(?:[.,]\d{1,3})?)\s*(?:µg|μg|ug)\s*\/\s*day/i;
const COA_MOAH_LIMIT_RE = /limit\s*(?:of\s*)?(\d{1,4}(?:[.,]\d{1,2})?)\s*mg\s*\/\s*kg/i;
const COA_BY_INPUT_RE = /by[\s-]+input|confirmed by input|formulated|theoretical/i;
const COA_SMALL_RE = /nmn|nicotinamide|riboside|vitamin|\bb\s*12\b|\bb\s*6\b|folate|coenzyme|\bq10\b|\bpqq\b|zinc|magnesium|selen|\biron\b|calcium|copper|manganese|chromium|iodine|biotin|thiamin|riboflavin|niacin|pantothenic|cobalamin|ascorbic|ergothioneine|spermidine|citicoline|melatonin|tryptophan|theanine/i;
const COA_CONTAMINANT_RE = coaRegex(COA_CONTAMINANT_LABELS, true, true);
const COA_METHOD_RE = /\bhplc\b|\buhplc\b|\buplc\b|lc-ms|gc-ms|icp-ms|icp-oes|\bnmr\b|\belisa\b|aoac|ph\.\s*eur/i;
const COA_SERVING_RE = /daily serving\s*(\d{1,5}(?:[.,]\d{1,2})?)\s*g\b/i;
const COA_SCI_RE = /(?<!\d)(\d{1,4}(?:[.,]\d{1,6})?)\s*(?:[eE]\s*([+-]?\d{1,2})|[x×*]\s*10\s*\^?\s*([+-]?\d{1,2})|10\s*\^\s*([+-]?\d{1,2}))/gi;
const COA_SPEC_RE = /specification\s*<\s*(\d{1,4}(?:[.,]\d{1,6})?)\s*(?:e\s*([+-]?\d{1,3})|10\s*\^\s*([+-]?\d{1,3}))?/i;

const coaNum = (value) => Number(String(value).replace(',', '.'));
const coaUnitFactor = (unit) => COA_UNIT_MG_KG[String(unit).replace(/\s+/g, '').toLowerCase()] ?? 1;
const coaSci = (match) => {
  const mantissa = coaNum(match[1]);
  const exponent = Number(match[2] ?? match[3] ?? match[4] ?? 0);
  return mantissa * 10 ** exponent;
};

/**
 * Certificate-of-analysis verdicts shared with the Python parser (AP-M04, AP-M05, AP-M12, AP-M13, AP-M17).
 * Three strict heavy-metal verdicts: COMPLIANCE_VERIFIABLE, UNVERIFIABLE_LOQ_TOO_HIGH, EXCEEDS_THRESHOLD.
 */
export function coaVerdicts(rawText, dailyServingG = null, referenceDate = null, productContext = null) {
  const reference = referenceDate ? String(referenceDate) : new Date().toISOString().slice(0, 10);
  const text = String(rawText ?? '');
  const checks = [];
  const heavyMetalVerdicts = {};
  const loqUnverifiable = [];
  if (!text.trim()) {
    return { status: 'INVALID', verdictClass: 'INSUFFICIENT_DATA', heavyMetalVerdicts, loqVerifiable: true, checks, dailyServingG: null };
  }
  const lines = text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  const seaweedContext = /\b(?:seaweed|kelp|wakame|nori|dulse|fucus|bladderwrack|spirulina|chlorella|algue[s]?|algen|seetang|bivalve|mussel|oyster|mollusc)\b/i.test(String(productContext ?? '') + '\n' + text);
  const inorganicArsenic = /inorganic\s+arsenic|\biAs\b|arsenic\s+inorganique|anorganische[s]?\s+arsen/i.test(text);
  let arsenicLowNote = false;
  const lowText = text.toLowerCase();
  let proven = false;
  let insufficient = false;
  let warns = 0;
  let loqVerifiable = true;

  const serving = typeof dailyServingG === 'number' && dailyServingG > 0
    ? dailyServingG
    : (COA_SERVING_RE.exec(text) ? coaNum(COA_SERVING_RE.exec(text)[1]) : null);

  const madl = {};
  for (const match of text.matchAll(new RegExp(COA_MADL_RE.source, 'gi'))) {
    const key = { pb: 'lead', cd: 'cadmium', as: 'arsenic', hg: 'mercury' }[match[1].toLowerCase()] ?? match[1].toLowerCase();
    madl[key] = coaNum(match[2]);
  }

  const scope = COA_RAW_RE.test(lowText) ? 'raw_material' : 'finished_product';
  if (scope === 'raw_material') {
    insufficient = true;
    checks.push({ rule: 'raw_material_not_finished_product', status: 'INSUFFICIENT_DATA' });
    checks.push({ rule: 'RAW_MATERIAL_ONLY', status: 'INSUFFICIENT_DATA' });
  }

  for (const line of lines) {
    const low = line.toLowerCase();
    if (COA_BY_INPUT_RE.test(low)) {
      if (COA_CONTAMINANT_RE.test(low)) {
        proven = true;
        checks.push({ rule: 'by_input_on_contaminant', status: 'CRITICAL' });
      } else {
        const percents = [...low.matchAll(/(?<![0-9])(\d{1,3}(?:[.,]\d{1,2})?)\s*%/g)].map((m) => m[1]);
        if (percents.length >= COA_BLEND_PCT_MIN) {
          insufficient = true;
          checks.push({ rule: 'by_input_botanical_blend_unverifiable', status: 'INSUFFICIENT_DATA' });
          continue;
        }
        const percent = /(?<![0-9])(\d{1,3}(?:[.,]\d{1,2})?)\s*%/.exec(low);
        const carrier = low.includes('on carrier') || (percent !== null && coaNum(percent[1]) <= 1.0);
        if (COA_SMALL_RE.test(low) && !carrier && !COA_METHOD_RE.test(text)) {
          warns += 1;
          checks.push({ rule: 'by_input_on_assayable_molecule', status: 'WARN' });
        } else {
          checks.push({ rule: 'by_input_declared', status: 'INFO' });
        }
      }
    }
    if ((low.includes('nmn')) && /uv[\s/-]?vis|spectrophotometric/i.test(low) && !/\bhplc\b|lc-ms|uhplc/i.test(low)) {
      warns += 1;
      checks.push({ rule: 'uv_vis_only_on_beta_nmn', status: 'WARN' });
    }
    if (low.includes('995.16') && /mushroom|fung|champignon|pilz|yeast|β-glucan/i.test(low)) {
      checks.push({ rule: 'aoac_995_16_scope_note', status: 'INFO' });
    }
    if (/ph\.\s*eur|5\.1\.4/i.test(low)) {
      checks.push({ rule: 'ph_eur_5_1_4_pharmacopoeia_reference', status: 'INFO' });
    }
    if (/cfu\s*\/\s*g|ufc\s*\/\s*g|kbe\s*\/\s*g/i.test(low)) {
      const head = low.split('specification')[0];
      const counts = [...head.matchAll(new RegExp(COA_SCI_RE.source, 'gi'))].map(coaSci);
      const spec = COA_SPEC_RE.exec(low);
      if (counts.length > 0 && spec) {
        const limit = spec[2] || spec[3] ? coaNum(spec[1]) * 10 ** Number(spec[2] ?? spec[3]) : coaNum(spec[1]);
        if (Math.max(...counts) > limit) {
          proven = true;
          checks.push({ rule: 'microbiology_count_above_specification', status: 'CRITICAL' });
        }
      } else if (counts.length > 0) {
        let ceiling = null;
        if (COA_AEROBIC_RE.test(low)) ceiling = Number(COA_PH_EUR.total_aerobic ?? 10000);
        else if (COA_YEAST_RE.test(low)) ceiling = Number(COA_PH_EUR.yeast_mould ?? 100);
        if (ceiling !== null && Math.max(...counts) > ceiling) {
          proven = true;
          checks.push({ rule: 'microbiology_above_ph_eur_5_1_4', status: 'CRITICAL' });
        }
      }
    }
    if (COA_MOAH_RE.test(low)) {
      const valueMatch = COA_VALUE_RE.exec(line);
      const stated = COA_MOAH_LIMIT_RE.exec(line);
      const statedValue = stated ? coaNum(stated[1]) : null;
      const moahDates = Object.keys(COA_MOAH_CAPS).sort();
      const moahApplicable = moahDates.filter((date) => date <= reference);
      const moahLegal = moahApplicable.length > 0 ? Number(COA_MOAH_CAPS[moahApplicable[moahApplicable.length - 1]]) : null;
      if (moahLegal === null) {
        checks.push({ rule: 'moah_limit_not_yet_applicable', status: 'INFO' });
        continue;
      }
      const valueMg = valueMatch ? coaNum(valueMatch[1]) * coaUnitFactor(valueMatch[2]) : null;
      if (statedValue !== null && Math.abs(statedValue - moahLegal) > 0.05) {
        proven = true;
        checks.push({ rule: 'moah_limit_misstated', status: 'CRITICAL' });
      } else if (valueMg !== null && valueMg > moahLegal) {
        proven = true;
        checks.push({ rule: 'moah_above_maximum_level', status: 'CRITICAL' });
      } else {
        checks.push({ rule: 'moah_within_maximum_level', status: 'PASS' });
      }
    }
    const VERDICT_RANK = { COMPLIANCE_VERIFIABLE: 1, UNVERIFIABLE_LOQ_TOO_HIGH: 2, EXCEEDS_THRESHOLD: 3 };
  const metalBest = new Map();
  const recordMetal = (metal, verdict, value) => {
    const rank = VERDICT_RANK[verdict] || 0;
    const numeric = typeof value === 'number' && Number.isFinite(value) ? value : 0;
    const previous = metalBest.get(metal);
    if (!previous || rank > previous.rank || (rank === previous.rank && numeric > previous.value)) {
      metalBest.set(metal, { rank, value: numeric });
      heavyMetalVerdicts[metal] = verdict;
    }
  };

  for (const [metal, pattern] of COA_METAL_RES) {
      if (!pattern.test(low)) continue;
      if (low.includes('prop 65') || low.includes('madl')) continue;
      const specMatch = /spec(?:ification)?\b[^<\n]{0,24}<\s*[0-9]/.exec(low);
      if (specMatch && !COA_CENSORED_RE.test(low.slice(0, specMatch.index)) && !COA_VALUE_RE.test(low.slice(0, specMatch.index))) {
        continue;
      }
      const valueMatch = COA_VALUE_RE.exec(line);
      const loqMatch = COA_LOQ_RE.exec(line);
      const censored = COA_CENSORED_RE.test(line);
      let concentration = valueMatch ? coaNum(valueMatch[1]) * coaUnitFactor(valueMatch[2]) : null;
      let loq = loqMatch ? coaNum(loqMatch[1]) * coaUnitFactor(loqMatch[2]) : null;
      if (censored) {
        if (loq === null && concentration !== null) loq = concentration;
        if (loq === null || loq > COA_LOQ_ROOM) {
          recordMetal(metal, 'UNVERIFIABLE_LOQ_TOO_HIGH', concentration);
          loqVerifiable = false;
          loqUnverifiable.push(metal);
          insufficient = true;
        } else {
          recordMetal(metal, 'COMPLIANCE_VERIFIABLE', concentration);
        }
      } else if (concentration !== null) {
        const limit = metal === 'arsenic' ? undefined
          : ((metal === 'cadmium' && seaweedContext) ? 3.0 : (COA_EU_CAPS[metal] ?? COA_EU_LIMITS[metal]));
        if (limit !== undefined && concentration > limit) {
          recordMetal(metal, 'EXCEEDS_THRESHOLD', concentration);
          proven = true;
          checks.push({ rule: 'eu_2023_915_metal_ml_exceeded', status: 'CRITICAL' });
        } else {
          recordMetal(metal, 'COMPLIANCE_VERIFIABLE', concentration);
          if (metal === 'cadmium' && seaweedContext && concentration > 1.0) {
            checks.push({ rule: 'eu_2023_915_seaweed_cadmium_3mg_kg_applied', status: 'INFO' });
          }
        }
        if (metal === 'arsenic' && !inorganicArsenic) {
          const uspLimit = COA_USP.arsenic ?? COA_USP_PDE.arsenic;
          if (serving && uspLimit !== undefined && concentration * serving > uspLimit) {
            insufficient = true;
            checks.push({ rule: 'speciation_required_inorganic_arsenic', status: 'INSUFFICIENT_DATA' });
          } else if (!arsenicLowNote) {
            arsenicLowNote = true;
            checks.push({ rule: 'no_general_eu_ml_for_arsenic_in_supplements', status: 'INFO' });
          }
        } else if (serving) {
          const exposure = concentration * serving;
          const madlValue = madl[metal] !== undefined ? madl[metal] : COA_PROP65[metal];
          const prop65Hit = madlValue !== undefined && exposure > madlValue;
          const usp = COA_USP[metal] ?? COA_USP_PDE[metal];
          const uspHit = usp !== undefined && exposure > usp;
          if (uspHit) {
            recordMetal(metal, 'EXCEEDS_THRESHOLD', exposure);
            proven = true;
            checks.push({ rule: 'usp_2232_exceeded', status: 'CRITICAL' });
          }
          if (prop65Hit) {
            // California Prop 65 MADL is a warning threshold, never an E0 anomaly by itself
            checks.push({ rule: 'prop65_madl_exceeded', status: 'INFO' });
          }
        }
      }
      concentration = null;
      loq = null;
    }
  }

  if (heavyMetalVerdicts.arsenic === 'EXCEEDS_THRESHOLD' && !inorganicArsenic) {
    insufficient = true;
    checks.push({ rule: 'speciation_required_inorganic_arsenic', status: 'INSUFFICIENT_DATA' });
  }
  if (!/17025|ilac/i.test(text)) checks.push({ rule: 'iso_17025_scope_not_stated', status: 'INFO' });

  let verdictClass = 'COMPLIANT_NO_ANOMALY_DETECTED';
  let status = 'PASS';
  if (proven) {
    verdictClass = 'PROVEN_ARITHMETIC_ANOMALY';
    status = 'WARN';
  } else if (insufficient) {
    verdictClass = 'INSUFFICIENT_DATA';
    status = 'INSUFFICIENT_DATA';
  } else if (warns > 0) {
    verdictClass = 'PROBABLE_ANOMALY';
    status = 'WARN';
  }
  const seen = new Set();
  const compact = [];
  for (const check of checks) {
    const key = `${check.rule}:${check.status}`;
    if (seen.has(key)) continue;
    seen.add(key);
    compact.push(check);
  }
  const result = { status, verdictClass, scope, loqVerifiable, heavyMetalVerdicts, checks: compact, dailyServingG: serving };
  if (loqUnverifiable.length > 0) result.loqUnverifiableMetals = loqUnverifiable;
  return result;
}

export function analyzeCoa(input) {
  const metadata = input.metadata ?? {};
  const text = String(input.text ?? '');
  const pageCount = Number(input.pageCount ?? 0);
  const sizeBytes = Number(input.sizeBytes ?? 0);
  const sha256 = String(input.sha256 ?? '');
  const now = input.now instanceof Date ? input.now : new Date(input.now ?? Date.now());

  const checks = [];
  const compact = text.replace(/\s+/g, ' ').trim();
  const hasTextLayer = compact.length >= 40;
  const noText = !hasTextLayer;

  // 1 · Cryptographic fingerprint and file integrity
  pushCheck(checks, {
    id: 'sha256',
    family: 'Integrity',
    label: 'SHA-256 fingerprint',
    status: sha256 ? 'PASS' : 'INFO',
    detail: sha256
      ? `SHA-256 computed locally: ${sha256}`
      : 'SHA-256 could not be computed for this file.',
  });

  pushCheck(checks, {
    id: 'text_layer',
    family: 'Integrity',
    label: 'Embedded text layer',
    status: hasTextLayer ? 'PASS' : 'WARN',
    detail: hasTextLayer
      ? `Text layer extracted: ${compact.length} characters over ${pageCount} page(s).`
      : 'Image-only PDF detected — no embedded text layer; automated keyword checks skipped.',
  });

  const skipped = (id, family, label) => ({
    id,
    family,
    label,
    status: 'INFO',
    detail: 'Skipped: no embedded text layer in this PDF.',
  });

  // 2 · PDF metadata and post-issuance editing trace
  const creator = String(metadata.Creator ?? '');
  const producer = String(metadata.Producer ?? '');
  const toolHits = EDITING_TOOLS.filter((tool) => {
    const needle = tool.toLowerCase();
    return creator.toLowerCase().includes(needle) || producer.toLowerCase().includes(needle);
  });
  const creation = parsePdfDate(String(metadata.CreationDate ?? ''));
  const modification = parsePdfDate(String(metadata.ModDate ?? ''));
  const deltaHours = creation && modification ? (modification.getTime() - creation.getTime()) / 3600000 : null;
  const deltaDays = deltaHours === null ? null : Math.round((deltaHours / 24) * 10) / 10;

  if (toolHits.length > 0) {
    const toolList = [...new Set(toolHits)].join(', ');
    pushCheck(checks, {
      id: 'metadata_edit',
      family: 'Metadata',
      label: 'Post-issuance editing trace',
      status: 'WARN',
      detail:
        `Document metadata indicates post-creation modification or export via ${toolList}. ` +
        'Legitimate brands sometimes open laboratory PDFs to redact contract manufacturer identities; ' +
        'verify whether redactions are explicitly disclosed and confirm the report reference directly with the laboratory.',
      extra: deltaDays === null ? 'Timestamp delta not computable.' : `ModDate - CreationDate = ${deltaDays} day(s).`,
    });
  } else if (deltaHours !== null && deltaHours > 24) {
    pushCheck(checks, {
      id: 'metadata_edit',
      family: 'Metadata',
      label: 'Post-issuance editing trace',
      status: 'WARN',
      detail:
        `Document metadata indicates post-creation modification: ModDate is ${deltaDays} day(s) after CreationDate. ` +
        'Legitimate brands sometimes open laboratory PDFs to redact contract manufacturer identities; ' +
        'verify whether redactions are explicitly disclosed and confirm the report reference directly with the laboratory.',
    });
  } else if (deltaHours === null) {
    pushCheck(checks, {
      id: 'metadata_edit',
      family: 'Metadata',
      label: 'Post-issuance editing trace',
      status: 'INFO',
      detail: 'CreationDate or ModDate not present in the metadata: timestamp delta not computable; no editing tool detected.',
    });
  } else {
    pushCheck(checks, {
      id: 'metadata_edit',
      family: 'Metadata',
      label: 'Post-issuance editing trace',
      status: 'PASS',
      detail: `No editing tool detected in Creator/Producer; ModDate - CreationDate = ${Math.round(deltaHours * 10) / 10} h.`,
    });
  }

  // 3 · ISO/IEC 17025 accreditation signals
  if (noText) {
    pushCheck(checks, skipped('iso_17025', 'Accreditation', 'ISO/IEC 17025 accreditation signals'));
  } else {
    const isoMention = /17025/.test(compact);
    const body = ACCREDITATION_BODIES.find((name) => new RegExp(`\\b${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(compact));
    const certMatch =
      /\bcertificate\s*(?:no\.?|number|#)?\s*[:\-]?\s*([A-Za-z0-9][A-Za-z0-9\-\/\.]{2,})/i.exec(compact) ||
      /\b(?:cert\.?|accr\.?)\s*(?:no\.?|number|#)\s*[:\-]?\s*([A-Za-z0-9][A-Za-z0-9\-\/\.]{2,})/i.exec(compact) ||
      /\b\d{1,2}-\d{3,5}\b/.exec(compact);
    if (!isoMention) {
      pushCheck(checks, {
        id: 'iso_17025',
        family: 'Accreditation',
        label: 'ISO/IEC 17025 accreditation signals',
        status: 'MISSING',
        detail: 'No ISO/IEC 17025 reference detected in the text layer.',
      });
    } else if (body || certMatch) {
      pushCheck(checks, {
        id: 'iso_17025',
        family: 'Accreditation',
        label: 'ISO/IEC 17025 accreditation signals',
        status: 'PASS',
        detail:
          `ISO/IEC 17025 reference with ${body ? `accreditation body ${body}` : 'accreditation signal'}` +
          `${certMatch ? ` and identifier ${certMatch[1] ?? certMatch[0]}` : ''}.`,
      });
    } else {
      pushCheck(checks, {
        id: 'iso_17025',
        family: 'Accreditation',
        label: 'ISO/IEC 17025 accreditation signals',
        status: 'WARN',
        detail: 'ISO/IEC 17025 is mentioned in the text but no accreditation body or certificate number was detected.',
      });
    }
  }

  // 4 · Active assay vs contaminants-only / by-input signals (AP-M04)
  if (noText) {
    pushCheck(checks, skipped('assay_method', 'Assay', 'Active assay vs by-input signals (AP-M04)'));
  } else {
    const methodHits = [
      /\bHPLC\b/i,
      /\bUHPLC\b/i,
      /\bUPLC\b/i,
      /\bLC-MS(?:\/MS)?\b/i,
      /\bGC-MS\b/i,
      /\bICP-OES\b/i,
      /\bNMR\b/i,
      /\bELISA\b/i,
    ]
      .map((pattern) => pattern.exec(compact))
      .filter(Boolean)
      .map((match) => match[0].toUpperCase());
    const byInput = /(confirmed by input|by[\s-]+input|formulated|theoretical)/i.test(compact);
    const assayWord = /\b(assay|potency)\b/i.test(compact);

    if (methodHits.length > 0) {
      const uniq = [...new Set(methodHits)].join(', ');
      pushCheck(checks, {
        id: 'assay_method',
        family: 'Assay',
        label: 'Active assay vs by-input signals (AP-M04)',
        status: 'PASS',
        detail: `Analytical method(s) detected in the text: ${uniq}.${byInput ? ' A by-input qualifier is also present.' : ''}`,
        ref: { label: 'AP-M04', href: '/specs/ap-m04/' },
      });
    } else if (byInput) {
      pushCheck(checks, {
        id: 'assay_method',
        family: 'Assay',
        label: 'Active assay vs by-input signals (AP-M04)',
        status: 'WARN',
        detail:
          'By-input qualifier detected without a measured assay method. A by-input confirmation does not verify the content of chemically defined, assayable molecules; it can be admissible on complex botanical matrices when contaminants, microbiology and measurable markers are assayed on the finished lot.',
        ref: { label: 'AP-M04', href: '/specs/ap-m04/' },
      });
    } else if (assayWord) {
      pushCheck(checks, {
        id: 'assay_method',
        family: 'Assay',
        label: 'Active assay vs by-input signals (AP-M04)',
        status: 'INFO',
        detail: 'Assay wording present, but no analytical method name (HPLC, UPLC, LC-MS, GC-MS, ICP-OES, NMR, ELISA) was detected.',
        ref: { label: 'AP-M04', href: '/specs/ap-m04/' },
      });
    } else {
      pushCheck(checks, {
        id: 'assay_method',
        family: 'Assay',
        label: 'Active assay vs by-input signals (AP-M04)',
        status: 'MISSING',
        detail: 'No active assay method and no by-input qualifier detected in the text layer.',
        ref: { label: 'AP-M04', href: '/specs/ap-m04/' },
      });
    }
  }

  // 5 · Heavy metals and LOQ sensitivity (AP-M05)
  if (noText) {
    pushCheck(checks, skipped('metals_loq', 'Metals', 'Heavy metals and LOQ sensitivity (AP-M05)'));
  } else {
    const foundMetals = METALS.filter((metal) => metal.pattern.test(compact));
    const icpms = /\bICP-MS\b/i.test(compact);
    const values = [];
    for (const match of compact.matchAll(/<\s*(\d+(?:[.,]\d+)?)\s*(?:ppm|mg\s*\/\s*kg)/gi)) {
      values.push(Number(match[1].replace(',', '.')));
    }
    for (const match of compact.matchAll(
      /(?:LOQ|LOD|RL|reporting limit|limit of quantification|limit of detection)[^.;\n]{0,40}?(\d+(?:[.,]\d+)?)\s*(?:ppm|mg\s*\/\s*kg)/gi,
    )) {
      values.push(Number(match[1].replace(',', '.')));
    }
    const numeric = [...new Set(values)].filter((value) => Number.isFinite(value));
    const high = numeric.filter((value) => value >= 0.5);

    if (foundMetals.length === 0) {
      pushCheck(checks, {
        id: 'metals_loq',
        family: 'Metals',
        label: 'Heavy metals and LOQ sensitivity (AP-M05)',
        status: 'MISSING',
        detail: 'None of the four elemental contaminants (Pb, Cd, Hg, As) was detected in the text layer.',
        ref: { label: 'AP-M05', href: '/specs/ap-m05/' },
      });
    } else if (high.length > 0) {
      pushCheck(checks, {
        id: 'metals_loq',
        family: 'Metals',
        label: 'Heavy metals and LOQ sensitivity (AP-M05)',
        status: 'WARN',
        detail:
          `A detection limit at or above 0.5 mg/kg (ppm) was detected for ${foundMetals.map((metal) => metal.label).join(', ')} ` +
          `(values: ${high.join(', ')} mg/kg). A 0.5 mg/kg LOQ on a 12 g/day serving can imply up to 6 µg/day, above the ` +
          'USP <2232> permitted daily exposure for lead (5 µg/day). A high LOQ can make compliance unprovable depending on the serving size.',
        ref: { label: 'AP-M05', href: '/specs/ap-m05/' },
      });
    } else if (numeric.length > 0) {
      pushCheck(checks, {
        id: 'metals_loq',
        family: 'Metals',
        label: 'Heavy metals and LOQ sensitivity (AP-M05)',
        status: 'PASS',
        detail:
          `Metals reported with a limit of quantification below 0.5 mg/kg (lowest value ${Math.min(...numeric)} mg/kg)` +
          `${icpms ? '; ICP-MS method stated' : ''}.`,
        ref: { label: 'AP-M05', href: '/specs/ap-m05/' },
      });
    } else {
      pushCheck(checks, {
        id: 'metals_loq',
        family: 'Metals',
        label: 'Heavy metals and LOQ sensitivity (AP-M05)',
        status: 'INFO',
        detail: 'Metals are reported without a quantified LOQ/LOD expression in the text layer.',
        ref: { label: 'AP-M05', href: '/specs/ap-m05/' },
      });
    }
  }

  // 5b · Left-censored metal results encoded as numeric zero (v1.0.1)
  if (noText) {
    pushCheck(checks, skipped('metals_censored', 'Metals', 'Left-censored metal encoding (< LOQ)'));
  } else {
    const zeroEncoded = [];
    for (const match of compact.matchAll(/0(?:[.,]0+)?\s*(?:ppm|mg\s*\/\s*kg)/gi)) {
      const before = compact.slice(Math.max(0, match.index - 3), match.index);
      if (/[<\d.,]/.test(before.slice(-1))) continue;
      zeroEncoded.push(match[0].trim());
    }
    const belowLimit = /<\s*\d|below (?:the )?(?:limit|loq)|not detected|\bND\b|<\s*LOQ/i.test(compact);
    if (zeroEncoded.length > 0 && belowLimit) {
      pushCheck(checks, {
        id: 'metals_censored',
        family: 'Metals',
        label: 'Left-censored metal encoding (< LOQ)',
        status: 'WARN',
        detail:
          `A metal result is reported as numeric zero (${zeroEncoded.join(', ')}) while the document also carries a below-limit qualifier. ` +
          "A left-censored result (< LOQ) should be encoded as null with qualifier '<LOQ' rather than numeric zero, because '< LOQ' does not prove zero concentration.",
        ref: { label: 'AP-M05', href: '/specs/ap-m05/' },
      });
    } else {
      pushCheck(checks, {
        id: 'metals_censored',
        family: 'Metals',
        label: 'Left-censored metal encoding (< LOQ)',
        status: 'PASS',
        detail: 'No metal result is encoded as numeric zero alongside a below-limit qualifier.',
        ref: { label: 'AP-M05', href: '/specs/ap-m05/' },
      });
    }
  }

  // 6 · Batch traceability, report age and microbiology
  if (noText) {
    pushCheck(checks, skipped('batch', 'Traceability', 'Batch / lot traceability'));
    pushCheck(checks, skipped('report_age', 'Traceability', 'Report age'));
    pushCheck(checks, skipped('microbiology', 'Traceability', 'Microbiology markers'));
  } else {
    const batch =
      /\b(?:batch|lot)\b[^\n]{0,14}?(?:[:#]|\bno\.?\b|\bnumber\b)\s*([A-Za-z0-9][A-Za-z0-9\-\/\.]{2,})/i.exec(compact) ||
      /\b(?:batch|lot)\b\s+([A-Z0-9][A-Z0-9\-\/\.]{3,})/.exec(compact);
    pushCheck(checks, {
      id: 'batch',
      family: 'Traceability',
      label: 'Batch / lot traceability',
      status: batch ? 'PASS' : 'MISSING',
      detail: batch
        ? `Batch or lot identifier detected: ${batch[1]}.`
        : 'No batch or lot identifier detected in the text layer.',
    });

    const explicitDate =
      /(?:analysis|report|test|issue)\s*date[^\n]{0,12}?(\d{4}-\d{2}-\d{2})/i.exec(compact) ||
      /\b(20\d{2}-\d{2}-\d{2})\b/.exec(compact);
    const reportDate = explicitDate ? parsePdfDate(explicitDate[1]) : creation;
    if (!reportDate) {
      pushCheck(checks, {
        id: 'report_age',
        family: 'Traceability',
        label: 'Report age',
        status: 'INFO',
        detail: 'No analysis date detected in the text layer or the metadata.',
      });
    } else {
      const age = monthsBetween(reportDate, now);
      const ageRounded = Math.max(0, Math.round(age * 10) / 10);
      pushCheck(checks, {
        id: 'report_age',
        family: 'Traceability',
        label: 'Report age',
        status: age > 18 ? 'WARN' : 'PASS',
        detail:
          age > 18
            ? `Report or analysis date ${reportDate.toISOString().slice(0, 10)} is ${Math.round(age)} months old (older than 18 months); confirm the document covers the current lot.`
            : `Report or analysis date ${reportDate.toISOString().slice(0, 10)} is ${ageRounded} month(s) old.`,
      });
    }

    const micro = MICROBIOLOGY.filter((marker) => marker.pattern.test(compact)).map((marker) => marker.label);
    pushCheck(checks, {
      id: 'microbiology',
      family: 'Traceability',
      label: 'Microbiology markers',
      status: micro.length >= 2 ? 'PASS' : micro.length === 1 ? 'INFO' : 'MISSING',
      detail:
        micro.length > 0
          ? `Microbiological markers detected: ${micro.join(', ')}.`
          : 'No microbiological marker detected in the text layer.',
    });
  }

  const summary = { PASS: 0, INFO: 0, WARN: 0, MISSING: 0 };
  for (const check of checks) summary[check.status] = (summary[check.status] ?? 0) + 1;

  const coa = coaVerdicts(text, input.dailyServingG ?? null, input.referenceDate ?? null);

  return {
    checks,
    summary,
    meta: {
      sha256,
      sizeBytes,
      pageCount,
      title: metadata.Title ?? null,
      author: metadata.Author ?? null,
      creator: metadata.Creator ?? null,
      producer: metadata.Producer ?? null,
      creationDate: metadata.CreationDate ?? null,
      modDate: metadata.ModDate ?? null,
      textLength: compact.length,
    },
    generatedAt: now.toISOString(),
    // Non-destructive parity fields with the Python certificate parser (AP-M04/M05/M12/M13/M17).
    verdictClass: coa.verdictClass,
    coaStatus: coa.status,
    coaScope: coa.scope,
    heavyMetalVerdicts: coa.heavyMetalVerdicts,
    loqVerifiable: coa.loqVerifiable,
    coaChecks: coa.checks,
    ...(coa.loqUnverifiableMetals ? { loqUnverifiableMetals: coa.loqUnverifiableMetals } : {}),
  };
}

/** Build the user-facing summary used by the Markdown export. */
export function toCoaMarkdownReport(result, sourceName = 'document.pdf') {
  const rows = result.checks.map((check) => `| ${check.id} | ${check.label} | ${check.status} | ${check.detail.replace(/\|/g, '/')} |`);
  return [
    '## Acta Probata — COA PDF inspection report',
    '',
    `File: ${sourceName}`,
    `SHA-256: ${result.meta.sha256 || 'not computed'}`,
    `Pages: ${result.meta.pageCount} · Size: ${result.meta.sizeBytes} bytes`,
    `Creator: ${result.meta.creator ?? 'not set'} · Producer: ${result.meta.producer ?? 'not set'}`,
    `CreationDate: ${result.meta.creationDate ?? 'not set'} · ModDate: ${result.meta.modDate ?? 'not set'}`,
    '',
    `Summary: ${result.summary.PASS} PASS · ${result.summary.INFO} INFO · ${result.summary.WARN} WARN · ${result.summary.MISSING} MISSING`,
    '',
    '| Control | Check | Status | Detail |',
    '| --- | --- | --- | --- |',
    ...rows,
    '',
    'Method: https://actaprobata.org/coa-check/ · Standard: https://actaprobata.org/standards/opencoa/',
    'Statuses are technical observations about the document, not medical advice and not a statement about product safety.',
    '',
  ].join('\n');
}
