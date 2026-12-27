/**
 * Generates the static, machine-readable API under public/api/v1/ from the single source
 * of truth in src/data/api-source.mjs. Run automatically before every build (prebuild).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  API_VERSION,
  LICENSE_URL,
  OPENCOA_STANDARD,
  PILLARS,
  REGISTRY_SCHEMA,
  SITE,
  SPECIFICATIONS,
  UPDATED_AT,
} from '../src/data/api-source.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const OUT = join(ROOT, 'public', 'api', 'v1');

function writeFile(relativePath, data) {
  const target = join(OUT, relativePath);
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, JSON.stringify(data, null, 2) + '\n', 'utf8');
  return target;
}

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
    path: '/api/v1/registry.json',
    url: `${SITE}/api/v1/registry.json`,
    description: 'Pre-launch data schema of the Public Evidence Ledger (entries empty by design).',
    updated_at: UPDATED_AT,
  },
  {
    path: '/api/v1/openapi.json',
    url: `${SITE}/api/v1/openapi.json`,
    description: 'OpenAPI 3.1.0 description of every read-only endpoint on this site.',
    updated_at: UPDATED_AT,
  },
];

writeFile('index.json', {
  name: 'Acta Probata Static API',
  api_version: API_VERSION,
  description:
    'Read-only static JSON endpoints published by Acta Probata: forensic taxonomy, OpenCOA v1.0 metadata and the pre-launch registry schema.',
  license: LICENSE_URL,
  charter_url: `${SITE}/charter/`,
  openapi_url: `${SITE}/api/v1/openapi.json`,
  doi: OPENCOA_STANDARD.doi,
  concept_doi: OPENCOA_STANDARD.concept_doi,
  zenodo_url: OPENCOA_STANDARD.zenodo_url,
  repository_url: OPENCOA_STANDARD.repository_url,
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
});

writeFile('standards/opencoa.json', {
  api_version: API_VERSION,
  updated_at: UPDATED_AT,
  license: LICENSE_URL,
  ...OPENCOA_STANDARD,
});

writeFile('registry.json', {
  api_version: API_VERSION,
  license: LICENSE_URL,
  ...REGISTRY_SCHEMA,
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
    { name: 'registry', description: 'Public Evidence Ledger schema.' },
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
    '/api/v1/registry.json': {
      get: {
        operationId: 'getRegistrySchema',
        tags: ['registry'],
        summary: 'Public Evidence Ledger schema',
        description: 'Pre-launch data schema of the future registry; the entries array is empty by design.',
        responses: {
          200: jsonResponse('#/components/schemas/RegistrySchema', 'Registry schema document.'),
        },
      },
    },
  },
  components: {
    schemas: {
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
                scope: { type: 'string' },
                specifications: { type: 'array', items: { type: 'string' } },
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
      RegistrySchema: {
        type: 'object',
        required: ['schema_version', 'status', 'entry_schema', 'entries'],
        properties: {
          schema_version: { type: 'string' },
          status: { type: 'string' },
          name: { type: 'string' },
          description: { type: 'string' },
          methodology_url: { type: 'string', format: 'uri' },
          pre_publication_notice_days: { type: 'integer' },
          license: { type: 'string', format: 'uri' },
          entry_schema: { type: 'object' },
          entries: { type: 'array' },
        },
      },
    },
  },
};

writeFile('openapi.json', openapi);

console.log(`API generated in ${OUT}: ${['index.json', 'taxonomy.json', 'standards/opencoa.json', 'registry.json', 'openapi.json'].join(', ')}`);
