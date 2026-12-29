import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { PILLARS, SPECIFICATIONS } from '../src/data/api-source.mjs';

const ROOT = new URL('..', import.meta.url);
const readBuffer = (relative) => readFileSync(new URL(relative, ROOT));
const readText = (relative) => readBuffer(relative).toString('utf8');
const readJson = (relative) => JSON.parse(readText(relative));

test('api-catalog: RFC 9727 linkset identical at the three locations and no A2A agent card', () => {
  const wellKnown = readJson('public/.well-known/api-catalog.json');
  const wellKnownNoExt = readJson('public/.well-known/api-catalog');
  const apiCopy = readJson('public/api/v1/api-catalog.json');
  assert.deepEqual(wellKnown, wellKnownNoExt);
  assert.deepEqual(wellKnown, apiCopy);
  const link = wellKnown.linkset[0];
  assert.equal(link.anchor, 'https://actaprobata.org/api/v1/');
  assert.equal(link['service-desc'][0].href, 'https://actaprobata.org/api/v1/openapi.json');
  assert.equal(link['service-desc'][0].type, 'application/vnd.oai.openapi+json;version=3.1');
  assert.equal(link['service-doc'][0].href, 'https://actaprobata.org/tools/');
  for (const url of [
    'https://actaprobata.org/api/v1/index.json',
    'https://actaprobata.org/llms-full.txt',
    'https://actaprobata.org/data/croissant.json',
  ]) {
    assert.ok(link['service-meta'].some((entry) => entry.href === url), `service-meta missing ${url}`);
  }
  assert.equal(link['agent-card'], undefined);
});

test('croissant.json: Croissant 1.0 conformsTo, DOI citation, distribution sha256 and contentSize', () => {
  const croissant = readJson('public/data/croissant.json');
  assert.equal(croissant['@context']['@vocab'], 'https://schema.org/');
  assert.equal(croissant['@context'].cr, 'http://mlcommons.org/croissant/');
  assert.equal(croissant['@context'].dct, 'http://purl.org/dc/terms/');
  assert.equal(croissant['@context'].sc, 'https://schema.org/');
  assert.equal(croissant['dct:conformsTo'], 'http://mlcommons.org/croissant/1.0');
  assert.equal(croissant.license, 'https://creativecommons.org/licenses/by/4.0/');
  assert.match(croissant.citeAs, /10\.5281\/zenodo\.25690121/);

  const files = croissant.distribution;
  assert.equal(files.length, 14);
  assert.ok(files.some((entry) => entry.contentUrl === 'https://huggingface.co/datasets/Acta-Probata/nutra-forensics-posttrain'));
  assert.ok(files.some((entry) => entry.contentUrl === 'https://huggingface.co/datasets/Acta-Probata/nutra-forensics-vision'));
  for (const slug of ['acta-probata-core-standards', 'nutra-forensics-bench', 'nutra-forensics-posttrain', 'nutra-forensics-vision']) {
    assert.ok(files.some((entry) => entry.contentUrl === `https://www.kaggle.com/datasets/actaprobata/${slug}`), `kaggle mirror missing ${slug}`);
  }
  for (const relative of [
    'schemas/opencoa-v1.0.schema.json',
    'data/ap-taxonomy-v1.0.json',
    'api/v1/taxonomy.json',
    'api/v1/benchmark.json',
    'api/v1/error-ledger.json',
    'api/v1/signals.json',
    'api/v1/verification-report.json',
    'api/v1/core/sha256sums.json',
  ]) {
    const entry = files.find((item) => item.contentUrl === `https://actaprobata.org/${relative}`);
    assert.ok(entry, `distribution missing ${relative}`);
    assert.equal(entry['@type'], 'cr:FileObject');
    const buffer = readBuffer(`public/${relative}`);
    assert.equal(entry.sha256, createHash('sha256').update(buffer).digest('hex'), `sha256 mismatch for ${relative}`);
    assert.equal(entry.contentSize, String(buffer.length), `contentSize mismatch for ${relative}`);
  }
});

test('llms-full.txt: 42 AP-M codes, Zenodo DOI and the five numbered sections', () => {
  const text = readText('public/llms-full.txt');
  for (let index = 1; index <= 42; index += 1) {
    const code = `AP-M${String(index).padStart(2, '0')}`;
    assert.ok(text.includes(code), `llms-full missing ${code}`);
    assert.ok(text.includes(`# ${code} · `), `llms-full missing the ${code} section heading`);
  }
  assert.ok(text.includes('10.5281/zenodo.25690121'));
  assert.ok(text.includes('10.5281/zenodo.25690120'));
  for (const heading of [
    '01 · Technical Definition',
    '02 · Arithmetic or Regulatory Mechanism',
    '03 · Objective Verification Signals',
    '04 · Legitimate Exceptions & Boundaries',
    '05 · Primary References',
  ]) {
    assert.ok(text.includes(heading), `llms-full missing heading ${heading}`);
  }
  assert.ok(text.includes('Charter & Editorial Governance'));
  for (const pillar of PILLARS) {
    assert.ok(text.includes(`${pillar.id} · ${pillar.name}`), `llms-full missing pillar ${pillar.id}`);
  }
});

test('AP-M17: K-YBGL and McCleary & Draga present; AOAC 995.16 not presented as a fungal method', () => {
  const source = readText('src/pages/specs/ap-m17.astro');
  assert.match(source, /K-YBGL/);
  assert.match(source, /McCleary/);
  assert.match(source, /AOAC 995\.16 is not a fungal method/i);
  const llms = readText('public/llms-full.txt');
  assert.match(llms, /K-YBGL/);
  assert.match(llms, /McCleary/);
});

test('llms-full.txt: every published specification keeps its five numbered sections (no tag-strip truncation)', () => {
  const text = readText('public/llms-full.txt');
  for (const heading of [
    '## 01 · Technical Definition',
    '## 02 · Arithmetic or Regulatory Mechanism',
    '## 03 · Objective Verification Signals',
    '## 04 · Legitimate Exceptions',
    '## 05 · Primary References',
  ]) {
    const count = text.split(heading).length - 1;
    assert.equal(count, SPECIFICATIONS.length, `${heading} appears ${count} times`);
  }
  assert.ok(text.includes('USP <2232>'), 'a literal comparison sign in the prose must survive the HTML to Markdown conversion');
});

test('six pillar pages exist with CollectionPage JSON-LD and published specification links', () => {
  const expected = {
    'pillars/dosing': ['ap-m01', 'ap-m02', 'ap-m03', 'ap-m07', 'ap-m08', 'ap-m09', 'ap-m10'],
    'pillars/coa-analytics': ['ap-m04', 'ap-m05', 'ap-m11', 'ap-m12', 'ap-m13', 'ap-m14', 'ap-m15', 'ap-m16', 'ap-m17'],
    'pillars/clinical-evidence': ['ap-m06', 'ap-m18', 'ap-m19', 'ap-m20', 'ap-m21', 'ap-m22', 'ap-m23', 'ap-m24'],
    'pillars/formulation-physics': ['ap-m25', 'ap-m26', 'ap-m27', 'ap-m28', 'ap-m29', 'ap-m30', 'ap-m31', 'ap-m32'],
    'pillars/regulatory': ['ap-m33', 'ap-m34', 'ap-m35', 'ap-m36', 'ap-m37'],
    'pillars/commercial-patterns': ['ap-m38', 'ap-m39', 'ap-m40', 'ap-m41', 'ap-m42'],
  };
  for (const [route, specs] of Object.entries(expected)) {
    const file = `src/pages/${route}.astro`;
    assert.ok(existsSync(new URL(file, ROOT)), `missing ${file}`);
    const source = readText(file);
    assert.match(source, /'@type': 'CollectionPage'/);
    const linked = [...source.matchAll(/href="\/specs\/(ap-m\d+)\//g)].map((match) => match[1]);
    for (const slug of specs) {
      assert.ok(linked.includes(slug), `${route} missing link to ${slug}`);
    }
    const allowed = new Set(specs);
    for (const slug of linked) {
      assert.ok(allowed.has(slug), `${route} links ${slug} which is not published in this pillar`);
    }
  }
});

test('42 published specification pages exist, with a chunk-ready lede and five numbered headings', () => {
  for (const spec of SPECIFICATIONS) {
    const slug = spec.canonical_url.replace('https://actaprobata.org/specs/', '').replace(/\/$/, '');
    const file = `src/pages/specs/${slug}.astro`;
    assert.ok(existsSync(new URL(file, ROOT)), `missing ${file}`);
    const source = readText(file);
    assert.match(source, /<p class="lede">/);
    for (const heading of [
      '01 · Technical Definition',
      '02 · Arithmetic or Regulatory Mechanism',
      '03 · Objective Verification Signals',
      '04 · Legitimate Exceptions &amp; Boundaries',
      '05 · Primary References',
    ]) {
      assert.ok(source.includes(heading), `${slug} missing heading ${heading}`);
    }
    assert.ok(source.includes('<table>'), `${slug} has no table`);
    assert.ok(source.includes(`href="/pillars/`), `${slug} has no pillar link`);
  }
});
