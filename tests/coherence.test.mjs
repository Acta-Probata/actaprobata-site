/**
 * Global coherence gate. Runs on the generated artefacts and on the built dist/ tree.
 * A single divergence fails the suite and therefore the deployment workflow.
 *
 * Scope: 42 identifiers AP-M01 to AP-M42, 42 published, 0 scheduled, across the machine
 * artefacts and the six pillar pages; no residual count string in the served pages; every
 * identifier cited by a tool exists as published; Croissant hashes match the built files.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIST = join(ROOT, 'dist');

const read = (relative) => readFileSync(join(ROOT, relative), 'utf8');
const readJson = (relative) => JSON.parse(read(relative));

const ALL_IDS = Array.from({ length: 42 }, (_, index) => `AP-M${String(index + 1).padStart(2, '0')}`);
const PILLAR_ROUTES = [
  'formulation-physics',
  'regulatory',
  'commercial-patterns',
  'dosing',
  'coa-analytics',
  'clinical-evidence',
];

function distHtml(route) {
  const full = join(DIST, route, 'index.html');
  assert.ok(existsSync(full), `dist/${route}/index.html is missing: run npm run build before the test suite`);
  return readFileSync(full, 'utf8');
}

test('coherence: machine artefacts expose 42 identifiers, 42 published, 0 scheduled', () => {
  const api = readJson('public/api/v1/taxonomy.json');
  const dataset = readJson('public/data/ap-taxonomy-v1.0.json');

  for (const [label, doc] of [['/api/v1/taxonomy.json', api], ['/data/ap-taxonomy-v1.0.json', dataset]]) {
    assert.equal(doc.specifications.length, 42, `${label}: 42 published specifications expected`);
    assert.deepEqual(
      doc.specifications.map((entry) => entry.id),
      ALL_IDS,
      `${label}: the specification list must be exactly AP-M01 to AP-M42`,
    );
    assert.equal(doc.map.length, 42, `${label}: the identifier map must hold 42 entries`);
    assert.deepEqual(doc.map.map((entry) => entry.id), ALL_IDS, `${label}: map ids must be AP-M01 to AP-M42`);
    const published = doc.map.filter((entry) => entry.status === 'published');
    const scheduled = doc.map.filter((entry) => entry.status === 'scheduled');
    assert.equal(published.length, 42, `${label}: 42 published identifiers expected`);
    assert.equal(scheduled.length, 0, `${label}: 0 scheduled identifiers expected`);
    for (const pillar of doc.pillars) {
      assert.equal(pillar.scheduled.length, 0, `${label}: pillar ${pillar.id} still lists a scheduled identifier`);
      assert.ok(pillar.published.length > 0, `${label}: pillar ${pillar.id} lists no published identifier`);
    }
    const total = doc.pillars.reduce((sum, pillar) => sum + pillar.published.length, 0);
    assert.equal(total, 42, `${label}: the six pillars must sum to 42 published identifiers`);
  }
});

test('coherence: llms-full.txt carries the 42 specification sections', () => {
  const text = read('public/llms-full.txt');
  for (const id of ALL_IDS) {
    assert.ok(text.includes(`# ${id} · `), `llms-full.txt: section heading for ${id} is missing`);
  }
  assert.ok(text.includes('42 published'), 'llms-full.txt: the published count is not stated');
  const headings = text
    .split('\n')
    .filter((line) => /^# AP-M\d\d · /.test(line))
    .map((line) => line.slice(2, 8));
  assert.equal(new Set(headings).size, 42, 'llms-full.txt: the 42 specification identifiers must each have a heading');
});

test('coherence: the six pillar pages expose the 42 published identifiers and no scheduled badge', () => {
  const seen = new Set();
  for (const route of PILLAR_ROUTES) {
    const html = distHtml(`pillars/${route}`);
    const linked = [...html.matchAll(/href="\/specs\/(ap-m\d\d)\/"/g)].map((match) => match[1].toUpperCase());
    assert.ok(linked.length > 0, `pillars/${route}: no specification link found`);
    for (const id of new Set(linked)) seen.add(id);
    assert.ok(
      !/badge-neutral[^>]*>\s*Scheduled/i.test(html),
      `pillars/${route}: a Scheduled badge is still rendered`,
    );
    assert.ok(
      !html.includes('Scheduled — identifier reserved'),
      `pillars/${route}: residual placeholder row for a reserved identifier`,
    );
    const hasPart = html.match(/"hasPart":\s*(\[[\s\S]*?\])/) ?? html.match(/hasPart[\s\S]{0,40}/);
    assert.ok(hasPart, `pillars/${route}: CollectionPage hasPart is missing from the JSON-LD`);
  }
  assert.equal(seen.size, 42, 'the six pillar pages must cover AP-M01 to AP-M42 exactly once each');
  assert.deepEqual([...seen].sort(), ALL_IDS);
});

test('coherence: no served page carries a residual count string or a scheduled placeholder', () => {
  const routes = [
    '.',
    'taxonomy',
    'tools',
    'scan',
    'audit',
    'coa-check',
    'evidence-check',
    'stability-calc',
    'corrections-log',
    'standards/opencoa',
    ...PILLAR_ROUTES.map((route) => `pillars/${route}`),
  ];
  const forbidden = ['17 published', '24 published', '32 published', 'Scheduled — identifier reserved', 'identifier reserved'];
  for (const route of routes) {
    const html = distHtml(route);
    for (const needle of forbidden) {
      assert.ok(!html.includes(needle), `/${route}: residual string "${needle}" found in the served page`);
    }
  }
});

test('coherence: every AP-Mxx cited by a tool exists as published in taxonomy.json', () => {
  const api = readJson('public/api/v1/taxonomy.json');
  const statusById = Object.fromEntries(api.map.map((entry) => [entry.id, entry.status]));
  const tools = ['scan', 'audit', 'coa-check', 'evidence-check', 'stability-calc'];
  let cited = 0;
  for (const tool of tools) {
    const html = distHtml(tool);
    const ids = new Set([...html.matchAll(/\bAP-M(\d{2})\b/g)].map((match) => `AP-M${match[1]}`));
    for (const id of ids) {
      cited += 1;
      assert.equal(
        statusById[id],
        'published',
        `/${tool} cites ${id} which is not published in /api/v1/taxonomy.json`,
      );
    }
  }
  assert.ok(cited > 10, 'expected the tools to cite the specification identifiers');
});

test('coherence: croissant.json hashes and sizes match the built files byte for byte', () => {
  const croissant = readJson('public/data/croissant.json');
  assert.equal(croissant.distribution.length, 3, 'croissant distribution must list three files');
  for (const entry of croissant.distribution) {
    const url = new URL(entry.contentUrl);
    const relative = url.pathname.replace(/^\//, '');
    const built = join(DIST, relative);
    assert.ok(existsSync(built), `dist/${relative} is missing`);
    const bytes = readFileSync(built);
    assert.equal(
      createHash('sha256').update(bytes).digest('hex'),
      entry.sha256,
      `croissant sha256 mismatch for ${relative}`,
    );
    assert.equal(String(bytes.length), entry.contentSize, `croissant contentSize mismatch for ${relative}`);
  }
});

test('coherence: the sitemap lists the 42 specification pages and the six pillar pages', () => {
  const sitemap = readFileSync(join(DIST, 'sitemap-0.xml'), 'utf8');
  for (const id of ALL_IDS) {
    assert.ok(sitemap.includes(`/specs/${id.toLowerCase()}/`), `sitemap: missing ${id}`);
  }
  for (const route of PILLAR_ROUTES) {
    assert.ok(sitemap.includes(`/pillars/${route}/`), `sitemap: missing pillar ${route}`);
  }
});

test('coherence: the dist tree carries no orphan specification page', () => {
  const built = readdirSync(join(DIST, 'specs')).filter((name) => /^ap-m\d\d$/.test(name));
  assert.equal(built.length, 42, 'dist/specs must hold exactly 42 specification pages');
  assert.deepEqual(built.sort(), ALL_IDS.map((id) => id.toLowerCase()));
});
