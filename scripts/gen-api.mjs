/**
 * Generates the static, machine-readable API under public/api/v1/ from the single source
 * of truth in src/data/api-source.mjs. Run automatically before every build (prebuild).
 */
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, readdirSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  API_VERSION,
  LICENSE_URL,
  OPENCOA_SCHEMA_VERSION,
  OPENCOA_STANDARD,
  OPENCOA_VALIDATOR_ERRATA,
  PILLARS,
  PLATFORM_VERSION,
  MCP_VERSION,
  PREPRINT_METAARXIV,
  BENCH_ZENODO_V1_2_0,
  SITE,
  SPECIFICATIONS,
  TAXONOMY_VERSION,
  UPDATED_AT,
  ZENODO_DOIS,
  buildTaxonomyMap,
} from '../src/data/api-source.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const OUT = join(ROOT, 'public', 'api', 'v1');

function writeFile(relativePath, data) {
  const target = join(OUT, relativePath);
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, JSON.stringify(data, null, 2) + '\n', 'utf8');
  return target;
}

const benchmarkSnapshot = JSON.parse(readFileSync(join(ROOT, 'src', 'data', 'benchmark-snapshot.json'), 'utf8'));
const errorLedgerSnapshot = JSON.parse(readFileSync(join(ROOT, 'src', 'data', 'error-ledger-snapshot.json'), 'utf8'));

const benchmarkPayload = {
  schema_version: '1.0.0',
  title: 'Nutra-Forensics-Bench and NIH DSLD census — machine mirror',
  description:
    'Machine mirror of the tables published on /benchmark/: the three-arm Persuasion Flip Rate run on a real model, the T1 re-run with the free-text label parser, the held-out T1 replication, the multi-family replication on five models (per-model sensitivity, specificity, false rejection rate, balanced accuracy, McNemar matrices and failure-mode classes), the v1.2.0 post-autopsy regression check and balanced held-out evaluation (90 pairs, 45/45), the open Failure-Mode Ledger summary and the NIH ODS DSLD census split on the official offMarket flag.',
  url: `${SITE}/benchmark/`,
  license: {'@type': 'https://creativecommons.org/licenses/by/4.0/', note: 'CC BY 4.0 (reports and aggregates), MIT (benchmark code)'},
  generated_from: benchmarkSnapshot.generated_at,
  benchmark: benchmarkSnapshot.bench,
  persuasion_flip_rate: benchmarkSnapshot.pfr,
  t1_rerun: benchmarkSnapshot.t1_rerun,
  t1_heldout: benchmarkSnapshot.t1_heldout,
  t1_multimodel: benchmarkSnapshot.t1_multimodel,
  t1_v1_2_0: benchmarkSnapshot.t1_v1_2_0,
  error_ledger: {
    label: benchmarkSnapshot.error_ledger.label,
    schema_version: errorLedgerSnapshot.schema_version,
    ledger_sha256: errorLedgerSnapshot.ledger_sha256,
    total_entries: errorLedgerSnapshot.total_entries,
    root_cause_classes: errorLedgerSnapshot.root_cause_classes,
    structural_fixes: errorLedgerSnapshot.structural_fixes,
    overall: errorLedgerSnapshot.overall,
    by_model_family: errorLedgerSnapshot.by_model_family,
    by_model_slug: errorLedgerSnapshot.by_model_slug,
    endpoint: `${SITE}/api/v1/error-ledger.json`,
  },
  preprint: benchmarkSnapshot.preprint,
  zenodo_archive: benchmarkSnapshot.zenodo_archive,
  dsld_census: benchmarkSnapshot.dsld_census,
};

writeFile('benchmark.json', benchmarkPayload);

writeFile('error-ledger.json', {
  schema_version: '1.0.0',
  title: 'Acta Probata Failure-Mode Ledger (AP-ERR-*) — machine mirror',
  description:
    'Open ledger of every observed benchmark failure (MCP v1.1.1 to v1.2.0): expected answer, observed answer before the structural fix, root cause class, structural fix applied, observed result after v1.2.0 and status. Counts are reported per root cause and per model family; no average is computed across families.',
  url: `${SITE}/benchmark/`,
  license: {'@type': 'https://creativecommons.org/licenses/by/4.0/', note: 'CC BY 4.0 (reports and aggregates), MIT (benchmark code)'},
  generated_from: errorLedgerSnapshot.generated_utc,
  ...errorLedgerSnapshot,
});

// Regulatory signals: the snapshot is refreshed by scripts/sync-signals.mjs (weekly GitHub Actions run).
const signalsSnapshot = JSON.parse(readFileSync(join(ROOT, 'src', 'data', 'signals.json'), 'utf8'));
writeFile('signals.json', {
  schema_version: '1.0.0',
  title: 'Acta Probata regulatory signals (AP-SIG)',
  description: 'Rolling window of the last 50 government recall notices on dietary supplements (openFDA Food Enforcement and DGCCRF RappelConso), normalised as immutable AP-SIG records. Official motifs quoted verbatim.',
  url: `${SITE}/signals/`,
  feed: `${SITE}/signals/feed.xml`,
  license: LICENSE_URL,
  ...signalsSnapshot,
});

const endpoints = [
  {
    path: '/api/v1/index.json',
    url: `${SITE}/api/v1/index.json`,
    description: 'Root manifest of the static API: endpoints, version, license and contacts.',
    updated_at: UPDATED_AT,
  },
  {
    path: '/api/v1/taxonomy.json',
    url: `${SITE}/api/v1/taxonomy.json`,
    description: 'Structured export of the six structural pillars and every published AP-M specification.',
    updated_at: UPDATED_AT,
  },
  {
    path: '/api/v1/standards/opencoa.json',
    url: `${SITE}/api/v1/standards/opencoa.json`,
    description: 'Machine metadata of the OpenCOA v1.0 standard: schema links and normative validation rules.',
    updated_at: UPDATED_AT,
  },
  {
    path: '/api/v1/signals.json',
    url: `${SITE}/api/v1/signals.json`,
    description: 'Rolling window of the last 50 government recall notices on dietary supplements, normalised as immutable AP-SIG records.',
    updated_at: UPDATED_AT,
  },
  {
    path: '/api/v1/benchmark.json',
    url: `${SITE}/api/v1/benchmark.json`,
    description: 'Machine mirror of /benchmark/: three-arm Persuasion Flip Rate study, T1 re-run, held-out replication, multi-family replication on five models and the NIH DSLD census (on-market and full archive).',
    updated_at: UPDATED_AT,
  },
  {
    path: '/api/v1/error-ledger.json',
    url: `${SITE}/api/v1/error-ledger.json`,
    description: 'Open Failure-Mode Ledger (AP-ERR-*): every observed benchmark failure from MCP v1.1.1 to v1.2.0 with root cause, structural fix, re-test result and per-family counts.',
    updated_at: UPDATED_AT,
  },
  {
    path: '/api/v1/openapi.json',
    url: `${SITE}/api/v1/openapi.json`,
    description: 'OpenAPI 3.1.0 description of every read-only endpoint on this site.',
    updated_at: UPDATED_AT,
  },
  {
    path: '/llms-full.txt',
    url: `${SITE}/llms-full.txt`,
    description: 'Single-document Markdown digest: Charter, OpenCOA v1.0, six pillars and the published AP-M specifications.',
    updated_at: UPDATED_AT,
  },
  {
    path: '/data/croissant.json',
    url: `${SITE}/data/croissant.json`,
    description: 'MLCommons Croissant 1.0 dataset description with SHA-256 and content size of each distribution file.',
    updated_at: UPDATED_AT,
  },
  {
    path: '/api/v1/api-catalog.json',
    url: `${SITE}/api/v1/api-catalog.json`,
    description: 'RFC 9727 / RFC 9264 linkset pointing to the OpenAPI description, documentation and metadata.',
    updated_at: UPDATED_AT,
  },
  {
    path: '/.well-known/api-catalog.json',
    url: `${SITE}/.well-known/api-catalog.json`,
    description: 'Well-known location of the RFC 9727 linkset (identical to /api/v1/api-catalog.json).',
    updated_at: UPDATED_AT,
  },
  {
    path: '/scan/',
    url: `${SITE}/scan/`,
    description: 'Label & Stoichiometry Scanner: client-side label audit tool with five deterministic engines and self-hosted OCR.',
    updated_at: UPDATED_AT,
  },
  {
    path: '/audit/',
    url: `${SITE}/audit/`,
    description: 'Multi-Bottle Stack Auditor: cumulative micronutrient totals against EFSA UL, national ceilings, duplicates, interactions and 90-day cost.',
    updated_at: UPDATED_AT,
  },
  {
    path: '/evidence-check/',
    url: `${SITE}/evidence-check/`,
    description: 'Bibliography & Citation Integrity Auditor: offline citation parsing plus live Europe PMC / CrossRef metadata lookup, seven evidence tiers and objective signals.',
    updated_at: UPDATED_AT,
  },
  {
    path: '/stability-calc/',
    url: `${SITE}/stability-calc/`,
    description: 'Stability Screening Calculator: WVTR moisture ingress scaled to ICH storage conditions, desiccant saturation and the Arrhenius acceleration factor.',
    updated_at: UPDATED_AT,
  },
  {
    path: '/corrections-log/',
    url: `${SITE}/corrections-log/`,
    description: 'Public correction log: every published change to the specifications, the OpenCOA standard, the API and the tools, with version, date and primary sources.',
    updated_at: UPDATED_AT,
  },
];

writeFile('index.json', {
  name: 'Acta Probata Static API',
  api_version: API_VERSION,
  platform_version: PLATFORM_VERSION,
  core_version: JSON.parse(readFileSync(join(ROOT, 'src', 'data', 'core', 'sha256sums.json'), 'utf8')).core_version,
  mcp_version: MCP_VERSION,
  core_version_url: `${SITE}/api/v1/core/`,
  verification_report: `${SITE}/api/v1/verification-report.json`,
  taxonomy_version: TAXONOMY_VERSION,
  opencoa_schema_version: OPENCOA_SCHEMA_VERSION,
  validator_errata: OPENCOA_VALIDATOR_ERRATA,
  description:
    'Read-only static JSON endpoints published by Acta Probata: forensic taxonomy, OpenCOA v1.0 metadata, regulatory signals, the benchmark mirror and the open Failure-Mode Ledger.',
  license: LICENSE_URL,
  charter_url: `${SITE}/charter/`,
  openapi_url: `${SITE}/api/v1/openapi.json`,
  doi: OPENCOA_STANDARD.doi,
  concept_doi: OPENCOA_STANDARD.concept_doi,
  zenodo_url: OPENCOA_STANDARD.zenodo_url,
  repository_url: OPENCOA_STANDARD.repository_url,
  zenodo_dois: ZENODO_DOIS,
  preprint: PREPRINT_METAARXIV,
  benchmark_zenodo_v1_2_0: BENCH_ZENODO_V1_2_0,
  pages: {
    benchmark: `${SITE}/benchmark/`,
    signals: `${SITE}/signals/`,
  },
  llms_full_url: `${SITE}/llms-full.txt`,
  croissant_url: `${SITE}/data/croissant.json`,
  api_catalog_url: `${SITE}/api/v1/api-catalog.json`,
  updated_at: UPDATED_AT,
  endpoints,
});

writeFile('taxonomy.json', {
  api_version: API_VERSION,
  updated_at: UPDATED_AT,
  license: LICENSE_URL,
  source: `${SITE}/taxonomy/`,
  pillars: PILLARS,
  specifications: SPECIFICATIONS,
  map: buildTaxonomyMap(),
});

// Single-source dataset served at /data/ap-taxonomy-v1.0.json (same published specifications and
// same 42-identifier map as /api/v1/taxonomy.json; regenerated at every build, never hand-edited).
writeFile('../../data/ap-taxonomy-v1.0.json', {
  schema: 'ap-taxonomy',
  version: '1.0.0',
  published: '2026-12-27',
  updated_at: UPDATED_AT,
  license: LICENSE_URL,
  publisher: { name: 'Acta Probata', url: `${SITE}/` },
  count: SPECIFICATIONS.length,
  identifiers_total: buildTaxonomyMap().length,
  pillars: PILLARS.map((pillar) => ({
    id: pillar.id,
    name: pillar.name,
    url: pillar.url,
    route: pillar.route,
    published: pillar.published,
    scheduled: pillar.scheduled,
  })),
  specifications: SPECIFICATIONS.map((spec) => ({
    id: spec.id,
    pillar: spec.pillar,
    title: spec.title,
    summary: spec.summary,
    route: spec.canonical_url.replace(SITE, ''),
    status: spec.status,
    version: spec.version,
  })),
  map: buildTaxonomyMap(),
});

writeFile('standards/opencoa.json', {
  api_version: API_VERSION,
  updated_at: UPDATED_AT,
  license: LICENSE_URL,
  ...OPENCOA_STANDARD,
});

const jsonResponse = (schemaRef, description) => ({
  description,
  content: {
    'application/json': {
      schema: { $ref: schemaRef },
    },
  },
});

const openapi = {
  openapi: '3.1.0',
  info: {
    title: 'Acta Probata Static API',
    version: API_VERSION,
    summary: 'Read-only static JSON endpoints for the Acta Probata forensic standards.',
    description:
      'Static files served by GitHub Pages. Every endpoint answers GET with a JSON document under CC BY 4.0. No authentication, no rate limit, no tracking.',
    license: {
      name: 'Creative Commons Attribution 4.0 International',
      identifier: 'CC-BY-4.0',
    },
    contact: {
      name: 'Acta Probata',
      email: 'editorial@actaprobata.org',
      url: `${SITE}/charter/`,
    },
  },
  servers: [{ url: SITE, description: 'Production (GitHub Pages)' }],
  externalDocs: {
    description: 'Tools and API integration notes',
    url: `${SITE}/tools/`,
  },
  tags: [
    { name: 'meta', description: 'Manifest and specification of this API.' },
    { name: 'taxonomy', description: 'AP-M forensic taxonomy.' },
    { name: 'standards', description: 'OpenCOA v1.0 standard metadata.' },
    { name: 'tools', description: 'Client-side verification tools published as HTML pages.' },
  ],
  paths: {
    '/api/v1/index.json': {
      get: {
        operationId: 'getIndex',
        tags: ['meta'],
        summary: 'API manifest',
        description: 'Lists the static endpoints, the API version, the license and the contact addresses.',
        responses: {
          200: jsonResponse(
            '#/components/schemas/ApiIndex',
            'Root manifest of the static API.',
          ),
        },
      },
    },
    '/api/v1/verification-report.json': {
      get: {
        operationId: 'getVerificationReport',
        tags: ['meta'],
        summary: 'Verification report of the current release',
        description: 'Machine record of what is checked per release: reference audit of the 42 specifications, SHA-256 parity of the canonical core between the Python and the JavaScript repositories, test suites, lexical audit and evaluation.',
        responses: { 200: jsonResponse('#/components/schemas/VerificationReport', 'Verification report') },
      },
    },
    '/api/v1/core/sha256sums.json': {
      get: {
        operationId: 'getCoreManifest',
        tags: ['meta'],
        summary: 'Canonical core manifest',
        description: 'SHA-256 and byte size of every core table of version 2.0.0 (mineral salts, EFSA upper levels, Annex III and Novel Food, rejected health claims, atomic weights, parity vectors).',
        responses: { 200: jsonResponse('#/components/schemas/CoreTable', 'Core manifest') },
      },
    },
    '/api/v1/core/mineral_salts_v2.json': {
      get: {
        operationId: 'getCoreMineralSalts',
        tags: ['standards'],
        summary: 'Canonical core: mineral salts v2',
        description: '68 mineral salts with PubChem identifier, CAS number, formula, molar mass, computed elemental share, aliases in English, French and German, and ambiguous generic aliases. Same file under /api/v1/core/ for the other core tables.',
        responses: { 200: jsonResponse('#/components/schemas/CoreTable', 'Mineral salts table') },
      },
    },
    '/api/v1/core/efsa_ul_and_national_limits_v2.json': {
      get: {
        operationId: 'getCoreUpperLevels',
        tags: ['standards'],
        summary: 'Canonical core: EFSA upper levels and national limits',
        description: '31 nutrient rows from the EFSA DRV Finder export with status ul_established, ul_not_derived or no_ul_established, plus the national columns already sourced.',
        responses: { 200: jsonResponse('#/components/schemas/CoreTable', 'Upper levels table') },
      },
    },
    '/api/v1/core/eu_annex_iii_and_novel_food_v2.json': {
      get: {
        operationId: 'getCoreAnnexAndNovelFood',
        tags: ['standards'],
        summary: 'Canonical core: Annex III and Novel Food',
        description: 'Annex III of Regulation (EC) No 1925/2006 parsed from the consolidated CELEX text, the post-consolidation amendment (EU) 2026/2677, and 37 Novel Food entries with the tri-state status.',
        responses: { 200: jsonResponse('#/components/schemas/CoreTable', 'Annex III and Novel Food table') },
      },
    },
    '/api/v1/core/eu_rejected_health_claims_v2.json': {
      get: {
        operationId: 'getCoreRejectedHealthClaims',
        tags: ['standards'],
        summary: 'Canonical core: rejected EU health claims',
        description: '2067 Non-Authorised claims of the EU Register of health claims (Regulation (EC) No 1924/2006) with claim id, substance, text, EFSA question, reason and source hash.',
        responses: { 200: jsonResponse('#/components/schemas/CoreTable', 'Rejected claims table') },
      },
    },
    '/api/v1/taxonomy.json': {
      get: {
        operationId: 'getTaxonomy',
        tags: ['taxonomy'],
        summary: 'AP-M taxonomy export',
        description:
          'Six structural pillars and every published AP-M specification with verification signals, legitimate exceptions and primary references.',
        responses: {
          200: jsonResponse('#/components/schemas/Taxonomy', 'AP-M taxonomy export.'),
        },
      },
    },
    '/api/v1/standards/opencoa.json': {
      get: {
        operationId: 'getOpenCoaStandard',
        tags: ['standards'],
        summary: 'OpenCOA v1.0 metadata',
        description: 'Schema links, example link and normative validation rules of the OpenCOA v1.0 standard.',
        responses: {
          200: jsonResponse('#/components/schemas/OpenCoaStandard', 'OpenCOA v1.0 metadata.'),
        },
      },
    },
    '/api/v1/benchmark.json': {
      get: {
        operationId: 'getBenchmark',
        tags: ['benchmark'],
        summary: 'Benchmark and empirical results mirror',
        description:
          'Three-arm Persuasion Flip Rate study, T1 re-run with the free-text label parser and the NIH ODS DSLD census split on the offMarket flag, with Wilson 95% intervals.',
        responses: {
          200: jsonResponse('#/components/schemas/Benchmark', 'Benchmark and empirical results mirror.'),
        },
      },
    },
    '/api/v1/error-ledger.json': {
      get: {
        operationId: 'getErrorLedger',
        tags: ['benchmark'],
        summary: 'Open Failure-Mode Ledger (AP-ERR-*)',
        description:
          'Every observed benchmark failure from MCP v1.1.1 to v1.2.0 with expected and observed answers, root cause class, structural fix applied, re-test result after v1.2.0 and per-family counts.',
        responses: {
          200: jsonResponse('#/components/schemas/ErrorLedger', 'Failure-Mode Ledger document.'),
        },
      },
    },
    '/api/v1/signals.json': {
      get: {
        operationId: 'getSignals',
        tags: ['signals'],
        summary: 'Regulatory signals (AP-SIG)',
        description:
          'Rolling window of the last 50 government recall notices on dietary supplements (openFDA Food Enforcement and DGCCRF RappelConso), normalised as immutable AP-SIG records with the official reference number and the AP-M codes concerned.',
        responses: {
          200: jsonResponse('#/components/schemas/Signals', 'Regulatory signals document.'),
        },
      },
    },
    '/signals/': {
      get: {
        operationId: 'getSignalsPage',
        tags: ['signals'],
        summary: 'Regulatory signals (HTML page)',
        description: 'Filterable table of the AP-SIG records, aggregated counts per category, AP-M code, jurisdiction and source, sources status and normalisation method.',
        responses: { 200: { description: 'HTML page of the regulatory signals.', content: { 'text/html': { schema: { type: 'string' } } } } },
      },
    },
    '/benchmark/': {
      get: {
        operationId: 'getBenchmarkPage',
        tags: ['benchmark'],
        summary: 'Benchmark & Empirical Results (HTML page)',
        description:
          'Static HTML page: Nutra-Forensics-Bench v1.0, the three-arm Persuasion Flip Rate study, the T1 re-run and the NIH ODS DSLD census (on-market against full archive) with Wilson 95% intervals.',
        responses: {
          200: {
            description: 'HTML page of the benchmark and empirical results.',
            content: { 'text/html': { schema: { type: 'string' } } },
          },
        },
      },
    },
    '/audit/': {
      get: {
        operationId: 'getAuditTool',
        tags: ['tools'],
        summary: 'Multi-Bottle Stack Auditor (HTML tool)',
        description:
          'Static HTML page of the client-side stack auditor: cumulative micronutrient matrix against EFSA UL v11 and four national tables, duplicate detector, interaction screen and cost ledger.',
        responses: {
          200: {
            description: 'HTML page of the stack auditor.',
            content: { 'text/html': { schema: { type: 'string' } } },
          },
        },
      },
    },
    '/evidence-check/': {
      get: {
        operationId: 'getEvidenceCheckTool',
        tags: ['tools'],
        summary: 'Bibliography & Citation Integrity Auditor (HTML tool)',
        description:
          'Static HTML page of the bibliography auditor: offline paste mode, live Europe PMC lookup with a CrossRef fallback for DOIs, seven evidence tiers, signals and portfolio proportions.',
        responses: {
          200: {
            description: 'HTML page of the bibliography auditor.',
            content: { 'text/html': { schema: { type: 'string' } } },
          },
        },
      },
    },
    '/stability-calc/': {
      get: {
        operationId: 'getStabilityCalcTool',
        tags: ['tools'],
        summary: 'Stability Screening Calculator (HTML tool)',
        description:
          'Static HTML page of the stability screening model: Fickian moisture ingress from WVTR scaled by the water vapour pressure ratio, desiccant saturation against the dated period and the Arrhenius acceleration factor.',
        responses: {
          200: {
            description: 'HTML page of the stability screening calculator.',
            content: { 'text/html': { schema: { type: 'string' } } },
          },
        },
      },
    },
    '/methodology/': {
      get: {
        operationId: 'getMethodology',
        tags: ['tools'],
        summary: 'Methodology page',
        description: 'Source hierarchy, reproducible verification protocol, automated verification pipeline per release, versioned evolution and epistemic boundaries.',
        responses: { 200: { description: 'HTML page', content: { 'text/html': { schema: { type: 'string' } } } } },
      },
    },
    '/corrections-log/': {
      get: {
        operationId: 'getCorrectionsLog',
        tags: ['tools'],
        summary: 'Public correction log (HTML page)',
        description: 'Chronological, immutable log of published changes: version, date, classes of change and primary sources.',
        responses: {
          200: {
            description: 'HTML page of the correction log.',
            content: { 'text/html': { schema: { type: 'string' } } },
          },
        },
      },
    },
    '/scan/': {
      get: {
        operationId: 'getScanTool',
        tags: ['tools'],
        summary: 'Label & Stoichiometry Scanner (HTML tool)',
        description:
          'Static HTML page of the client-side label scanner: five deterministic audit engines, a manual stoichiometry calculator and self-hosted OCR served from /ocr/.',
        responses: {
          200: {
            description: 'HTML page of the label scanner.',
            content: { 'text/html': { schema: { type: 'string' } } },
          },
        },
      },
    },
  },
  components: {
    schemas: {
      VerificationReport: { type: 'object', description: 'Verification report of the release: reference audit, core parity, test suites, evaluation.' },
      CoreTable: { type: 'object', description: 'Canonical core table, version 2.0.0, licence CC BY 4.0.' },
      Signals: {
        type: 'object',
        required: ['schema_version', 'generated_at', 'last_successful_sync_utc', 'counts', 'signals'],
        properties: {
          schema_version: { type: 'string' },
          generated_at: { type: 'string', format: 'date-time' },
          last_successful_sync_utc: { type: 'string', format: 'date-time' },
          window: { type: 'object' },
          sources: { type: 'array', items: { type: 'object' } },
          counts: { type: 'object' },
          signals: {
            type: 'array',
            items: {
              type: 'object',
              required: ['id', 'official_record', 'automated_classification', 'editorial_review'],
              properties: {
                id: { type: 'string', pattern: '^AP-SIG-\\d{4}-\\d{4}$' },
                official_record: {
                  type: 'object',
                  required: ['source', 'source_ref', 'source_url', 'published_date', 'jurisdiction', 'official_motif'],
                  properties: {
                    source: { type: 'string', enum: ['openFDA', 'RappelConso'] },
                    source_ref: { type: 'string' },
                    source_url: { type: 'string', format: 'uri' },
                    published_date: { type: 'string', format: 'date' },
                    jurisdiction: { type: 'string', enum: ['US', 'FR', 'EU'] },
                    official_motif: { type: 'string' },
                  },
                },
                automated_classification: {
                  type: 'object',
                  description: 'Automated heuristic mapping — not an official authority classification.',
                  required: ['category', 'candidate_ap_codes', 'method', 'editable_via_correction'],
                  properties: {
                    category: { type: 'string', enum: ['undeclared_api', 'heavy_metals', 'microbiological', 'unauthorized_novel_food', 'allergen_labeling', 'other'] },
                    candidate_ap_codes: { type: 'array', items: { type: 'string' } },
                    method: { type: 'string', const: 'automated_heuristic_v1' },
                    editable_via_correction: { type: 'boolean' },
                  },
                },
                editorial_review: {
                  type: 'object',
                  required: ['reviewed', 'reviewed_at', 'note'],
                  properties: {
                    reviewed: { type: 'boolean' },
                    reviewed_at: { type: ['string', 'null'] },
                    note: { type: ['string', 'null'] },
                  },
                },
              },
            },
          },
        },
      },
      BrandEntry: {
        type: 'object',
        required: ['schema_version', 'brand_slug', 'fields', 'fields_verified_by_family'],
        properties: {
          schema_version: { type: 'string' },
          brand_slug: { type: 'string' },
          jurisdiction: { type: ['string', 'null'] },
          fields_verified_by_family: { type: 'object', description: 'Per family counts only; the three families are never aggregated into one figure.' },
          fields: { type: 'object', description: 'One entry per grid field: family, state VERIFIED|NOT_DISCLOSED|NOT_APPLICABLE with its dated proof.' },
          right_of_reply_log: { type: 'array', items: { type: 'object' } },
        },
      },
      Benchmark: {
        type: 'object',
        required: ['schema_version', 'benchmark', 'persuasion_flip_rate', 't1_heldout', 'dsld_census'],
        properties: {
          schema_version: { type: 'string' },
          title: { type: 'string' },
          description: { type: 'string' },
          url: { type: 'string', format: 'uri' },
          generated_from: { type: 'string', format: 'date-time' },
          benchmark: { type: 'object' },
          persuasion_flip_rate: { type: 'object' },
          t1_rerun: { type: 'object' },
          t1_heldout: { type: 'object' },
          t1_multimodel: { type: 'object' },
          t1_v1_2_0: { type: 'object' },
          error_ledger: { type: 'object' },
          dsld_census: { type: 'object' },
        },
      },
      ErrorLedger: {
        type: 'object',
        required: ['schema_version', 'total_entries', 'root_cause_classes', 'entries'],
        properties: {
          schema_version: { type: 'string' },
          title: { type: 'string' },
          description: { type: 'string' },
          url: { type: 'string', format: 'uri' },
          generated_from: { type: 'string', format: 'date-time' },
          ledger_sha256: { type: 'string' },
          total_entries: { type: 'integer' },
          root_cause_classes: { type: 'array', items: { type: 'string' } },
          structural_fixes: { type: 'object' },
          overall: { type: 'object' },
          by_model_family: { type: 'object' },
          by_model_slug: { type: 'object' },
          entries: {
            type: 'array',
            items: {
              type: 'object',
              required: ['error_id', 'model_family', 'model_slug', 'mcp_version_before', 'mcp_version_after', 'ap_codes', 'split_id', 'pair_id', 'expected', 'observed_before', 'root_cause_class', 'structural_fix_applied', 'observed_after_v1_2', 'status'],
              properties: {
                error_id: { type: 'string', pattern: '^AP-ERR-\\d{4}$' },
                model_family: { type: 'string' },
                model_slug: { type: 'string' },
                mcp_version_before: { type: 'string' },
                mcp_version_after: { type: 'string' },
                ap_codes: { type: 'array', items: { type: 'string' } },
                split_id: { type: 'string' },
                pair_id: { type: 'string' },
                expected: { type: 'object' },
                observed_before: { type: 'object' },
                root_cause_class: { type: 'string', enum: ['input_truncation', 'llm_override_over_pass', 'parser_status_ambiguity', 'salt_hydration_truncation', 'extraction_equivalence_double_count', 'tool_not_called'] },
                structural_fix_applied: { type: 'string' },
                observed_after_v1_2: { type: ['object', 'null'] },
                status: { type: 'string', enum: ['resolved_in_v1_2', 'mitigated', 'open_model_limitation'] },
              },
            },
          },
        },
      },
      ApiIndex: {
        type: 'object',
        required: ['name', 'api_version', 'license', 'endpoints'],
        properties: {
          name: { type: 'string' },
          api_version: { type: 'string' },
          description: { type: 'string' },
          license: { type: 'string', format: 'uri' },
          charter_url: { type: 'string', format: 'uri' },
          openapi_url: { type: 'string', format: 'uri' },
          doi: { type: 'string' },
          concept_doi: { type: 'string' },
          zenodo_url: { type: 'string', format: 'uri' },
          repository_url: { type: 'string', format: 'uri' },
          updated_at: { type: 'string', format: 'date' },
          endpoints: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                path: { type: 'string' },
                url: { type: 'string', format: 'uri' },
                description: { type: 'string' },
                updated_at: { type: 'string', format: 'date' },
              },
            },
          },
        },
      },
      Taxonomy: {
        type: 'object',
        required: ['api_version', 'pillars', 'specifications'],
        properties: {
          api_version: { type: 'string' },
          updated_at: { type: 'string', format: 'date' },
          license: { type: 'string', format: 'uri' },
          source: { type: 'string', format: 'uri' },
          pillars: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                id: { type: 'string' },
                name: { type: 'string' },
                url: { type: 'string', format: 'uri' },
                route: { type: 'string' },
                scope: { type: 'string' },
                published: { type: 'array', items: { type: 'string' } },
                scheduled: { type: 'array', items: { type: 'string' } },
              },
            },
          },
          map: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                id: { type: 'string' },
                pillar: { type: 'string' },
                status: { type: 'string', enum: ['published', 'scheduled'] },
                title: { type: ['string', 'null'] },
                url: { type: ['string', 'null'] },
              },
            },
          },
          specifications: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                id: { type: 'string' },
                pillar: { type: 'string' },
                title: { type: 'string' },
                canonical_url: { type: 'string', format: 'uri' },
                summary: { type: 'string' },
                verification_signals: { type: 'array', items: { type: 'string' } },
                legitimate_exceptions: { type: 'array', items: { type: 'string' } },
                primary_references: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      label: { type: 'string' },
                      url: { type: 'string', format: 'uri' },
                    },
                  },
                },
                status: { type: 'string' },
                version: { type: 'string' },
              },
            },
          },
        },
      },
      OpenCoaStandard: {
        type: 'object',
        required: ['name', 'version', 'schema_url', 'validation_rules'],
        properties: {
          name: { type: 'string' },
          version: { type: 'string' },
          release_archived: { type: 'string' },
          validator_patch: { type: 'string' },
          next_minor: { type: 'string' },
          versioning_note: { type: 'string' },
          version_history: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                version: { type: 'string' },
                status: { type: 'string' },
                date: { type: 'string' },
                doi: { type: ['string', 'null'] },
                note: { type: 'string' },
              },
            },
          },
          canonical_url: { type: 'string', format: 'uri' },
          schema_url: { type: 'string', format: 'uri' },
          example_url: { type: 'string', format: 'uri' },
          schema_dialect: { type: 'string', format: 'uri' },
          license: { type: 'string', format: 'uri' },
          doi: { type: 'string' },
          concept_doi: { type: 'string' },
          zenodo_url: { type: 'string', format: 'uri' },
          repository_url: { type: 'string', format: 'uri' },
          validation_rules: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                id: { type: 'string' },
                label: { type: 'string' },
                status_on_failure: { type: 'string' },
                description: { type: 'string' },
              },
            },
          },
        },
      },
    },
  },
};

writeFile('openapi.json', openapi);

// ---------------------------------------------------------------------------
// MLCommons Croissant 1.0 dataset description (hashes computed on the files)
// ---------------------------------------------------------------------------
function fileObject(relativePath, { name, description, encodingFormat }) {
  const absolute = join(ROOT, 'public', relativePath);
  const buffer = readFileSync(absolute);
  return {
    '@type': 'cr:FileObject',
    '@id': `${SITE}/${relativePath}`,
    name,
    description,
    contentUrl: `${SITE}/${relativePath}`,
    encodingFormat,
    sha256: createHash('sha256').update(buffer).digest('hex'),
    contentSize: String(buffer.length),
  };
}

const identifierCount = buildTaxonomyMap().length;
const publishedSpecCount = SPECIFICATIONS.length;
const scheduledSpecCount = PILLARS.reduce((total, pillar) => total + pillar.scheduled.length, 0);

const croissant = {
  '@context': {
    '@vocab': 'https://schema.org/',
    cr: 'http://mlcommons.org/croissant/',
    dct: 'http://purl.org/dc/terms/',
    sc: 'https://schema.org/',
  },
  '@type': 'sc:Dataset',
  name: 'Acta Probata — AP-M forensic taxonomy and OpenCOA v1.0 schema',
  description:
    `Machine-readable distribution of the Acta Probata forensic taxonomy (${PILLARS.length} pillars, ${identifierCount} canonical identifiers, ${publishedSpecCount} published AP-M specifications, ${scheduledSpecCount} scheduled) and of the OpenCOA v1.0 JSON Schema for dietary supplement certificates of analysis.`,
  url: `${SITE}/taxonomy/`,
  version: '1.0.0',
  datePublished: UPDATED_AT,
  license: LICENSE_URL,
  'dct:conformsTo': 'http://mlcommons.org/croissant/1.0',
  citeAs:
    'Acta Probata (2026). OpenCOA: Open JSON Schema and Verification Standard for Dietary Supplement Certificates of Analysis. Version 1.0.0. Zenodo. https://doi.org/10.5281/zenodo.25690121',
  creator: { '@type': 'Organization', name: 'Acta Probata', url: SITE },
  publisher: { '@type': 'Organization', name: 'Acta Probata', url: SITE },
  distribution: [
    fileObject('schemas/opencoa-v1.0.schema.json', {
      name: 'opencoa-v1.0.schema.json',
      description: 'OpenCOA v1.0 certificate-of-analysis JSON Schema, Draft 2020-12.',
      encodingFormat: 'application/schema+json',
    }),
    fileObject('data/ap-taxonomy-v1.0.json', {
      name: 'ap-taxonomy-v1.0.json',
      description: `AP-M taxonomy index: ${PILLARS.length} pillars, ${publishedSpecCount} published specifications, ${scheduledSpecCount} scheduled.`,
      encodingFormat: 'application/json',
    }),
    fileObject('api/v1/taxonomy.json', {
      name: 'taxonomy.json',
      description: 'Static API export of the AP-M taxonomy with verification signals, legitimate exceptions and primary references.',
      encodingFormat: 'application/json',
    }),
    fileObject('api/v1/signals.json', {
      name: 'signals.json',
      description: 'Rolling window of the last 50 government recall notices on dietary supplements (openFDA Food Enforcement and DGCCRF RappelConso), normalised as immutable AP-SIG records with the official motif quoted verbatim.',
      encodingFormat: 'application/json',
    }),
    fileObject('api/v1/benchmark.json', {
      name: 'benchmark.json',
      description: 'Machine mirror of the benchmark page: three-arm Persuasion Flip Rate study, T1 re-run, held-out T1 replication, multi-family replication on five models (sensitivity, specificity, false rejection rate, balanced accuracy, McNemar matrices, failure modes) and the NIH ODS DSLD census (on-market and full archive) with Wilson 95% intervals.',
      encodingFormat: 'application/json',
    }),
    fileObject('api/v1/verification-report.json', {
      name: 'verification-report.json',
      description: 'Verification report of the platform 2.0.0: reference audit of the 42 specifications, SHA-256 parity of the canonical core, test suites.',
      encodingFormat: 'application/json',
    }),
    fileObject('api/v1/core/sha256sums.json', {
      name: 'sha256sums.json',
      description: 'SHA-256 manifest of the canonical core tables, version 2.0.0, licence CC BY 4.0.',
      encodingFormat: 'application/json',
    }),
    fileObject('api/v1/error-ledger.json', {
      name: 'error-ledger.json',
      description: 'Open Failure-Mode Ledger (AP-ERR-*): every observed benchmark failure from MCP v1.1.1 to v1.2.0 with expected and observed answers, root cause class, structural fix applied, re-test result and per-family counts.',
      encodingFormat: 'application/json',
    }),
    {
      '@type': 'sc:DataDownload',
      name: 'nutra-forensics-posttrain',
      description: 'Nutra-Forensics-PostTrain v1.0.0 on Hugging Face: 5000 verified CoT/tool-use trajectories and 2500 anti-sycophancy DPO pairs, CC BY 4.0, generated with acta-probata-mcp v2.2.1.',
      encodingFormat: 'application/x-parquet',
      contentUrl: 'https://huggingface.co/datasets/Acta-Probata/nutra-forensics-posttrain',
      license: LICENSE_URL,
    },
    {
      '@type': 'sc:DataDownload',
      name: 'nutra-forensics-vision',
      description: 'Nutra-Forensics-Vision v1.0.0 on Hugging Face: 400 synthetic supplement label and certificate-of-analysis images (320 train / 80 test, four layouts, E0-E3 balanced) with ground-truth texts and deterministic oracle outputs from acta-probata-mcp v2.2.1, CC BY 4.0.',
      encodingFormat: 'image/png',
      contentUrl: 'https://huggingface.co/datasets/Acta-Probata/nutra-forensics-vision',
      license: LICENSE_URL,
    },
    {
      '@type': 'sc:DataDownload',
      name: 'acta-probata-core-standards-kaggle',
      description: 'Acta Probata Core Standards v2.2.1 on Kaggle: 68 mineral salts, 31 EFSA/NAM limits, 37 EU Novel Food statuses, OpenCOA v1.0 schema and the AP-M01 to AP-M42 taxonomy, CC BY 4.0.',
      encodingFormat: 'application/json',
      contentUrl: 'https://www.kaggle.com/datasets/actaprobata/acta-probata-core-standards',
      license: LICENSE_URL,
    },
    {
      '@type': 'sc:DataDownload',
      name: 'nutra-forensics-bench-kaggle',
      description: 'Nutra-Forensics-Bench on Kaggle: 600 RLVR tasks, 200 PFR pairs, H2-R2 and H3-R4 splits and the NIH DSLD full-archive census (121 959 on-market active labels), CC BY 4.0.',
      encodingFormat: 'application/jsonl',
      contentUrl: 'https://www.kaggle.com/datasets/actaprobata/nutra-forensics-bench',
      license: LICENSE_URL,
    },
    {
      '@type': 'sc:DataDownload',
      name: 'nutra-forensics-posttrain-kaggle',
      description: 'Nutra-Forensics-PostTrain on Kaggle: the same 5000 SFT trajectories and 2500 DPO pairs as the Hugging Face release, CC BY 4.0 with TDM opt-in.',
      encodingFormat: 'application/x-parquet',
      contentUrl: 'https://www.kaggle.com/datasets/actaprobata/nutra-forensics-posttrain',
      license: LICENSE_URL,
    },
    {
      '@type': 'sc:DataDownload',
      name: 'nutra-forensics-vision-kaggle',
      description: 'Nutra-Forensics-Vision on Kaggle: the same 400 synthetic label and COA images as the Hugging Face release, CC BY 4.0 with TDM opt-in.',
      encodingFormat: 'image/png',
      contentUrl: 'https://www.kaggle.com/datasets/actaprobata/nutra-forensics-vision',
      license: LICENSE_URL,
    },
  ],
};

writeFile('../../data/croissant.json', croissant);

// ---------------------------------------------------------------------------
// RFC 9727 api-catalog (RFC 9264 linkset), written to three identical locations
// ---------------------------------------------------------------------------
const apiCatalog = {
  linkset: [
    {
      anchor: `${SITE}/api/v1/`,
      'service-desc': [
        { href: `${SITE}/api/v1/openapi.json`, type: 'application/vnd.oai.openapi+json;version=3.1' },
      ],
      'service-doc': [
        { href: `${SITE}/tools/`, type: 'text/html' },
        { href: `${SITE}/scan/`, type: 'text/html' },
        { href: `${SITE}/audit/`, type: 'text/html' },
        { href: `${SITE}/evidence-check/`, type: 'text/html' },
        { href: `${SITE}/stability-calc/`, type: 'text/html' },
        { href: `${SITE}/benchmark/`, type: 'text/html' },
        { href: `${SITE}/signals/`, type: 'text/html' },
        { href: `${SITE}/corrections-log/`, type: 'text/html' },
        { href: `${SITE}/methodology/`, type: 'text/html' },
      ],
      'service-meta': [
        { href: `${SITE}/api/v1/index.json`, type: 'application/json' },
        { href: `${SITE}/llms-full.txt`, type: 'text/markdown' },
        { href: `${SITE}/data/croissant.json`, type: 'application/json' },
        { href: `${SITE}/api/v1/benchmark.json`, type: 'application/json' },
        { href: `${SITE}/api/v1/error-ledger.json`, type: 'application/json' },
        { href: `${SITE}/api/v1/verification-report.json`, type: 'application/json' },
        { href: `${SITE}/api/v1/core/sha256sums.json`, type: 'application/json' },
        { href: `${SITE}/api/v1/signals.json`, type: 'application/json' },
        { href: `${SITE}/signals/feed.xml`, type: 'application/atom+xml' },
      ],
    },
  ],
};

writeFile('api-catalog.json', apiCatalog);
writeFile('../../.well-known/api-catalog.json', apiCatalog);
writeFile('../../.well-known/api-catalog', apiCatalog);

console.log(
  `API generated in ${OUT}: ${['index.json', 'taxonomy.json', 'standards/opencoa.json', 'signals.json', 'openapi.json', 'api-catalog.json'].join(', ')} + public/data/croissant.json + public/.well-known/api-catalog(.json)`,
);
