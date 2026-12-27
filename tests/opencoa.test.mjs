import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { validateOpenCoa, validateOpenCoaText, toMarkdownReport } from '../src/lib/opencoa-validate.mjs';

const readJson = (relative) => JSON.parse(readFileSync(new URL(relative, import.meta.url), 'utf8'));

const schema = readJson('../public/schemas/opencoa-v1.0.schema.json');
const example = readJson('../public/schemas/opencoa-v1.0.example.json');
const taxonomy = readJson('../public/data/ap-taxonomy-v1.0.json');

const clone = (value) => JSON.parse(JSON.stringify(value));

test('schema: JSON Schema Draft 2020-12 with the required top-level members', () => {
  assert.equal(schema.$schema, 'https://json-schema.org/draft/2020-12/schema');
  assert.equal(schema.$id, 'https://actaprobata.org/schemas/opencoa-v1.0.schema.json');
  for (const field of [
    'schema_version',
    'document_id',
    'issued_at',
    'scope',
    'product',
    'laboratory',
    'assays',
    'contaminants',
    'microbiology',
    'source_integrity',
  ]) {
    assert.ok(schema.required.includes(field), `required member missing: ${field}`);
    assert.ok(schema.properties[field], `property missing: ${field}`);
  }
  assert.equal(schema.properties.schema_version.const, '1.0.0');
  assert.deepEqual(schema.properties.scope.enum, ['finished_product', 'raw_material']);
});

test('example document: generic identifiers and every OpenCOA field populated', () => {
  assert.equal(example.schema_version, '1.0.0');
  assert.equal(example.scope, 'finished_product');
  assert.equal(example.product.brand, 'Example Brand');
  assert.ok(/^[a-f0-9]{64}$/.test(example.source_integrity.pdf_sha256));
  for (const metal of ['lead', 'cadmium', 'mercury', 'arsenic']) {
    assert.ok(example.contaminants[metal], `contaminant missing: ${metal}`);
    assert.ok(example.contaminants[metal].loq > 0);
  }
});

test('validator: compliant example returns PASS on all five rules', () => {
  const result = validateOpenCoa(example);
  assert.equal(result.overall, 'PASS');
  assert.equal(result.checks.length, 5);
  for (const check of result.checks) assert.equal(check.status, 'PASS');
});

test('validator: missing ISO/IEC 17025 certificate number returns FAIL', () => {
  const doc = clone(example);
  delete doc.laboratory.iso_17025_certificate_number;
  const result = validateOpenCoa(doc);
  assert.equal(result.overall, 'FAIL');
  assert.equal(result.checks.find((check) => check.id === 'required').status, 'FAIL');
});

test('validator: scope raw_material returns WARN', () => {
  const doc = clone(example);
  doc.scope = 'raw_material';
  const result = validateOpenCoa(doc);
  assert.equal(result.overall, 'WARN');
  assert.equal(result.checks.find((check) => check.id === 'scope').status, 'WARN');
});

test('validator: every assay declared by_input_only returns WARN', () => {
  const doc = clone(example);
  for (const assay of doc.assays) assay.by_input_only = true;
  const result = validateOpenCoa(doc);
  assert.equal(result.overall, 'WARN');
  assert.equal(result.checks.find((check) => check.id === 'assay').status, 'WARN');
});

test('validator: below_loq at or above 0.5 mg/kg returns WARN', () => {
  const doc = clone(example);
  doc.contaminants.lead.loq = 0.5;
  doc.contaminants.lead.below_loq = true;
  const result = validateOpenCoa(doc);
  assert.equal(result.overall, 'WARN');
  assert.equal(result.checks.find((check) => check.id === 'loq').status, 'WARN');
});

test('validator: malformed SHA-256 returns FAIL', () => {
  const doc = clone(example);
  doc.source_integrity.pdf_sha256 = 'abc123';
  const result = validateOpenCoa(doc);
  assert.equal(result.overall, 'FAIL');
  assert.equal(result.checks.find((check) => check.id === 'sha256').status, 'FAIL');
});

test('validator: invalid JSON text returns FAIL on syntax', () => {
  const result = validateOpenCoaText('{ not json');
  assert.equal(result.overall, 'FAIL');
  assert.equal(result.checks[0].id, 'syntax');
  assert.equal(result.checks[0].status, 'FAIL');
});

test('validator: Markdown report lists one row per rule', () => {
  const result = validateOpenCoa(example);
  const report = toMarkdownReport(result);
  assert.ok(report.includes('| Rule | Check | Status | Detail |'));
  assert.equal(report.split('\n').filter((line) => line.startsWith('| ')).length, 2 + result.checks.length);
});

test('taxonomy dataset: 24 published specifications from AP-M01 to AP-M24 with the 42-identifier map', () => {
  assert.equal(taxonomy.schema, 'ap-taxonomy');
  assert.equal(taxonomy.version, '1.0.0');
  assert.equal(taxonomy.specifications.length, 24);
  const ids = taxonomy.specifications.map((entry) => entry.id);
  assert.deepEqual(
    ids,
    Array.from({ length: 24 }, (_, index) => `AP-M${String(index + 1).padStart(2, '0')}`),
  );
  for (const entry of taxonomy.specifications) {
    assert.equal(entry.status, 'published');
    assert.ok(entry.summary.length > 20);
    assert.ok(entry.route.startsWith('/specs/'));
  }
  assert.equal(taxonomy.pillars.length, 6);
  assert.equal(taxonomy.count, 24);
  assert.equal(taxonomy.identifiers_total, 42);
  assert.equal(taxonomy.map.length, 42);
  assert.equal(taxonomy.map.filter((entry) => entry.status === 'scheduled').length, 18);
});
