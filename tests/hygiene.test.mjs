import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SCHEDULED_PILLARS } from '../src/lib/scan-engine.mjs';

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
  assert.ok(llms.includes('32 published'));
  assert.ok(!/six published specifications|AP-M01 to AP-M06/.test(llms));

  const dataset = JSON.parse(read('public/data/ap-taxonomy-v1.0.json'));
  assert.equal(dataset.specifications.length, 32);
  assert.equal(dataset.count, 32);
  assert.equal(dataset.identifiers_total, 42);
  const api = JSON.parse(read('public/api/v1/taxonomy.json'));
  assert.equal(api.specifications.length, 32);
  assert.equal(api.map.length, 42);
});

test('scan: scheduled identifiers link to their pillar, never to a missing /specs/ page', () => {
  assert.deepEqual(Object.keys(SCHEDULED_PILLARS).sort(), ['AP-M33', 'AP-M36']);
  assert.equal(SCHEDULED_PILLARS['AP-M33'].href, '/pillars/regulatory/');
  assert.equal(SCHEDULED_PILLARS['AP-M36'].href, '/pillars/regulatory/');

  const page = read('src/pages/scan.astro');
  assert.match(page, /Scheduled · see Pillar/);
  assert.ok(page.includes('/pillars/regulatory/'));
  assert.ok(page.includes('/specs/ap-m25/'), 'AP-M25 is published and must link to its page');
  for (const dead of ['/specs/ap-m33/', '/specs/ap-m36/']) {
    assert.ok(!page.includes(dead), `dead scheduled link present: ${dead}`);
  }
  for (const dead of ['AP-M18', 'AP-M38', 'AP-M42']) {
    assert.ok(!page.includes(`/specs/${dead.toLowerCase()}/`), 'no link to a scheduled identifier');
  }
  assert.ok(existsSync(join(ROOT, 'src/pages/pillars/formulation-physics.astro')));
});
