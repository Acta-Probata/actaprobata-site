/**
 * OpenCOA v1.0 — deterministic, dependency-free validation engine.
 * Runs identically in the browser (validator on /standards/opencoa) and in Node (tests).
 * Status vocabulary is factual only: PASS, WARN, FAIL.
 */

export const METALS = ['lead', 'cadmium', 'mercury', 'arsenic'];
export const LOQ_THRESHOLD_MG_KG = 0.5;

const SEVERITY = { PASS: 0, WARN: 1, FAIL: 2 };

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function summarize(checks) {
  let overall = 'PASS';
  for (const check of checks) {
    if (SEVERITY[check.status] > SEVERITY[overall]) overall = check.status;
  }
  return { overall, checks };
}

/**
 * Validate an already-parsed OpenCOA document.
 * @param {unknown} data
 */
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
  push(
    'required',
    'Required fields present',
    missing.length > 0 ? 'FAIL' : 'PASS',
    missing.length > 0
      ? `Missing required field(s): ${missing.join(', ')}.`
      : 'schema_version, product.batch_number and laboratory.iso_17025_certificate_number are present.',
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

  // 4. LOQ declared for the four metals, and below-LOQ entries at or above 0.5 mg/kg.
  const contaminants = isPlainObject(data.contaminants) ? data.contaminants : {};
  const loqIssues = [];
  for (const metal of METALS) {
    const entry = contaminants[metal];
    if (!isPlainObject(entry)) {
      loqIssues.push(`${metal}: not declared`);
      continue;
    }
    if (typeof entry.loq !== 'number' || !(entry.loq > 0)) {
      loqIssues.push(`${metal}: loq missing`);
      continue;
    }
    const unit = String(entry.unit ?? '').toLowerCase();
    const comparable = unit === 'mg/kg' || unit === 'ppm';
    if (entry.below_loq === true && comparable && entry.loq >= LOQ_THRESHOLD_MG_KG) {
      loqIssues.push(`${metal}: below_loq true with loq ${entry.loq} ${entry.unit}`);
    }
  }
  push(
    'loq',
    'LOQ declared for the four metals',
    loqIssues.length > 0 ? 'WARN' : 'PASS',
    loqIssues.length > 0
      ? `${loqIssues.join('; ')}.`
      : 'LOQ values are declared for lead, cadmium, mercury and arsenic; no below-LOQ entry sits at or above 0.5 mg/kg.',
  );

  // 5. SHA-256 format, when provided.
  const source = isPlainObject(data.source_integrity) ? data.source_integrity : {};
  const sha = source.pdf_sha256;
  if (sha === undefined || sha === null || sha === '') {
    push('sha256', 'SHA-256 format', 'PASS', 'pdf_sha256 not provided (optional field).');
  } else if (typeof sha === 'string' && /^[a-f0-9]{64}$/i.test(sha)) {
    push('sha256', 'SHA-256 format', 'PASS', 'pdf_sha256 is a valid 64-character hexadecimal digest.');
  } else {
    push('sha256', 'SHA-256 format', 'FAIL', 'pdf_sha256 is not a 64-character hexadecimal SHA-256 digest.');
  }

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
