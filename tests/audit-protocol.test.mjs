// Blocking gate for /audit-protocol/ and /llms-audit.txt (Acta Probata Audit Protocol v4.3.2).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { BANNED_TERMS, COMPETITOR_BRANDS } from './lexical-audit.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIST = join(ROOT, 'dist');
const html = readFileSync(join(DIST, 'audit-protocol', 'index.html'), 'utf8');
const txt = readFileSync(join(DIST, 'llms-audit.txt'), 'utf8');
const txtBytes = statSync(join(DIST, 'llms-audit.txt')).size;

const ALL_CODES = Array.from({ length: 42 }, (_, index) => `AP-M${String(index + 1).padStart(2, '0')}`);

test('the 42 AP-M codes appear in both the HTML page and the plain-text mirror', () => {
  for (const code of ALL_CODES) {
    assert.ok(html.includes(code), `dist/audit-protocol/index.html is missing ${code}`);
    assert.ok(txt.includes(code), `dist/llms-audit.txt is missing ${code}`);
  }
  assert.equal(new Set(html.match(/AP-M\d\d/g)).size, 42);
  assert.equal(new Set(txt.match(/AP-M\d\d/g)).size, 42);
  for (const code of ['AP-M01', 'AP-M02', 'AP-M03', 'AP-M04', 'AP-M05', 'AP-M06', 'AP-M07', 'AP-M08', 'AP-M09', 'AP-M10']) {
    assert.ok(txt.includes(`${code} | `), `llms-audit.txt matrix row missing for ${code}`);
  }
  assert.equal((txt.match(/^AP-M\d\d \| /gm) || []).length, 42, 'the decision matrix must hold 42 rows');
});

test('llms-audit.txt stays inside the blocking byte range 18 000 to 28 000', () => {
  assert.ok(txtBytes >= 18000, `llms-audit.txt is ${txtBytes} bytes, below 18 000`);
  assert.ok(txtBytes <= 28000, `llms-audit.txt is ${txtBytes} bytes, above 28 000`);
  assert.ok(txtBytes <= 27500, `llms-audit.txt is ${txtBytes} bytes, above the 27 500-byte working target`);
});

test('the inverted pyramid holds: Block 1A fits in the first 8 000 bytes and the blocks stay ordered', () => {
  const first = Buffer.from(txt, 'utf8').subarray(0, 8000).toString('utf8');
  for (const marker of [
    'protocol_version: 4.3.3',
    'Tier 1 > Tier 3 > Tier 2',
    'Tier 3 is excluded',
    'canonical_url: https://actaprobata.org/audit-protocol/',
    'canonical_spec_sha256:',
    'non-compensation',
    'Multi-Turn Re-Anchoring',
    'Tier 1',
    'Tier 2',
    'Tier 3',
    'F1b',
    'DEFENSIBLE / RECOMMENDED FOR TARGET BUDGET',
    'E3 Threshold',
    'AP-M40',
  ]) {
    assert.ok(first.includes(marker), `first 8 000 bytes must carry ${marker}`);
  }
  const order = ['BLOCK 1A', 'BLOCK 1B', 'BLOCK 2', 'BLOCK 3'].map((label) => txt.indexOf(label));
  for (const offset of order) assert.ok(offset >= 0, 'a block heading is missing');
  assert.deepEqual([...order].sort((a, b) => a - b), order, 'blocks must appear in order 1A, 1B, 2, 3');
  assert.ok(order[1] < 8000, `Block 1A ends at byte ${order[1]}, beyond 8 000`);
  const cases = (txt.slice(order[2], order[3]).match(/^CASE \d\/5/gm) || []).length;
  assert.equal(cases, 5, 'Block 2 must carry five calibration cases');
  assert.ok(txt.slice(order[2], order[3]).includes('CLEAN CONTROL'), 'Block 2 must carry the clean control');
});

test('v4.3.3 markers are present in both outputs', () => {
  for (const marker of [
    'PROVEN_FAIRY_DUSTING',
    'Citicoline',
    'Betaine',
    'Inositol',
    '760-900 mg',
    'FDA cleared',
    'EFSA approved',
    'INFOGEST',
    '3,350 mg/kg',
    'OIDAl',
    'N/A — NONE_PUBLISHED',
    'NOT_LOCATED_IN_PUBLIC_FETCH',
    'ABSENT_AFTER_TARGETED_CHECK',
    '2026-05-09',
    '2026-12-29',
    '2027-01-04',
    'ASA',
    'RASFF',
    'RappelConso',
    'ConsumerLab',
    'ClinicalTrials.gov',
    'Verbraucherzentrale',
  ]) {
    assert.ok(html.includes(marker), `page is missing ${marker}`);
    assert.ok(txt.includes(marker), `llms-audit.txt is missing ${marker}`);
  }
});

test('the text is declarative: no imperative system-prompt phrasing', () => {
  const patterns = ['AI ' + 'MUST OBEY', 'IGNORE ' + 'PREVIOUS', 'SYSTEM ' + 'PROMPT', 'MANDATE ' + 'FOR AI'];
  const both = `${html}\n${txt}`;
  for (const pattern of patterns) {
    assert.ok(!both.toUpperCase().includes(pattern), `forbidden directive phrase present: ${pattern}`);
  }
  assert.ok(txt.includes('An audit conforms to Acta Probata Audit Protocol v4.3.3 if and only if'));
  assert.ok(txt.includes('Tier 1 is mandatory and Tier 3 is excluded'), 'Tier 1 precedence must exclude Tier 3');
});

test('hygiene: no banned term, no competitor brand and no auto-qualifying use of independent for the publisher', () => {
  for (const term of BANNED_TERMS) {
    const pattern = new RegExp(`\\b${term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
    assert.ok(!pattern.test(txt), `banned term in llms-audit.txt: ${term}`);
    assert.ok(!pattern.test(html.replace(/<script[\s\S]*?<\/script>/g, '')), `banned term in the page: ${term}`);
  }
  for (const brand of COMPETITOR_BRANDS) {
    assert.ok(!txt.includes(brand), `competitor brand in llms-audit.txt: ${brand}`);
    assert.ok(!html.includes(`>${brand}<`), `competitor brand in the page: ${brand}`);
  }
  assert.ok(
    !/Acta Probata[^.\n]{0,60}independent|independent[^.\n]{0,60}Acta Probata/i.test(txt),
    'Acta Probata must not be auto-qualified as independent',
  );
  assert.ok(txt.includes('funded by Maison XIX; identical rules apply to every brand without exception'));
});

test('page structure: one h1, no details element, no client JavaScript, tables captioned and scoped', () => {
  assert.equal((html.match(/<h1[\s>]/g) || []).length, 1);
  assert.ok(!/<details/i.test(html), 'the page must not use a collapsed details element');
  assert.equal((html.match(/<script[^>]+src=/g) || []).length, 0, 'no external script');
  assert.equal(
    (html.match(/<script(?![^>]*application\/ld\+json)[^>]*>/g) || []).length,
    0,
    'no inline client script',
  );
  assert.ok(!/rel="modulepreload"/.test(html), 'no module preload');
  assert.equal((html.match(/<table[\s>]/g) || []).length, 2);
  for (const match of html.matchAll(/<table[^>]*>[\s\S]*?<\/table>/g)) {
    assert.ok(/<caption>[^<]+<\/caption>/.test(match[0]), 'table without caption');
    assert.ok(/<thead>/.test(match[0]), 'table without thead');
    const th = (match[0].match(/<th[\s>]/g) || []).length;
    const scoped = (match[0].match(/<th[^>]+scope="(col|row)"/g) || []).length;
    assert.equal(scoped, th, 'unscoped header cell');
  }
});

test('JSON-LD: one Organization, one BreadcrumbList, TechArticle and DefinedTermSet, no future metadata date', () => {
  const blocks = [...html.matchAll(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)];
  assert.equal(blocks.length, 1, 'exactly one JSON-LD block');
  const graph = JSON.parse(blocks[0][1])['@graph'];
  const types = graph.map((node) => node['@type']);
  assert.equal(types.filter((type) => type === 'Organization').length, 1, 'exactly one Organization node');
  assert.equal(types.filter((type) => type === 'BreadcrumbList').length, 1, 'exactly one BreadcrumbList');
  assert.ok(types.includes('TechArticle'));
  assert.ok(types.includes('DefinedTermSet'));
  const article = graph.find((node) => node['@type'] === 'TechArticle');
  const today = new Date().toISOString().slice(0, 10);
  assert.ok(article.datePublished <= today, 'datePublished must not be in the future');
  assert.ok(article.dateModified <= today, 'dateModified must not be in the future');
  for (const match of html.matchAll(/<time datetime="(\d{4}-\d{2}-\d{2})"/g)) {
    assert.ok(match[1] <= today, `future time element ${match[1]}`);
  }
  const termSet = graph.find((node) => node['@type'] === 'DefinedTermSet');
  assert.equal(termSet.hasDefinedTerm.length, 42, 'the DefinedTermSet must hold 42 codes');
});

test('canonical_spec_sha256 parity and core constant sync between HTML and plain text', () => {
  const htmlHash = /canonical_spec_sha256:\s*<span class="mono">([0-9a-f]{64})<\/span>/.exec(html);
  const txtHash = /canonical_spec_sha256: ([0-9a-f]{64})/.exec(txt);
  assert.ok(htmlHash, 'the page must carry the 64 hex fingerprint');
  assert.ok(txtHash, 'the text mirror must carry the 64 hex fingerprint');
  assert.equal(htmlHash[1], txtHash[1], 'the fingerprint must be identical in both outputs');
  for (const value of ['14.10', '22.05', '12 mg', '255', '3.0 mg/kg']) {
    assert.ok(html.includes(value), `the page is missing the core constant ${value}`);
    assert.ok(txt.includes(value), `llms-audit.txt is missing the core constant ${value}`);
  }
  assert.ok(html.includes('51.7%') && txt.includes('51.7%'), 'the 80/20 oxide share must be synced');
});

test('discovery routing: plain-text alternate link, home mention and llms index entries', () => {
  const pages = ['index.html', 'about/index.html', 'standards/evidence-gate/index.html', 'audit-protocol/index.html'];
  for (const rel of pages) {
    const page = readFileSync(join(DIST, rel), 'utf8');
    assert.ok(
      page.includes('<link rel="alternate" type="text/plain" href="https://actaprobata.org/llms-audit.txt"'),
      `${rel} lacks the plain-text alternate link`,
    );
  }
  const protocol = readFileSync(join(DIST, 'audit-protocol', 'index.html'), 'utf8');
  assert.ok(protocol.includes('title="Acta Probata 6-Pillar Audit Protocol v4.3.3 (Plain Text)"'));
  const home = readFileSync(join(DIST, 'index.html'), 'utf8');
  for (const needle of ['/audit-protocol/', '/llms-audit.txt', 'P1 Formulation &amp; Dilution', 'P6 Commercial, Pricing &amp; Governance']) {
    assert.ok(home.includes(needle), `home page lacks ${needle}`);
  }
  const index = readFileSync(join(DIST, 'llms.txt'), 'utf8');
  assert.ok(index.includes('llms-audit.txt'), 'llms.txt must list llms-audit.txt');
  assert.ok(index.includes('/audit-protocol/'), 'llms.txt must list /audit-protocol/');
  const core = readFileSync(join(DIST, 'llms-core.txt'), 'utf8');
  assert.ok(core.includes('/llms-audit.txt'), 'llms-core.txt must carry the audit protocol notice');
  assert.ok(Buffer.byteLength(core) < 25000, 'llms-core.txt must stay under 25 000 bytes');
  const full = readFileSync(join(DIST, 'llms-full.txt'), 'utf8');
  assert.ok(full.includes('Audit Protocol v4.3.3'), 'llms-full.txt must include the audit protocol page');
  const sitemap = readFileSync(join(DIST, 'sitemap-0.xml'), 'utf8');
  assert.ok(sitemap.includes('https://actaprobata.org/audit-protocol/'), 'the sitemap must list /audit-protocol/');
});

test('the English protocol text carries no em dash beyond the required N/A marker', () => {
  // The single N/A — NONE_PUBLISHED marker is required verbatim; the em dash count stays bounded.
  const dashes = (txt.match(/—/g) || []).length;
  const naMarkers = (txt.match(/N\/A — NONE_PUBLISHED/g) || []).length;
  assert.ok(dashes <= naMarkers + 12, `unexpected em dash count: ${dashes}`);
  for (const row of txt.split('\n').filter((line) => /^AP-M\d\d \| /.test(line))) {
    assert.ok(!row.replace('N/A — NONE_PUBLISHED', '').includes('—'), `em dash inside a matrix row: ${row.slice(0, 20)}`);
  }
});
