import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, writeFileSync, rmSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { validateOpenCoa, validateOpenCoaText, toMarkdownReport } from '../src/lib/opencoa-validate.mjs';
import { OPENCOA_STANDARD } from '../src/data/api-source.mjs';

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

test('documented rule count equals the rules the validator executes', () => {
  const text = validateOpenCoaText(JSON.stringify(example));
  const executedIds = text.checks.map((check) => check.id);
  const documentedIds = OPENCOA_STANDARD.validation_rules.map((rule) => rule.id);
  assert.equal(executedIds.length, 10, 'the text validator executes ten rules');
  assert.equal(executedIds.length, documentedIds.length, 'documented and executed rule counts must match');
  assert.equal(OPENCOA_STANDARD.validation_rule_count, 10);
  assert.equal(OPENCOA_STANDARD.validation_rule_count, documentedIds.length);
  assert.deepEqual([...executedIds].sort(), [...documentedIds].sort());
  assert.equal(text.checks.length, 10);
  // every documented rule carries a label, a failure status and a description
  for (const rule of OPENCOA_STANDARD.validation_rules) {
    assert.ok(rule.label && rule.description);
    assert.ok(['FAIL', 'WARN'].includes(rule.status_on_failure));
  }
  const page = readFileSync(new URL('../src/pages/standards/opencoa.astro', import.meta.url), 'utf8');
  assert.ok(page.includes('Ten deterministic rules are applied by the validator below'));
  for (const id of documentedIds) assert.ok(page.includes(`<code>${id}</code>`), `rule ${id} missing from the page`);
});

test('validator: compliant example returns PASS on all nine document checks', () => {
  const result = validateOpenCoa(example);
  assert.equal(result.overall, 'PASS');
  assert.equal(result.checks.length, 9);
  assert.deepEqual(
    result.checks.map((check) => check.id),
    ['required', 'scope', 'assay', 'loq', 'censored', 'exposure', 'accreditation', 'sha256', 'cas_rn'],
  );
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

test('validator: exposure E = LOQ x serving above the AP-M05 benchmark returns WARN', () => {
  const doc = clone(example);
  doc.product.serving_size_g = 12;
  doc.contaminants.lead = { value: null, qualifier: '<LOQ', unit: 'mg/kg', loq: 0.5, below_loq: true, method: 'ICP-MS' };
  const result = validateOpenCoa(doc);
  assert.equal(result.overall, 'WARN');
  const exposure = result.checks.find((check) => check.id === 'exposure');
  assert.equal(exposure.status, 'WARN');
  assert.match(exposure.detail, /lead: 6 µg\/day \(LOQ 0.5 mg\/kg x 12 g\/day\)/);
  assert.match(exposure.detail, /0\.5 µg\/day California Proposition 65 MADL/);
});

test('validator: E = LOQ x serving below the benchmark passes and states the arithmetic', () => {
  const doc = clone(example);
  doc.product.serving_size_g = 1;
  doc.contaminants.lead = { value: null, qualifier: '<LOQ', unit: 'mg/kg', loq: 0.5, below_loq: true, method: 'ICP-MS' };
  const result = validateOpenCoa(doc);
  const exposure = result.checks.find((check) => check.id === 'exposure');
  assert.equal(exposure.status, 'PASS');
  assert.match(exposure.detail, /lead: 0\.5 µg\/day \(LOQ 0\.5 mg\/kg x 1 g\/day\)/);
});

test('validator: daily_serving_mass_g takes precedence over serving_size_g', () => {
  const doc = clone(example);
  doc.product.serving_size_g = 2;
  doc.product.daily_serving_mass_g = 30;
  doc.contaminants.cadmium = { value: null, qualifier: '<LOQ', unit: 'mg/kg', loq: 0.2, below_loq: true, method: 'ICP-MS' };
  const result = validateOpenCoa(doc);
  const exposure = result.checks.find((check) => check.id === 'exposure');
  assert.equal(exposure.status, 'WARN');
  assert.match(exposure.detail, /cadmium: 6 µg\/day \(LOQ 0\.2 mg\/kg x 30 g\/day\)/);
});

test('validator: a left-censored result encoded as numeric zero returns the explicit WARN', () => {
  const doc = clone(example);
  doc.contaminants.cadmium.value = 0;
  doc.contaminants.cadmium.below_loq = true;
  doc.contaminants.cadmium.qualifier = '<LOQ';
  const result = validateOpenCoa(doc);
  assert.equal(result.overall, 'WARN');
  const censored = result.checks.find((check) => check.id === 'censored');
  assert.equal(censored.status, 'WARN');
  assert.match(censored.detail, /should be encoded as null with qualifier '<LOQ' rather than numeric zero/);
  assert.match(censored.detail, /does not prove zero concentration/);
});

test('validator: null value with qualifier <LOQ is accepted without a warning', () => {
  const doc = clone(example);
  doc.contaminants.mercury = { value: null, qualifier: '<LOQ', unit: 'mg/kg', loq: 0.005, below_loq: true, method: 'ICP-MS' };
  const result = validateOpenCoa(doc);
  assert.equal(result.checks.find((check) => check.id === 'censored').status, 'PASS');
  assert.equal(result.overall, 'PASS');
});

test('validator: without a serving mass the generic LOQ >= 0.5 mg/kg heuristic applies with its limit stated', () => {
  const doc = clone(example);
  delete doc.product.serving_size_g;
  doc.contaminants.cadmium = { value: 0, qualifier: '<LOQ', unit: 'mg/kg', loq: 0.5, below_loq: true, method: 'ICP-MS' };
  const result = validateOpenCoa(doc);
  const loq = result.checks.find((check) => check.id === 'loq');
  assert.equal(loq.status, 'WARN');
  assert.match(loq.detail, /Daily serving mass absent/);
  assert.match(loq.detail, /cadmium: below_loq true with loq 0\.5 mg\/kg/);
  assert.match(result.checks.find((check) => check.id === 'exposure').detail, /cannot be computed/);
});

test('validator: an ISO/IEC 17025 number alone without a declared scope returns WARN on accreditation', () => {
  const doc = clone(example);
  delete doc.laboratory.matrix_method_in_scope;
  delete doc.laboratory.accreditation_scope_url;
  const result = validateOpenCoa(doc);
  const accreditation = result.checks.find((check) => check.id === 'accreditation');
  assert.equal(accreditation.status, 'WARN');
  assert.match(accreditation.detail, /does not prove that this matrix and this method fall inside/);
});

test('validator: schema exposes the optional scope and censored-value members', () => {
  assert.ok(schema.properties.product.properties.daily_serving_mass_g);
  assert.ok(schema.properties.laboratory.properties.accreditation_scope_url);
  assert.ok(schema.properties.laboratory.properties.matrix_method_in_scope);
  assert.deepEqual(schema.$defs.metal.properties.value.type, ['number', 'null']);
  assert.ok(schema.$defs.metal.properties.qualifier.enum.includes('<LOQ'));
});

test('validator: parity with the standalone /root/opencoa CLI when the repository is present', () => {
  const cli = '/root/opencoa/bin/opencoa-validate.mjs';
  if (!existsSync(cli)) return;
  const docs = [example, (() => { const d = clone(example); d.product.serving_size_g = 12; d.contaminants.lead = { value: null, qualifier: '<LOQ', unit: 'mg/kg', loq: 0.5, below_loq: true, method: 'ICP-MS' }; return d; })()];
  for (const doc of docs) {
    const file = `/tmp/opencoa-parity-${Math.random().toString(16).slice(2)}.json`;
    writeFileSync(file, JSON.stringify(doc));
    const out = spawnSync(process.execPath, [cli, file, '--json'], { encoding: 'utf8' }).stdout;
    rmSync(file);
    const cliReport = JSON.parse(out);
    const siteReport = validateOpenCoa(doc);
    assert.equal(cliReport.overall, siteReport.overall);
    assert.equal(cliReport.checks[0].id, 'syntax');
    const cliIds = cliReport.checks.slice(1).map((check) => check.id);
    const shared = siteReport.checks.filter((check) => cliIds.includes(check.id));
    assert.deepEqual(cliReport.checks.slice(1), shared);
    assert.ok(siteReport.checks.length >= shared.length, 'the site validator adds the cas_rn rule');
  }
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

test('taxonomy dataset: 42 published specifications from AP-M01 to AP-M42 with no scheduled identifier', () => {
  assert.equal(taxonomy.schema, 'ap-taxonomy');
  assert.equal(taxonomy.version, '1.0.0');
  assert.equal(taxonomy.specifications.length, 42);
  const ids = taxonomy.specifications.map((entry) => entry.id);
  assert.deepEqual(
    ids,
    Array.from({ length: 42 }, (_, index) => `AP-M${String(index + 1).padStart(2, '0')}`),
  );
  for (const entry of taxonomy.specifications) {
    assert.equal(entry.status, 'published');
    assert.ok(entry.summary.length > 20);
    assert.ok(entry.route.startsWith('/specs/'));
  }
  assert.equal(taxonomy.pillars.length, 6);
  assert.equal(taxonomy.count, 42);
  assert.equal(taxonomy.identifiers_total, 42);
  assert.equal(taxonomy.map.length, 42);
  assert.equal(taxonomy.map.filter((entry) => entry.status === 'scheduled').length, 0);
});
