// Open Evidence Readiness Protocol (E0-E3), documentary level. Mirrors
// acta_probata_mcp.tools.evaluate_evidence_readiness through composition of the existing engines.
import { analyzeLabel } from './scan-engine.mjs';
import { coaVerdicts } from './coa-check.mjs';
import { validateOpenCoa } from './opencoa-validate.mjs';
import { CORE_RULES } from '../data/core/core-tables.mjs';

export const EVIDENCE_EPISTEMIC_LIMIT =
  'Documentary and arithmetic check only: does not authenticate laboratory issuance (LIMS/ILAC-MRA), does not verify 18-24 month shelf-life stability from a T0 COA, and does not certify clinical efficacy or medical safety.';

const ISO_RE = /17025|ilac/i;
const LOT_RE = /\b(?:lot|batch|charge|los)\b[^\n]{0,12}?[A-Z0-9]{2,}/i;
const DATE_RE = /\b20\d{2}-\d{2}-\d{2}\b/;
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
  const rules = ((coa && coa.checks) || []).map((item) => [String(item.rule), String(item.status)]);
  const verdicts = (coa && coa.heavyMetalVerdicts) || {};
  return {
    iso17025: ISO_RE.test(body),
    lot: LOT_RE.test(body),
    date: DATE_RE.test(body),
    separative: SEPARATIVE_RE.test(body),
    nonSeparative: NON_SEPARATIVE_RE.test(body),
    byInput: BY_INPUT_RE.test(body) || rules.some(([rule]) => rule.startsWith('by_input')),
    metals: Object.keys(verdicts),
    rules: rules.map(([rule]) => rule),
  };
}

export function evaluateEvidenceReadiness({
  labelText = null,
  coaText = null,
  opencoaJson = null,
  dailyServingG = null,
  referenceDate = null,
} = {}) {
  const reference = referenceDate ? String(referenceDate) : new Date().toISOString().slice(0, 10);
  const cleanLabel = typeof labelText === 'string' && labelText.trim() ? labelText.trim() : null;
  const cleanCoa = typeof coaText === 'string' && coaText.trim() ? coaText.trim() : null;
  const cleanOpencoa = typeof opencoaJson === 'string' && opencoaJson.trim() ? opencoaJson.trim() : null;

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

  const coa = cleanCoa ? coaVerdicts(cleanCoa, serving, reference) : null;
  let opencoa = null;
  let opencoaDoc = null;
  let opencoaUnparseable = false;
  if (cleanOpencoa !== null) {
    try {
      opencoaDoc = JSON.parse(cleanOpencoa);
    } catch (error) {
      opencoaDoc = null;
    }
    if (opencoaDoc && typeof opencoaDoc === 'object' && !Array.isArray(opencoaDoc)) {
      try {
        opencoa = validateOpenCoa(opencoaDoc);
      } catch (error) {
        opencoa = null;
      }
    }
    if (opencoaDoc === null && opencoa === null) opencoaUnparseable = true;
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
      } else {
        e1.push('coa_insufficient');
        specs.add('AP-M04');
      }
    }
    if (coa.scope === 'raw_material') specs.add('AP-M04');
    const signals = evidenceSignals(cleanCoa, coa);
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
  }

  if (label !== null && (cleanCoa || opencoaDoc !== null)) {
    const certFamilies = certificateAnalyteFamilies(cleanCoa, opencoaDoc);
    const labelFamilies = analyteFamilies(cleanLabel || '');
    const shared = [...certFamilies].some((family) => labelFamilies.has(family));
    if (certFamilies.size > 0 && !shared) {
      e0.push('coa_label_analyte_mismatch');
      specs.add('AP-M04');
    }
  }

  let level = 'E3_DOCUMENTARY_VERIFIED';
  if (e0.length > 0) level = 'E0_ANOMALY_FLAGGED';
  else if (e1.length > 0) level = 'E1_INSUFFICIENT_EVIDENCE';
  else if (e2.length > 0) level = 'E2_PARTIALLY_DOCUMENTED';
  if (level === 'E3_DOCUMENTARY_VERIFIED') missing.clear();

  return {
    evidence_level: level,
    ai_guidance: GUIDANCE[level],
    anomaly_detected: level === 'E0_ANOMALY_FLAGGED',
    blocking_opacity: level === 'E1_INSUFFICIENT_EVIDENCE',
    all_documentary_checks_passed: level === 'E3_DOCUMENTARY_VERIFIED',
    triggered_specs: sortedUnique(specs),
    missing_artifacts: sortedUnique(missing),
    advisory_notes: sortedUnique(notes),
    epistemic_limits: EVIDENCE_EPISTEMIC_LIMIT,
    summary: {
      label_status: label ? label.verdictClass : 'not_provided',
      coa_status: coa ? coa.verdictClass : 'not_provided',
      opencoa_status: opencoa ? String(opencoa.overall) : opencoaUnparseable ? 'unparseable' : 'not_provided',
      eu_flags_count: euFlagsCount,
      daily_serving_g_used: serving,
      reference_date: reference,
    },
  };
}
