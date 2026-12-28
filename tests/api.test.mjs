import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const readApi = (relative) =>
  JSON.parse(readFileSync(new URL(`../public/api/v1/${relative}`, import.meta.url), 'utf8'));

const API_FILES = [
  'index.json',
  'taxonomy.json',
  'standards/opencoa.json',
  'registry.json',
  'openapi.json',
];

test('static API: every /api/v1/ file exists and parses as JSON', () => {
  for (const file of API_FILES) {
    const url = new URL(`../public/api/v1/${file}`, import.meta.url);
    assert.ok(existsSync(url), `missing ${file}`);
    assert.doesNotThrow(() => JSON.parse(readFileSync(url, 'utf8')), `invalid JSON in ${file}`);
  }
});

test('api index manifest: version, license, openapi link and endpoint list', () => {
  const index = readApi('index.json');
  assert.equal(index.api_version, '1.0.0');
  assert.equal(index.license, 'https://creativecommons.org/licenses/by/4.0/');
  assert.equal(index.charter_url, 'https://actaprobata.org/charter/');
  assert.equal(index.openapi_url, 'https://actaprobata.org/api/v1/openapi.json');
  assert.equal(index.updated_at, '2026-12-28');
  // version labels are dissociated: platform, taxonomy and the OpenCOA schema are three different things
  assert.equal(index.platform_version, '2.2.0');
  assert.equal(index.taxonomy_version, '1.0.0');
  assert.equal(index.opencoa_schema_version, '1.0.0');
  assert.equal(index.validator_errata, '1.0.1');
  assert.equal(index.doi, '10.5281/zenodo.25690121');
  assert.equal(index.zenodo_dois.length, 4);
  assert.deepEqual(
    index.zenodo_dois.map((entry) => [entry.component, entry.doi, entry.concept_doi]),
    [
      ['opencoa', '10.5281/zenodo.25690121', '10.5281/zenodo.25690120'],
      ['acta-probata-mcp', '10.5281/zenodo.25699826', '10.5281/zenodo.25698763'],
      ['nutra-forensics-bench', '10.5281/zenodo.25699908', '10.5281/zenodo.25699907'],
      ['nutra-forensics-bench', '10.5281/zenodo.25701383', '10.5281/zenodo.25699907'],
    ],
  );
  assert.equal(index.preprint.url, 'https://osf.io/preprints/metaarxiv/h8tbq_v1');
  assert.equal(index.preprint.status, 'submitted_pending_moderation');
  assert.match(index.preprint.label, /Preprint submitted to MetaArXiv \(h8tbq_v1\)/);
  assert.equal(index.benchmark_zenodo_v1_2_0.doi, '10.5281/zenodo.25701383');
  assert.equal(index.benchmark_zenodo_v1_2_0.concept_doi, '10.5281/zenodo.25699907');
  for (const entry of index.zenodo_dois) assert.equal(entry.url, `https://doi.org/${entry.doi}`);
  assert.equal(index.pages.benchmark, 'https://actaprobata.org/benchmark/');
  assert.equal(index.pages.signals, 'https://actaprobata.org/signals/');
  assert.equal(index.pages.registry, 'https://actaprobata.org/registry/');
  assert.equal(index.pages.registry_status, 'infrastructure live · 0 brand entries published yet');
  const paths = index.endpoints.map((entry) => entry.path).sort();
  assert.deepEqual(paths, [
    '/.well-known/api-catalog.json',
    '/api/v1/api-catalog.json',
    '/api/v1/benchmark.json',
    '/api/v1/error-ledger.json',
    '/api/v1/index.json',
    '/api/v1/openapi.json',
    '/api/v1/registry.json',
    '/api/v1/signals.json',
    '/api/v1/standards/opencoa.json',
    '/api/v1/taxonomy.json',
    '/audit/',
    '/corrections-log/',
    '/data/croissant.json',
    '/evidence-check/',
    '/llms-full.txt',
    '/scan/',
    '/stability-calc/',
  ]);
});

test('api taxonomy export: six pillars, 42 published specifications with signals, exceptions, references', () => {
  const taxonomy = readApi('taxonomy.json');
  assert.equal(taxonomy.pillars.length, 6);
  assert.equal(taxonomy.specifications.length, 42);
  assert.deepEqual(
    taxonomy.specifications.map((spec) => spec.id),
    Array.from({ length: 42 }, (_, index) => `AP-M${String(index + 1).padStart(2, '0')}`),
  );
  for (const pillar of taxonomy.pillars) {
    assert.ok(pillar.url.startsWith('https://actaprobata.org/pillars/'));
    assert.ok(Array.isArray(pillar.published) && Array.isArray(pillar.scheduled));
    assert.ok(pillar.published.length + pillar.scheduled.length > 0);
  }
  for (const spec of taxonomy.specifications) {
    assert.ok(spec.canonical_url.startsWith('https://actaprobata.org/specs/'));
    assert.ok(spec.verification_signals.length >= 3);
    assert.ok(spec.legitimate_exceptions.length >= 2);
    assert.ok(spec.primary_references.length >= 1);
    assert.ok(spec.primary_references.every((reference) => reference.url.startsWith('https://')));
    assert.equal(spec.status, 'published');
    assert.equal(spec.version, '1.0.0');
  }
});

test('api taxonomy map: 42 canonical identifiers, 42 published and 0 scheduled', () => {
  const taxonomy = readApi('taxonomy.json');
  assert.equal(taxonomy.map.length, 42);
  assert.deepEqual(
    taxonomy.map.map((entry) => entry.id),
    Array.from({ length: 42 }, (_, index) => `AP-M${String(index + 1).padStart(2, '0')}`),
  );
  const published = taxonomy.map.filter((entry) => entry.status === 'published');
  const scheduled = taxonomy.map.filter((entry) => entry.status === 'scheduled');
  assert.equal(published.length, 42);
  assert.equal(scheduled.length, 0);
  for (const entry of published) {
    assert.ok(entry.url.startsWith('https://actaprobata.org/specs/'));
    assert.ok(typeof entry.title === 'string' && entry.title.length > 0);
  }
  for (const entry of scheduled) {
    assert.equal(entry.url, null);
    assert.equal(entry.title, null);
  }
  const pillarOf = Object.fromEntries(taxonomy.map.map((entry) => [entry.id, entry.pillar]));
  assert.equal(pillarOf['AP-M07'], 'P1');
  assert.equal(pillarOf['AP-M10'], 'P1');
  assert.equal(pillarOf['AP-M11'], 'P2');
  assert.equal(pillarOf['AP-M17'], 'P2');
  assert.equal(pillarOf['AP-M18'], 'P3');
  assert.equal(pillarOf['AP-M24'], 'P3');
  assert.equal(pillarOf['AP-M25'], 'P4');
  assert.equal(pillarOf['AP-M33'], 'P5');
  assert.equal(pillarOf['AP-M42'], 'P6');
});

test('api OpenCOA standard metadata: schema links and normative rules', () => {
  const standard = readApi('standards/opencoa.json');
  assert.equal(standard.name, 'OpenCOA');
  assert.equal(standard.version, '1.0.0');
  assert.equal(standard.schema_url, 'https://actaprobata.org/schemas/opencoa-v1.0.schema.json');
  assert.equal(standard.example_url, 'https://actaprobata.org/schemas/opencoa-v1.0.example.json');
  assert.equal(standard.schema_dialect, 'https://json-schema.org/draft/2020-12/schema');
  assert.equal(standard.validation_rules.length, 10);
  assert.deepEqual(
    standard.validation_rules.map((rule) => rule.id),
    ['syntax', 'required', 'scope', 'assay', 'loq', 'censored', 'exposure', 'accreditation', 'sha256', 'cas_rn'],
  );
});

test('api registry: grid, protocol and empty entries (wave 1 open, no brand published)', () => {
  const registry = readApi('registry.json');
  assert.equal(registry.schema_version, '1.2.0');
  assert.equal(registry.status, 'wave_1_open_no_entries');
  assert.equal(registry.grid.length, 12);
  assert.deepEqual(registry.brands, []);
  assert.deepEqual(registry.families.map((family) => [family.key, family.fields]), [
    ['analytical_evidence', 4],
    ['label_regulatory', 6],
    ['commercial_access', 2],
  ]);
  assert.ok(registry.disclosure_statement.includes('does not certify product quality'));
  assert.equal(registry.methodology_url, 'https://actaprobata.org/charter/');
  assert.equal(registry.pre_publication_notice_days, 7);
  assert.deepEqual(registry.entries, []);
  for (const field of [
    'brand_slug',
    'jurisdiction',
    'opencoa_conformance',
    'iso_17025_verified',
    'assay_verified',
    'loq_adequate',
    'citations_audited',
    'last_verified_at',
    'evidence_urls',
    'right_of_reply_log',
  ]) {
    assert.ok(registry.entry_schema[field], `entry_schema missing ${field}`);
  }
});

test('api exposes the OpenCOA Zenodo DOI and repository on the standard and on the index', () => {
  const standard = readApi('standards/opencoa.json');
  assert.equal(standard.doi, '10.5281/zenodo.25690121');
  assert.equal(standard.concept_doi, '10.5281/zenodo.25690120');
  assert.equal(standard.zenodo_url, 'https://zenodo.org/records/25690121');
  assert.equal(standard.repository_url, 'https://github.com/Acta-Probata/opencoa');
  const index = readApi('index.json');
  assert.equal(index.doi, '10.5281/zenodo.25690121');
  assert.equal(index.concept_doi, '10.5281/zenodo.25690120');
  assert.equal(index.zenodo_url, 'https://zenodo.org/records/25690121');
  assert.equal(index.repository_url, 'https://github.com/Acta-Probata/opencoa');
});

test('api openapi: valid OpenAPI 3.1.0 covering every static endpoint', () => {
  const openapi = readApi('openapi.json');
  assert.equal(openapi.openapi, '3.1.0');
  assert.ok(openapi.info?.title);
  assert.ok(openapi.info?.version);
  assert.equal(openapi.info.license.identifier, 'CC-BY-4.0');
  assert.equal(openapi.servers[0].url, 'https://actaprobata.org');
  const paths = Object.keys(openapi.paths).sort();
  assert.deepEqual(paths, [
    '/api/v1/benchmark.json',
    '/api/v1/brands/{slug}.json',
    '/api/v1/core/efsa_ul_and_national_limits_v2.json',
    '/api/v1/core/eu_annex_iii_and_novel_food_v2.json',
    '/api/v1/core/eu_rejected_health_claims_v2.json',
    '/api/v1/core/mineral_salts_v2.json',
    '/api/v1/core/sha256sums.json',
    '/api/v1/error-ledger.json',
    '/api/v1/index.json',
    '/api/v1/registry.json',
    '/api/v1/signals.json',
    '/api/v1/standards/opencoa.json',
    '/api/v1/taxonomy.json',
    '/api/v1/verification-report.json',
    '/audit/',
    '/benchmark/',
    '/corrections-log/',
    '/evidence-check/',
    '/methodology/',
    '/registry/',
    '/scan/',
    '/signals/',
    '/stability-calc/',
  ]);
  for (const path of paths) {
    const operation = openapi.paths[path].get;
    assert.ok(operation, `missing get on ${path}`);
    assert.ok(operation.operationId, `missing operationId on ${path}`);
    assert.ok(operation.responses?.['200'], `missing 200 response on ${path}`);
    if (['/scan/', '/audit/', '/evidence-check/', '/stability-calc/', '/corrections-log/', '/benchmark/', '/signals/', '/methodology/', '/registry/'].includes(path)) {
      assert.ok(operation.responses['200'].content['text/html'], `${path} must declare text/html`);
      continue;
    }
    const ref = operation.responses['200'].content['application/json'].schema.$ref;
    const name = ref.split('/').pop();
    assert.ok(openapi.components.schemas[name], `missing schema ${name} for ${path}`);
  }
});
