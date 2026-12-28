// CI coherence guards: no future metadata date, no drifted OpenCOA rule count, llms-full consistent, sitemap complete.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const DIST = new URL('../dist', import.meta.url).pathname;

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path, out);
    else out.push(path);
  }
  return out;
}

const files = existsSync(DIST) ? walk(DIST) : [];
const html = files.filter((path) => path.endsWith('.html'));
const llms = files.filter((path) => /llms.*\.txt$/.test(path));
const LEGAL_FUTURE = new Set(['2027-01-01', '2027-01-04', '2027-12-29', '2027-01-03']);

test('no verification or metadata date in the built site is in the future', () => {
  const today = new Date().toISOString().slice(0, 10);
  const patterns = [
    /"dateModified"\s*:\s*"(\d{4}-\d{2}-\d{2})/g,
    /"datePublished"\s*:\s*"(\d{4}-\d{2}-\d{2})/g,
    /<time datetime="(\d{4}-\d{2}-\d{2})"/g,
    /Verified (\d{4}-\d{2}-\d{2})/g,
  ];
  const offenders = [];
  for (const file of [...html, ...llms]) {
    const text = readFileSync(file, 'utf8');
    for (const pattern of patterns) {
      for (const match of text.matchAll(pattern)) {
        if (match[1] > today && !LEGAL_FUTURE.has(match[1])) offenders.push([file.slice(DIST.length), match[1]]);
      }
    }
  }
  assert.deepEqual(offenders, [], `future dates found: ${JSON.stringify(offenders.slice(0, 6))}`);
});

test('the OpenCOA rule count is harmonised across pages and digests', () => {
  const offenders = [];
  for (const file of [...html, ...llms]) {
    const rel = file.slice(DIST.length);
    if (rel.startsWith('/corrections-log/')) continue;
    const text = readFileSync(file, 'utf8');
    if (/Nine deterministic rules|six deterministic rules|\bsix rules\b/.test(text)) offenders.push(rel);
  }
  assert.deepEqual(offenders, []);
  const opencoa = readFileSync(join(DIST, 'standards', 'opencoa', 'index.html'), 'utf8');
  assert.ok(opencoa.includes('Ten deterministic rules'));
  assert.ok(opencoa.includes('cas_rn') || opencoa.includes('CAS RN control'));
});

test('llms-full.txt carries the current version and rule count', () => {
  const digest = readFileSync(join(DIST, 'llms-full.txt'), 'utf8');
  assert.ok(digest.includes('Ten deterministic rules'));
  assert.ok(digest.includes('cas_rn') || digest.includes('CAS RN control'));
  assert.ok(digest.includes('2.1.1'));
  assert.ok(/2\.1\.1/.test(digest));
});

test('robots.txt allows crawling and the sitemap covers every canonical page', () => {
  const robots = readFileSync(join(DIST, 'robots.txt'), 'utf8');
  assert.ok(/Allow:\s*\//.test(robots));
  assert.ok(!/Disallow:\s*\/\s*$/m.test(robots));
  const locs = files.filter((path) => /sitemap-\d+\.xml$/.test(path)).flatMap((path) => [...readFileSync(path, 'utf8').matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]));
  const urls = new Set(locs.map((loc) => loc.replace('https://actaprobata.org', '')));
  const pages = html
    .map((path) => `/${path.slice(DIST.length + 1).replace(/index\.html$/, '')}`.replace(/\/\/$/, '/'))
    .filter((path) => path !== '/404.html' && path !== '/404/');
  const orphans = pages.filter((page) => !urls.has(page));
  assert.deepEqual(orphans, []);
  assert.ok(urls.size >= pages.length);
});

test('OpenCOA page count and evidence-gate verdict rows stay consistent', () => {
  const gate = readFileSync(join(DIST, 'standards', 'evidence-gate', 'index.html'), 'utf8');
  for (const level of ['E0_ANOMALY_FLAGGED', 'E1_INSUFFICIENT_EVIDENCE', 'E2_PARTIALLY_DOCUMENTED', 'E3_DOCUMENTARY_VERIFIED']) {
    assert.ok(gate.includes(level), level);
  }
  assert.ok(gate.includes('state_or_private_threshold'));
  assert.ok(gate.includes('scientific_efsa_ul'));
  assert.ok(gate.includes('binding_eu_law'));
  assert.ok(gate.includes('pharmacopoeial_technical'));
});
