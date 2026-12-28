/**
 * OpenCOA v1.0 — deterministic, dependency-free validation engine.
 * Runs identically in the browser (validator on /standards/opencoa) and in Node (tests).
 * Status vocabulary is factual only: PASS, WARN, FAIL.
 *
 * v1.0.1 patch: left-censored results (< LOQ) are encoded as null with a qualifier, the
 * maximum non-excluded daily exposure E = LOQ x serving is compared with the AP-M05
 * benchmarks, and the accreditation scope of the laboratory is a declared field.
 */

export const METALS = ['lead', 'cadmium', 'mercury', 'arsenic'];
export const LOQ_THRESHOLD_MG_KG = 0.5;

/** AP-M05 exposure benchmarks in µg/day, most protective first for each element. */
export const EXPOSURE_BENCHMARKS = {
  lead: [
    { label: 'California Proposition 65 MADL', value: 0.5 },
    { label: 'USP <2232> permitted daily exposure', value: 5 },
  ],
  cadmium: [{ label: 'USP <2232> permitted daily exposure', value: 5 }],
  mercury: [{ label: 'USP <2232> permitted daily exposure (total mercury)', value: 15 }],
  arsenic: [{ label: 'USP <2232> permitted daily exposure (inorganic arsenic)', value: 15 }],
};

export const QUALIFIERS = ['<LOQ', '<=', '=', '>'];

const SEVERITY = { PASS: 0, WARN: 1, FAIL: 2 };

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

/** True only for a real calendar date in ISO 8601 form (YYYY-MM-DD), optionally with time and zone. */
export function isIsoDate(value, { withTime = false } = {}) {
  if (typeof value !== 'string') return false;
  const pattern = withTime
    ? /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(:(\d{2})(\.\d+)?)?(Z|[+-]\d{2}:\d{2})?$/
    : /^(\d{4})-(\d{2})-(\d{2})$/;
  const match = pattern.exec(value.trim());
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return false;
  if (withTime) {
    const hours = Number(match[4]);
    const minutes = Number(match[5]);
    const seconds = match[7] === undefined ? 0 : Number(match[7]);
    if (hours > 23 || minutes > 59 || seconds > 60) return false;
  }
  return true;
}

function summarize(checks) {
  let overall = 'PASS';
  for (const check of checks) {
    if (SEVERITY[check.status] > SEVERITY[overall]) overall = check.status;
  }
  return { overall, checks };
}

/** Daily serving mass in grams: daily_serving_mass_g takes precedence over serving_size_g. */
export function dailyServingMassG(data) {
  const product = isPlainObject(data?.product) ? data.product : {};
  const daily = product.daily_serving_mass_g;
  if (typeof daily === 'number' && daily > 0) return daily;
  const serving = product.serving_size_g;
  if (typeof serving === 'number' && serving > 0) return serving;
  return null;
}

/**
 * Maximum non-excluded daily exposure for each censored metal result.
 * E_max (µg/day) = LOQ (mg/kg) x serving mass (g/day), since 1 mg/kg equals 1 µg/g.
 */
export function contaminantExposure(data) {
  const servingMassG = dailyServingMassG(data);
  const contaminants = isPlainObject(data?.contaminants) ? data.contaminants : {};
  const rows = [];

  for (const metal of METALS) {
    const entry = contaminants[metal];
    if (!isPlainObject(entry)) continue;
    const unit = String(entry.unit ?? '').toLowerCase();
    const comparable = unit === 'mg/kg' || unit === 'ppm';
    const loq = typeof entry.loq === 'number' && entry.loq > 0 ? entry.loq : null;
    const censored = entry.below_loq === true || entry.value === null || entry.value === undefined;
    const benchmarks = EXPOSURE_BENCHMARKS[metal];
    const strictest = benchmarks.reduce((worst, item) => (item.value < worst.value ? item : worst), benchmarks[0]);
    const exposure = servingMassG !== null && loq !== null && comparable ? loq * servingMassG : null;
    rows.push({
      metal,
      unit: entry.unit,
      loq,
      censored,
      servingMassG,
      exposureUgPerDay: exposure,
      strictest,
      exceeds: exposure !== null && exposure > strictest.value,
    });
  }
  return { servingMassG, rows };
}

/**
 * Validate an already-parsed OpenCOA document.
 * @param {unknown} data
 */
// 9. CAS RN checks (dependency free): modulo-10 check digit and duplicate CAS across distinct analytes.
const CAS_FORMAT_RE = /^(\d{2,7})-(\d{2})-(\d)$/;

export function casChecksumValid(cas) {
  const match = CAS_FORMAT_RE.exec(String(cas ?? '').trim());
  if (!match) return false;
  const digits = match[1] + match[2];
  let total = 0;
  for (let index = 0; index < digits.length; index += 1) {
    total += Number(digits[digits.length - 1 - index]) * (index + 1);
  }
  return total % 10 === Number(match[3]);
}

export function opencoaCasChecks(document) {
  if (!isPlainObject(document)) return [];
  const codes = [];
  const seen = new Map();
  for (const block of ['assays', 'tests', 'results']) {
    for (const item of (document[block] || [])) {
      if (!isPlainObject(item) || !item.cas_number) continue;
      const cas = String(item.cas_number).trim();
      const analyte = String(item.analyte ?? item.name ?? '');
      if (!casChecksumValid(cas)) codes.push('opencoa_invalid_cas_checksum');
      const previous = seen.get(cas);
      if (previous !== undefined && previous.trim().toLowerCase() !== analyte.trim().toLowerCase()) {
        codes.push('opencoa_duplicate_cas_across_analytes');
      }
      if (!seen.has(cas)) seen.set(cas, analyte);
    }
  }
  return [...new Set(codes)].sort();
}

export function validateOpenCoa(data) {
  const checks = [];
  const push = (id, label, status, detail) => checks.push({ id, label, status, detail });

  if (!isPlainObject(data)) {
    push('root', 'Document root', 'FAIL', 'The document root must be a JSON object.');
    return summarize(checks);
  }

  // 1. Required fields.
  const missing = [];
  if (typeof data.schema_version !== 'string' || data.schema_version.trim() === '') {
    missing.push('schema_version');
  }
  const product = isPlainObject(data.product) ? data.product : {};
  if (typeof product.batch_number !== 'string' || product.batch_number.trim() === '') {
    missing.push('product.batch_number');
  }
  const laboratory = isPlainObject(data.laboratory) ? data.laboratory : {};
  if (
    typeof laboratory.iso_17025_certificate_number !== 'string' ||
    laboratory.iso_17025_certificate_number.trim() === ''
  ) {
    missing.push('laboratory.iso_17025_certificate_number');
  }
  const dateIssues = [];
  const dateFields = [
    ['issued_at', data.issued_at, true],
    ['product.manufacture_date', product.manufacture_date, false],
    ['product.expiry_date', product.expiry_date, false],
    ['laboratory.analysis_date', laboratory.analysis_date, false],
  ];
  for (const [field, value, withTime] of dateFields) {
    if (value === undefined || value === null || value === '') continue;
    if (!isIsoDate(value, { withTime })) {
      dateIssues.push(`${field} = ${JSON.stringify(value)} is not a valid ISO 8601 ${withTime ? 'date-time' : 'date'} (or names an impossible calendar day).`);
    }
  }
  const requiredProblems = [];
  if (missing.length > 0) requiredProblems.push(`Missing required field(s): ${missing.join(', ')}.`);
  if (dateIssues.length > 0) requiredProblems.push(dateIssues.join(' '));
  push(
    'required',
    'Required fields present and ISO dates parseable',
    requiredProblems.length > 0 ? 'FAIL' : 'PASS',
    requiredProblems.length > 0
      ? requiredProblems.join(' ')
      : 'schema_version, product.batch_number and laboratory.iso_17025_certificate_number are present; the declared dates are valid ISO 8601 calendar dates.',
  );

  // 2. Scope.
  if (data.scope === 'finished_product') {
    push('scope', 'Scope covers the finished product', 'PASS', 'scope is finished_product.');
  } else if (data.scope === 'raw_material') {
    push(
      'scope',
      'Scope covers the finished product',
      'WARN',
      'scope is raw_material: the assembled finished lot is not covered by this certificate.',
    );
  } else {
    push(
      'scope',
      'Scope covers the finished product',
      'WARN',
      'scope is missing or not one of finished_product, raw_material.',
    );
  }

  // 3. At least one measured assay.
  const assays = Array.isArray(data.assays) ? data.assays : [];
  const measured = assays.filter(
    (assay) =>
      isPlainObject(assay) &&
      assay.by_input_only === false &&
      typeof assay.method === 'string' &&
      assay.method.trim() !== '',
  );
  if (measured.length > 0) {
    push(
      'assay',
      'At least one measured assay',
      'PASS',
      `${measured.length} assay(s) declare by_input_only false with a method.`,
    );
  } else if (assays.length === 0) {
    push('assay', 'At least one measured assay', 'WARN', 'No assay entries are declared.');
  } else {
    push(
      'assay',
      'At least one measured assay',
      'WARN',
      'Every assay entry is declared by_input_only: no analytical measurement on the lot is recorded.',
    );
  }

  // 4. LOQ declared for the four metals; legacy heuristic only when the serving mass is absent.
  const contaminants = isPlainObject(data.contaminants) ? data.contaminants : {};
  const { servingMassG, rows: exposureRows } = contaminantExposure(data);
  const loqIssues = [];
  for (const metal of METALS) {
    const entry = contaminants[metal];
    if (!isPlainObject(entry)) {
      loqIssues.push(`${metal}: not declared`);
      continue;
    }
    if (typeof entry.loq !== 'number' || !Number.isFinite(entry.loq) || entry.loq === 0) {
      loqIssues.push(`${metal}: loq missing`);
    } else if (entry.loq < 0) {
      loqIssues.push(`${metal}: loq ${entry.loq} is negative and cannot bound a result`);
    }
  }
  if (servingMassG === null) {
    for (const metal of METALS) {
      const entry = contaminants[metal];
      if (!isPlainObject(entry)) continue;
      const unit = String(entry.unit ?? '').toLowerCase();
      const comparable = unit === 'mg/kg' || unit === 'ppm';
      if (entry.below_loq === true && comparable && typeof entry.loq === 'number' && entry.loq >= LOQ_THRESHOLD_MG_KG) {
        loqIssues.push(`${metal}: below_loq true with loq ${entry.loq} ${entry.unit}`);
      }
    }
  }
  const loqPrefix =
    servingMassG === null
      ? 'Daily serving mass absent (product.daily_serving_mass_g or product.serving_size_g): generic LOQ >= 0.5 mg/kg heuristic applied, the AP-M05 exposure E = LOQ x serving is not computed. '
      : '';
  push(
    'loq',
    'LOQ declared for the four metals',
    loqIssues.length > 0 ? 'WARN' : 'PASS',
    loqIssues.length > 0
      ? `${loqPrefix}${loqIssues.join('; ')}.`
      : servingMassG === null
        ? `${loqPrefix}LOQ values are declared for lead, cadmium, mercury and arsenic; no below-LOQ entry sits at or above 0.5 mg/kg.`
        : 'LOQ values are declared for lead, cadmium, mercury and arsenic; the exposure ceiling is computed per metal on the declared serving mass.',
  );

  // 5. Left-censored results must be encoded as null with a qualifier, never as numeric zero.
  const censoredIssues = [];
  for (const metal of METALS) {
    const entry = contaminants[metal];
    if (!isPlainObject(entry)) continue;
    const below = entry.below_loq === true || entry.qualifier === '<LOQ';
    if (below && typeof entry.value === 'number' && entry.value === 0) {
      censoredIssues.push(
        `${metal}: Left-censored result (< LOQ) should be encoded as null with qualifier '<LOQ' rather than numeric zero, because '< LOQ' does not prove zero concentration.`,
      );
    }
    if (below && entry.value !== null && entry.qualifier === undefined) {
      censoredIssues.push(`${metal}: below_loq is true without an explicit qualifier; declare qualifier '<LOQ'.`);
    }
    if (!below && (entry.value === null || entry.value === undefined)) {
      censoredIssues.push(`${metal}: value is null while below_loq is not true; a null value is a censored result.`);
    }
    if (typeof entry.value === 'number' && !Number.isFinite(entry.value)) {
      censoredIssues.push(`${metal}: value ${entry.value} is not a finite number.`);
    } else if (typeof entry.value === 'number' && entry.value < 0) {
      censoredIssues.push(`${metal}: value ${entry.value} is negative; a concentration cannot be below zero.`);
    }
    if (below && typeof entry.value === 'number' && entry.value > 0 && entry.qualifier !== '<LOQ') {
      // a positive numeric value alongside below_loq true is contradictory
      censoredIssues.push(`${metal}: below_loq is true while a positive value (${entry.value}) is printed; declare either a censored null or a quantified result.`);
    }
  }
  push(
    'censored',
    'Left-censored results encoded as null with a qualifier',
    censoredIssues.length > 0 ? 'WARN' : 'PASS',
    censoredIssues.length > 0
      ? `${censoredIssues.join(' ')}`
      : 'No censored metal result is encoded as numeric zero; censored results use null with qualifier "<LOQ".',
  );

  // 6. Maximum non-excluded daily exposure E = LOQ x serving against the AP-M05 benchmarks.
  const rawServingValues = [product.daily_serving_mass_g, product.serving_size_g].filter(
    (value) => value !== undefined && value !== null,
  );
  const invalidServing = rawServingValues.find((value) => typeof value !== 'number' || !Number.isFinite(value) || value <= 0);
  if (servingMassG === null) {
    push(
      'exposure',
      'Daily exposure at the LOQ against the AP-M05 benchmarks',
      'WARN',
      invalidServing !== undefined
        ? `Declared daily serving mass ${JSON.stringify(invalidServing)} is not a positive number and is rejected; E = LOQ x serving is not computed and the generic LOQ >= 0.5 mg/kg heuristic is applied instead (see the loq rule).`
        : 'Daily serving mass absent: E = LOQ x serving cannot be computed; the generic LOQ >= 0.5 mg/kg heuristic is applied instead (see the loq rule).',
    );
  } else {
    const parts = [];
    const exceeded = [];
    for (const row of exposureRows) {
      if (!row.censored || row.exposureUgPerDay === null) continue;
      const text = `${row.metal}: ${row.exposureUgPerDay} µg/day (LOQ ${row.loq} ${row.unit} x ${servingMassG} g/day) against ${row.strictest.value} µg/day ${row.strictest.label}`;
      parts.push(text);
      if (row.exceeds) exceeded.push(text);
    }
    if (parts.length === 0) {
      push(
        'exposure',
        'Daily exposure at the LOQ against the AP-M05 benchmarks',
        'PASS',
        `No left-censored metal result requires an exposure ceiling at the declared serving mass of ${servingMassG} g/day.`,
      );
    } else if (exceeded.length > 0) {
      push(
        'exposure',
        'Daily exposure at the LOQ against the AP-M05 benchmarks',
        'WARN',
        `Maximum non-excluded exposure exceeds the benchmark: ${exceeded.join('; ')}. The LOQ, not the result, carries the finding (AP-M05).`,
      );
    } else {
      push(
        'exposure',
        'Daily exposure at the LOQ against the AP-M05 benchmarks',
        'PASS',
        `Maximum non-excluded exposure E = LOQ x serving: ${parts.join('; ')}.`,
      );
    }
  }

  // 7. ISO/IEC 17025 accreditation scope: the matrix and the method must be inside it.
  const scopeUrl = laboratory.accreditation_scope_url;
  if (laboratory.matrix_method_in_scope === true && typeof scopeUrl === 'string' && scopeUrl.trim() !== '') {
    push(
      'accreditation',
      'Accreditation scope covers the matrix and the method',
      'PASS',
      'matrix_method_in_scope is true and accreditation_scope_url is provided.',
    );
  } else {
    push(
      'accreditation',
      'Accreditation scope covers the matrix and the method',
      'WARN',
      "An ISO/IEC 17025 certificate number alone does not prove that this matrix and this method fall inside the laboratory's accreditation scope; declare matrix_method_in_scope and accreditation_scope_url so the scope can be checked.",
    );
  }

  // 8. SHA-256 format, when provided.
  const source = isPlainObject(data.source_integrity) ? data.source_integrity : {};
  const sha = source.pdf_sha256;
  if (sha === undefined || sha === null || sha === '') {
    push('sha256', 'SHA-256 format', 'PASS', 'pdf_sha256 not provided (optional field).');
  } else if (typeof sha === 'string' && /^[a-f0-9]{64}$/i.test(sha)) {
    push('sha256', 'SHA-256 format', 'PASS', 'pdf_sha256 is a valid 64-character hexadecimal digest.');
  } else {
    push('sha256', 'SHA-256 format', 'FAIL', 'pdf_sha256 is not a 64-character hexadecimal SHA-256 digest.');
  }

  const casCodes = opencoaCasChecks(data);
  push(
    'cas_rn',
    'CAS RN controls (check digit, duplicate CAS across analytes)',
    casCodes.length > 0 ? 'FAIL' : 'PASS',
    casCodes.length > 0 ? `CAS RN controls triggered: ${casCodes.join(', ')}.` : 'Every CAS RN passes the check digit and is unique per analyte.',
  );

  return summarize(checks);
}

/**
 * Parse a JSON text document and validate it.
 * @param {string} text
 */
export function validateOpenCoaText(text) {
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    return {
      overall: 'FAIL',
      checks: [
        {
          id: 'syntax',
          label: 'JSON syntax',
          status: 'FAIL',
          detail: 'The document is not valid JSON.',
        },
      ],
    };
  }
  const result = validateOpenCoa(data);
  const syntax = {
    id: 'syntax',
    label: 'JSON syntax',
    status: 'PASS',
    detail: 'The document parses as JSON.',
  };
  return { overall: result.overall, checks: [syntax, ...result.checks] };
}

/**
 * Build a Markdown report table from a validation result.
 * @param {{overall: string, checks: {id: string, label: string, status: string, detail: string}[]}} result
 */
export function toMarkdownReport(result) {
  const rows = result.checks.map(
    (check) => `| ${check.id} | ${check.label} | ${check.status} | ${check.detail.replace(/\|/g, '/')} |`,
  );
  return [
    '## OpenCOA v1.0 validation report',
    '',
    `Overall result: ${result.overall}`,
    '',
    '| Rule | Check | Status | Detail |',
    '| --- | --- | --- | --- |',
    ...rows,
    '',
  ].join('\n');
}
