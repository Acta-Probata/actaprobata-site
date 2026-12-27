import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const read = (relative) => readFileSync(join(ROOT, relative), 'utf8');

function walk(dir, files = []) {
  for (const entry of readdirSync(join(ROOT, dir))) {
    const full = join(ROOT, dir, entry);
    if (statSync(full).isDirectory()) walk(join(dir, entry), files);
    else files.push(join(dir, entry));
  }
  return files;
}

test('CSP meta: strict self policy with wasm-unsafe-eval and no third-party origin', () => {
  const layout = read('src/layouts/BaseLayout.astro');
  const match = layout.match(/const CSP_BASE =\s*\n?\s*"([^"]+)"/);
  assert.ok(match, 'CSP_BASE constant missing in BaseLayout.astro');
  const policy = match[1];
  assert.ok(layout.includes('content={CSP}'), 'the meta tag must render the computed CSP');
  assert.ok(layout.includes('cspConnectExtra = \'\''), 'cspConnectExtra must default to empty');
  assert.match(policy, /default-src 'self'/);
  assert.match(policy, /script-src 'self' 'wasm-unsafe-eval'/);
  assert.ok(!/unsafe-inline/.test(policy.split('script-src')[1]?.split(';')[0] ?? ''), 'script-src must not allow unsafe-inline');
  assert.ok(!/unsafe-eval'(?!.*wasm)/.test(policy.replace("'wasm-unsafe-eval'", '')), 'plain unsafe-eval must not be allowed');
  assert.ok(!/https?:\/\//.test(policy), 'CSP must not whitelist a remote origin');
  assert.match(policy, /object-src 'none'/);
  assert.match(policy, /worker-src 'self'/);
});

test('no unsafe DOM sinks in client code (innerHTML, outerHTML, insertAdjacentHTML, document.write)', () => {
  const files = walk('src').filter((file) => ['.astro', '.mjs', '.js', '.ts'].includes(extname(file)));
  assert.ok(files.length > 30);
  const offenders = [];
  for (const file of files) {
    const text = read(file);
    for (const sink of ['innerHTML', 'outerHTML', 'insertAdjacentHTML', 'document.write']) {
      if (text.includes(sink)) offenders.push(`${file}: ${sink}`);
    }
  }
  assert.deepEqual(offenders, []);
});

test('taxonomy hygiene: no page still announces six published specifications', () => {
  const root = read('src/pages/index.astro');
  assert.ok(!/six specifications|6 published|six published/i.test(root));
  const llms = read('public/llms.txt');
  assert.ok(llms.includes('42 published'));
  assert.ok(!/six published specifications|AP-M01 to AP-M06/.test(llms));

  const dataset = JSON.parse(read('public/data/ap-taxonomy-v1.0.json'));
  assert.equal(dataset.specifications.length, 42);
  assert.equal(dataset.count, 42);
  assert.equal(dataset.identifiers_total, 42);
  const api = JSON.parse(read('public/api/v1/taxonomy.json'));
  assert.equal(api.specifications.length, 42);
  assert.equal(api.map.length, 42);
});

test('scan: no scheduled marker remains, AP-M33 and AP-M36 link to their published pages', () => {
  const page = read('src/pages/scan.astro');
  assert.ok(!page.includes('Scheduled'), 'no Scheduled marker may remain in /scan');
  assert.ok(page.includes('/specs/ap-m33/'), 'AP-M33 must link to its published page');
  assert.ok(page.includes('/specs/ap-m36/'), 'AP-M36 must link to its published page');
  assert.ok(page.includes('/specs/ap-m25/'), 'AP-M25 is published and must link to its page');
  assert.ok(existsSync(join(ROOT, 'src/pages/pillars/formulation-physics.astro')));
});

test('tools page: no scheduled or roadmap placeholder, five live tools listed', () => {
  const page = read('src/pages/tools.astro');
  assert.ok(!/Scheduled\.span|Scheduled\.badge/.test(page));
  for (const route of ['/coa-check/', '/scan/', '/audit/', '/evidence-check/', '/stability-calc/']) {
    assert.ok(page.includes(route), `tools page missing ${route}`);
  }
  assert.ok(page.includes('/corrections-log/'));
});
