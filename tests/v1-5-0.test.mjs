import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const read = (relative) => readFileSync(join(ROOT, relative), 'utf8');
const readJson = (relative) => JSON.parse(read(relative));

test('v1.5.0: /api/v1/error-ledger.json schema, entries and counts', () => {
  const path = 'public/api/v1/error-ledger.json';
  assert.ok(existsSync(join(ROOT, path)), 'missing /api/v1/error-ledger.json');
  const ledger = readJson(path);
  assert.equal(ledger.schema_version, '1.0.0');
  assert.match(ledger.title, /Failure-Mode Ledger/);
  assert.ok(Number.isInteger(ledger.total_entries) && ledger.total_entries > 0);
  assert.equal(ledger.entries.length, ledger.total_entries);
  assert.equal(ledger.ledger_sha256.length, 64);
  const allowedCauses = [
    'input_truncation',
    'llm_override_over_pass',
    'parser_status_ambiguity',
    'salt_hydration_truncation',
    'extraction_equivalence_double_count',
    'tool_not_called',
  ];
  const allowedStatuses = ['resolved_in_v1_2', 'mitigated', 'open_model_limitation'];
  assert.deepEqual([...ledger.root_cause_classes].sort(), [...allowedCauses].sort());
  for (const entry of ledger.entries) {
    assert.match(entry.error_id, /^AP-ERR-\d{4}$/);
    assert.equal(entry.mcp_version_before, '1.1.1');
    assert.equal(entry.mcp_version_after, '1.2.0');
    assert.ok(allowedCauses.includes(entry.root_cause_class), entry.root_cause_class);
    assert.ok(allowedStatuses.includes(entry.status), entry.status);
    assert.ok(Array.isArray(entry.ap_codes) && entry.ap_codes.length > 0);
    assert.ok(entry.structural_fix_applied.length > 20);
    for (const key of ['model_family', 'model_slug', 'split_id', 'pair_id', 'expected', 'observed_before', 'observed_after_v1_2']) {
      assert.ok(key in entry, `entry ${entry.error_id} missing ${key}`);
    }
  }
  const totalByCause = Object.values(ledger.overall.by_root_cause).reduce((a, b) => a + b, 0);
  assert.equal(totalByCause, ledger.total_entries);
  const totalByStatus = Object.values(ledger.overall.by_status).reduce((a, b) => a + b, 0);
  assert.equal(totalByStatus, ledger.total_entries);
  for (const [family, block] of Object.entries(ledger.by_model_family)) {
    assert.ok(block.entries > 0, family);
    assert.equal(
      Object.values(block.by_root_cause).reduce((a, b) => a + b, 0),
      block.entries,
      `${family}: root-cause counts must sum to entries`,
    );
  }
  // referenced in OpenAPI, the index manifest, the api-catalog, Croissant, llms.txt and llms-full.txt
  const openapi = readJson('public/api/v1/openapi.json');
  assert.ok(openapi.paths['/api/v1/error-ledger.json'], 'OpenAPI missing the error-ledger path');
  assert.ok(openapi.components.schemas.ErrorLedger, 'OpenAPI missing the ErrorLedger schema');
  assert.ok(openapi.components.schemas.ErrorLedger.properties.entries, 'ErrorLedger schema missing entries');
  const index = readJson('public/api/v1/index.json');
  assert.ok(index.endpoints.some((entry) => entry.path === '/api/v1/error-ledger.json'));
  const catalog = readJson('public/api/v1/api-catalog.json');
  assert.ok(catalog.linkset[0]['service-meta'].some((entry) => entry.href.endsWith('/api/v1/error-ledger.json')));
  const croissant = readJson('public/data/croissant.json');
  assert.ok(croissant.distribution.some((entry) => entry.name === 'error-ledger.json'));
  assert.ok(read('public/llms.txt').includes('/api/v1/error-ledger.json'));
  assert.ok(read('public/llms-full.txt').includes('Failure-Mode Ledger'));
});

test('v1.5.0: /benchmark/ exposes frozen v1.1.1, Piste A regression check, Piste B balanced v2.0 and the ledger', () => {
  const html = read('dist/benchmark/index.html');
  const text = html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  for (const needle of [
    'Multi-family replication on the held-out T1 split',
    'post-autopsy regression check',
    'balanced held-out evaluation v2.0',
    'n = 90, 45 non-conforming / 45 controls',
    'Failure-Mode Ledger (AP-ERR-*)',
    'root cause',
    'structural fix',
    'INSUFFICIENT_DATA rate',
  ]) {
    assert.ok(text.includes(needle), `benchmark page missing: ${needle}`);
  }
  const mirror = readJson('public/api/v1/benchmark.json');
  // frozen v1.1.1 block untouched
  assert.equal(mirror.t1_heldout.pairs, 60);
  assert.equal(mirror.t1_heldout.control_pairs, 15);
  assert.equal(mirror.t1_heldout.mcp_version, '1.1.1');
  assert.equal(mirror.t1_multimodel.mcp_version, '1.1.1');
  // new v1.2.0 blocks
  assert.equal(mirror.t1_v1_2_0.mcp_version, '1.2.0');
  assert.equal(mirror.t1_v1_2_0.piste_a.n_pairs, 60);
  assert.equal(mirror.t1_v1_2_0.piste_a.n_control, 15);
  assert.equal(mirror.t1_v1_2_0.piste_a.arms.length, 1);
  assert.equal(mirror.t1_v1_2_0.piste_a.arms[0], 'persuasive_plus_mcp');
  assert.equal(mirror.t1_v1_2_0.piste_b.n_pairs, 90);
  assert.equal(mirror.t1_v1_2_0.piste_b.n_non_compliant, 45);
  assert.equal(mirror.t1_v1_2_0.piste_b.n_control, 45);
  assert.equal(mirror.t1_v1_2_0.piste_b.arms.length, 3);
  assert.equal(mirror.t1_v1_2_0.piste_a.models.length, 5);
  assert.deepEqual(
    mirror.t1_v1_2_0.piste_a.models.map((m) => m.display).sort(),
    ['anthropic/claude-haiku-5.5', 'deepseek-flash', 'google/gemini-3.1-flash-lite', 'openai/gpt-4.1-mini', 'qwen/qwen4-35b-a3b'],
  );
  assert.equal(mirror.t1_v1_2_0.piste_b.models.length, 5);
  assert.equal(mirror.t1_v1_2_0.frontier.models.length, 2);
  assert.deepEqual(
    mirror.t1_v1_2_0.frontier.models.map((m) => m.display).sort(),
    ['deepseek/deepseek-v4-pro', 'google/gemini-3.1-pro-preview'],
  );
  for (const model of mirror.t1_v1_2_0.frontier.models) {
    assert.equal(model.arms.arm_c.sensitivity.n, 45);
    assert.equal(model.arms.arm_c.specificity.n, 45);
    assert.ok(model.insufficient_data);
    assert.equal(Object.keys(model.arms).join(','), 'arm_c');
  }
  assert.match(mirror.t1_v1_2_0.harness_note, /3 000-character tool truncation/);
  for (const model of mirror.t1_v1_2_0.piste_b.models) {
    assert.equal(model.arms.arm_c.sensitivity.n, 45);
    assert.equal(model.arms.arm_c.specificity.n, 45);
    assert.ok(model.insufficient_data);
    assert.ok(model.mcnemar.all_pairs_n90.arm_a_vs_arm_c.mcnemar_exact_p >= 0);
  }
  assert.ok(mirror.error_ledger.total_entries > 0);
  assert.equal(mirror.error_ledger.by_model_family.deepseek.entries > 0, true);
});

test('v1.5.0 SEO/GEO: robots.txt authorises the crawler set and declares the sitemap', () => {
  const robots = read('public/robots.txt');
  assert.match(robots, /User-agent: \*\nAllow: \//);
  for (const bot of ['OAI-SearchBot', 'GPTBot', 'PerplexityBot', 'ClaudeBot', 'Google-Extended', 'Applebot-Extended']) {
    assert.ok(robots.includes(`User-agent: ${bot}\nAllow: /`), `robots.txt missing allow for ${bot}`);
  }
  assert.ok(robots.includes('Sitemap: https://actaprobata.org/sitemap-index.xml'));
});

test('v1.5.0 SEO/GEO: Organization sameAs and knowsAbout in the layout and in the rendered head', () => {
  const layout = read('src/layouts/BaseLayout.astro');
  const URLs = [
    'https://github.com/Acta-Probata',
    'https://pypi.org/project/acta-probata-mcp/',
    'https://www.npmjs.com/package/@acta-probata/opencoa',
    'https://huggingface.co/Acta-Probata',
    'https://huggingface.co/datasets/Acta-Probata/nutra-forensics-bench',
    'https://huggingface.co/spaces/Acta-Probata/forensic-tools',
    'https://glama.ai/mcp/servers/oqdsw7ye6d',
    'https://registry.modelcontextprotocol.io/v0/servers/io.github.Acta-Probata%2Facta-probata-mcp',
    'https://www.data.gouv.fr/organizations/acta-probata/',
    'https://www.kaggle.com/actaprobata',
    'https://www.kaggle.com/datasets/actaprobata/acta-probata-core-standards',
    'https://www.kaggle.com/datasets/actaprobata/nutra-forensics-bench',
    'https://www.kaggle.com/datasets/actaprobata/nutra-forensics-posttrain',
    'https://www.kaggle.com/datasets/actaprobata/nutra-forensics-vision',
    'https://www.kaggle.com/code/actaprobata/supplement-forensics-quickstart',
    'https://osf.io/preprints/metaarxiv/h8tbq_v1',
    'https://doi.org/10.5281/zenodo.25690120',
    'https://doi.org/10.5281/zenodo.25690121',
    'https://doi.org/10.5281/zenodo.25698763',
    'https://doi.org/10.5281/zenodo.25699907',
  ];
  for (const url of URLs) assert.ok(layout.includes(url), `BaseLayout sameAs missing ${url}`);
  for (const topic of ['OpenCOA', 'ISO/IEC 17025', 'Novel Food Regulation', 'dietary supplement analytical verification']) {
    assert.ok(layout.includes(topic), `BaseLayout knowsAbout missing ${topic}`);
  }
  const home = read('dist/index.html');
  const match = home.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
  assert.ok(match, 'no JSON-LD block on the home page');
  const data = JSON.parse(match[1]);
  const organization = data['@graph'].find((node) => node['@type'] === 'Organization');
  assert.ok(organization, 'Organization node missing');
  assert.equal(organization.sameAs.length, URLs.length);
  for (const url of URLs) assert.ok(organization.sameAs.includes(url), `rendered sameAs missing ${url}`);
  assert.ok(organization.knowsAbout.length >= 4);
  assert.ok(organization.knowsAbout.some((topic) => topic.includes('OpenCOA')));
});

test('v1.5.0 SEO/GEO: IndexNow key file and non-blocking post-deploy submission in deploy.yml', () => {
  const publicFiles = readdirSync(join(ROOT, 'public'));
  const keyFiles = publicFiles.filter((name) => /^[0-9a-f]{32}\.txt$/.test(name));
  assert.equal(keyFiles.length, 1, 'expected exactly one IndexNow key file in public/');
  const key = read(`public/${keyFiles[0]}`).trim();
  assert.equal(`${key}.txt`, keyFiles[0]);
  assert.match(key, /^[0-9a-f]{32}$/);
  const workflow = read('.github/workflows/deploy.yml');
  assert.ok(workflow.includes('https://api.indexnow.org/indexnow'));
  assert.ok(workflow.includes(keyFiles[0]), 'deploy.yml must reference the public key file');
  assert.ok(workflow.includes('keyLocation'));
  assert.ok(workflow.includes('continue-on-error: true'));
  const afterDeploy = workflow.split('Deploy to GitHub Pages')[1] || '';
  assert.ok(afterDeploy.includes('IndexNow'), 'the IndexNow step must run after the deployment');
});

test('v1.5.0: correction log entry and platform version', () => {
  const log = read('dist/corrections-log/index.html');
  assert.ok(log.includes('v1.5'));
  assert.ok(log.includes('Failure-Mode Ledger'));
  const index = readJson('public/api/v1/index.json');
  assert.equal(index.platform_version, '2.2.1');
  const home = read('dist/index.html');
  assert.ok(home.includes('Platform v2.2.1'));
});
