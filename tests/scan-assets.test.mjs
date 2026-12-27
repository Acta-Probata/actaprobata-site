import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';

const ROOT = new URL('..', import.meta.url);
const readText = (relative) => readFileSync(new URL(relative, ROOT), 'utf8');

test('OCR assets: worker, core builds, english model and licence notes are self-hosted', () => {
  const required = [
    'public/ocr/worker.min.js',
    'public/ocr/tesseract-core-simd-lstm.wasm.js',
    'public/ocr/tesseract-core-simd-lstm.wasm',
    'public/ocr/tesseract-core-lstm.wasm.js',
    'public/ocr/tesseract-core-lstm.wasm',
    'public/ocr/eng.traineddata.gz',
    'public/ocr/LICENSE-tesseract.js.txt',
    'public/ocr/LICENSE-tesseract-core.txt',
    'public/ocr/LICENSE-tessdata_fast.txt',
    'public/ocr/README.txt',
  ];
  for (const relative of required) {
    assert.ok(existsSync(new URL(relative, ROOT)), `missing ${relative}`);
    assert.ok(statSync(new URL(relative, ROOT)).size > 100, `empty ${relative}`);
  }
  const model = statSync(new URL('public/ocr/eng.traineddata.gz', ROOT));
  assert.ok(model.size > 1_000_000, 'english model should be the fast model (about 2 MB gzipped)');
});

test('zero-CDN: scanner sources reference only local /ocr paths, never a third-party host', () => {
  const sources = ['src/pages/scan.astro', 'src/lib/scan-engine.mjs'].map(readText).join('\n');
  for (const host of ['jsdelivr', 'unpkg', 'projectnaptha', 'cdnjs', 'googleapis']) {
    assert.ok(!sources.toLowerCase().includes(host), `third-party host referenced: ${host}`);
  }
  assert.match(sources, /workerPath:\s*'\/ocr\/worker\.min\.js'/);
  assert.match(sources, /corePath:\s*'\/ocr\/'/);
  assert.match(sources, /langPath:\s*'\/ocr'/);
  assert.match(sources, /workerBlobURL:\s*false/);
});

test('OCR module is imported dynamically, only from the photo flow', () => {
  const source = readText('src/pages/scan.astro');
  assert.match(source, /await import\('tesseract\.js'\)/);
  assert.ok(!/^\s*import\s+.*from\s+'tesseract\.js'/m.test(source), 'tesseract.js must not be a static import');
});

test('scan page: SSR engines table, stoichiometry table, limitations and JSON-LD nodes', () => {
  const source = readText('src/pages/scan.astro');
  assert.match(source, /'@type': 'SoftwareApplication'/);
  assert.match(source, /isAccessibleForFree: true/);
  assert.match(source, /price: '0', priceCurrency: 'EUR'/);
  assert.match(source, /'@type': 'TechArticle'/);
  assert.match(source, /Methodological limitations/);
  assert.match(source, /COA PDF Inspector/);
  assert.match(source, /standards\/opencoa/);
  assert.ok(source.includes('Mineral stoichiometry constants (AP-M08 parity)'));
  assert.ok((source.match(/<table/g) ?? []).length >= 3, 'expected SSR engine, salt and schema tables');
});

test('scan page: no external script, analytics or third-party fetch', () => {
  const source = readText('src/pages/scan.astro');
  assert.ok(!/https?:\/\/(?!actaprobata\.org|eur-lex\.europa\.eu|xix\.maison|creativecommons\.org)/.test(source));
  assert.ok(!/\b(gtag|plausible|umami)\b|google-analytics|googletagmanager|segment\.io/i.test(source));
});
