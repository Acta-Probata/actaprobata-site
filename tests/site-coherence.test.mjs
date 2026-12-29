// CI coherence guards: no future metadata date, no drifted OpenCOA rule count, llms-full consistent, sitemap complete.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { evaluateEvidenceReadiness } from '../src/lib/evidence-gate.mjs';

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
  assert.ok(digest.includes('2.2.1'));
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

test('dist/sitemap.xml exists, is valid XML and points at actaprobata.org', () => {
  const path = join(DIST, 'sitemap.xml');
  assert.ok(existsSync(path), 'dist/sitemap.xml is missing');
  const xml = readFileSync(path, 'utf8');
  assert.ok(xml.length > 100, 'sitemap.xml is empty');
  assert.ok(xml.includes('<sitemapindex') && xml.includes('</sitemapindex>'), 'sitemap.xml is not a sitemap index');
  assert.ok(xml.includes('<loc>https://actaprobata.org/sitemap-0.xml</loc>'), 'sitemap.xml does not reference the URL sitemap');
});

test('regulatory boundaries and lab units agree in JavaScript with the Python suite', () => {
  const HEAD = 'Certificate of analysis — finished product, lot FIN-777, tested 2026-12-01, ISO/IEC 17025 ILAC-MRA\nAssay: HPLC Vitamin C 99.2%\n';
  const label = 'Serving size: 1 capsule\nVitamin C 100 mg\nOther ingredients: rice flour';
  const run = (metals, extra = {}) => evaluateEvidenceReadiness({ labelText: label, coaText: HEAD + metals, dailyServingG: 1, referenceDate: '2026-12-28', ...extra });
  const rest = 'Cadmium (Cd) 0.01 mg/kg\nMercury (Hg) 0.002 mg/kg\n';
  assert.notEqual(run('Lead (Pb) 3.00 mg/kg\n' + rest).evidence_level, 'E0_ANOMALY_FLAGGED');
  assert.equal(run('Lead (Pb) 3.01 mg/kg\n' + rest).evidence_level, 'E0_ANOMALY_FLAGGED');
  assert.equal(run('Lead (Pb) 0.02 mg/kg\nCadmium (Cd) 1.00 mg/kg\nMercury (Hg) 0.002 mg/kg\n').evidence_level, 'E3_DOCUMENTARY_VERIFIED');
  assert.equal(run('Lead (Pb) 0.02 mg/kg\nCadmium (Cd) 1.01 mg/kg\nMercury (Hg) 0.002 mg/kg\n').evidence_level, 'E0_ANOMALY_FLAGGED');
  assert.equal(run('Lead (Pb) 0.02 mg/kg\nCadmium (Cd) 0.01 mg/kg\nMercury (Hg) 0.10 mg/kg\n').evidence_level, 'E3_DOCUMENTARY_VERIFIED');
  assert.equal(run('Lead (Pb) 0.02 mg/kg\nCadmium (Cd) 0.01 mg/kg\nMercury (Hg) 0.101 mg/kg\n').evidence_level, 'E0_ANOMALY_FLAGGED');
  const spirulina = 'Serving size: 2 capsules\nSpirulina powder 1000 mg\nOther ingredients: silica';
  const sea = (cd) => evaluateEvidenceReadiness({ labelText: spirulina, coaText: 'Certificate of analysis — finished product, lot FIN-777, tested 2026-12-01, ISO/IEC 17025 ILAC-MRA\nAssay: HPLC Phycocyanin 99.1%\nLead (Pb) 0.02 mg/kg\nCadmium (Cd) ' + cd + ' mg/kg\nMercury (Hg) 0.002 mg/kg\n', dailyServingG: 1, referenceDate: '2026-12-28' });
  assert.equal(sea('3.00').evidence_level, 'E3_DOCUMENTARY_VERIFIED');
  assert.equal(sea('3.01').evidence_level, 'E0_ANOMALY_FLAGGED');
  assert.equal(run('Lead (Pb) 0,12 mg/kg\n' + rest).evidence_level, 'E3_DOCUMENTARY_VERIFIED');
  assert.equal(run('Lead (Pb) 4000 ppb\n' + rest).evidence_level, 'E0_ANOMALY_FLAGGED');
  assert.equal(run('Cadmium (Cd) 0,5 ppm\nLead (Pb) 0.02 mg/kg\nMercury (Hg) 0.002 mg/kg\n').evidence_level, 'E3_DOCUMENTARY_VERIFIED');
});

test('ReDoS: four 20 kB adversarial payloads stay under 20 ms of CPU in JavaScript', () => {
  const payloads = {
    repetitive_line: 'A'.repeat(20000),
    scientific_notation: ('1.' + '0'.repeat(5000) + 'e-5 '.repeat(4)) + '1.23x10^'.repeat(2260),
    opencoa_malformed: '{"opencoa_version":"1.0.0","assays":[' + '{"analyte":"Zinc","label_claim":10,'.repeat(600) + ']',
    metals_repetitive: 'Lead (Pb) 0.10 mg/kg, Arsenic (As) 0.20 mg/kg, Cadmium (Cd) 0.01 mg/kg, Mercury (Hg) 0.002 mg/kg; '.repeat(260),
  };
  evaluateEvidenceReadiness({ labelText: 'Serving size: 1 capsule\nZinc 5 mg' });
  for (const [name, body] of Object.entries(payloads)) {
    for (const field of ['coaText', 'rawSubmission']) {
      let best = Infinity;
      for (let i = 0; i < 3; i += 1) {
        const cpu0 = process.cpuUsage();
        evaluateEvidenceReadiness({ [field]: body });
        const cpu = process.cpuUsage(cpu0);
        best = Math.min(best, (cpu.user + cpu.system) / 1000);
      }
      assert.ok(best < 20, `${name} ${field} took ${best.toFixed(2)} ms of CPU`);
    }
  }
});

test('the six editorial pages keep clean JSON-LD, bounded links and the llms priority order', () => {
  const pages = [
    ['/about/', 'about/index.html'],
    ['/guides/', 'guides/index.html'],
    ['/guides/how-to-read-a-supplement-coa/', 'guides/how-to-read-a-supplement-coa/index.html'],
    ['/guides/heavy-metals-eu-2023-915-vs-usp-2232-prop-65/', 'guides/heavy-metals-eu-2023-915-vs-usp-2232-prop-65/index.html'],
    ['/guides/mineral-stoichiometry-and-capsule-fill-math/', 'guides/mineral-stoichiometry-and-capsule-fill-math/index.html'],
    ['/guides/eu-novel-food-efsa-ul-and-prohibited-claims/', 'guides/eu-novel-food-efsa-ul-and-prohibited-claims/index.html'],
  ];
  const guides = pages.slice(2);
  for (const [route, rel] of pages) {
    const html = readFileSync(join(DIST, rel), 'utf8');
    const blocks = [...html.matchAll(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
    assert.equal(blocks.length, 1, `${route} must carry exactly one JSON-LD block`);
    const graph = JSON.parse(blocks[0])['@graph'];
    assert.ok(Array.isArray(graph), `${route} JSON-LD has no @graph`);
    const types = graph.map((node) => node['@type']);
    for (const banned of ['MedicalOrganization', 'GovernmentOrganization', 'Certification', 'MedicalWebPage', 'AggregateRating']) {
      assert.ok(!types.includes(banned), `${route} declares ${banned}`);
    }
    assert.equal(types.filter((type) => type === 'Organization').length, 1, `${route} must declare one Organization`);
    assert.equal((html.match(/<h1[\s>]/g) || []).length, 1, `${route} must carry one h1`);
    for (const href of [...html.matchAll(/<a [^>]*href="(\/[^"#]*)/g)].map((m) => m[1])) {
      if (href === '/') continue;
      const target = href.endsWith('/') ? join(DIST, href, 'index.html') : join(DIST, href);
      assert.ok(existsSync(target), `${route} links to missing internal target ${href}`);
    }
  }
  const about = readFileSync(join(DIST, 'about/index.html'), 'utf8');
  const aboutGraph = JSON.parse([...about.matchAll(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)][0][1])['@graph'];
  const faq = aboutGraph.find((node) => node['@type'] === 'FAQPage');
  assert.ok(faq, '/about/ must carry a FAQPage');
  assert.equal(faq.mainEntity.length, 7, 'FAQPage must hold seven questions');
  const h2s = [...about.matchAll(/<h2>([\s\S]*?)<\/h2>/g)].map((m) => m[1].replace(/<[^>]+>/g, '').trim());
  for (const item of faq.mainEntity) {
    assert.equal(item['@type'], 'Question');
    assert.ok(!item.acceptedAnswer.text.includes('<'), 'FAQ answer must be plain text');
    assert.ok(h2s.some((heading) => heading.includes(item.name)), `FAQ question is not visible as an h2: ${item.name}`);
  }
  for (const [route, rel] of guides) {
    const graph = JSON.parse([...readFileSync(join(DIST, rel), 'utf8').matchAll(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)][0][1])['@graph'];
    const types = graph.map((node) => node['@type']);
    assert.ok(types.includes('TechArticle'), `${route} lacks a TechArticle`);
    assert.ok(types.includes('BreadcrumbList'), `${route} lacks a BreadcrumbList`);
  }
  const llms = readFileSync(join(DIST, 'llms.txt'), 'utf8');
  assert.ok(llms.includes('/about/'), 'llms.txt must list /about/');
  for (const [route] of guides) assert.ok(llms.includes(route), `llms.txt must list ${route}`);
  const coreLink = llms.indexOf('](https://actaprobata.org/llms-core.txt)');
  const fullLink = llms.indexOf('](https://actaprobata.org/llms-full.txt)');
  assert.ok(coreLink > 0 && fullLink > coreLink, 'llms-core.txt link must be advertised before the llms-full.txt link');
});

test('P1 polish: no stale counters, versions or heuristic badges', () => {
  const SRC = new URL('../src', import.meta.url).pathname;
  const PUBLIC = new URL('../public', import.meta.url).pathname;
  const files = [];
  const walk = (dir, out) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const target = join(dir, entry.name);
      if (entry.isDirectory()) walk(target, out);
      else if (/\.(astro|md|mjs|json)$/.test(entry.name)) out.push(target);
    }
    return out;
  };
  walk(SRC, files);
  for (const file of files) {
    if (file.endsWith('corrections-log.astro')) continue;
    const text = readFileSync(file, 'utf8');
    for (const line of text.split('\n')) {
      assert.ok(!/nine rules|nine validation rules|9 deterministic/i.test(line), `${file} keeps a stale nine-rule counter`);
      assert.ok(!/(eight tools|\b8 tools\b)/i.test(line) || /v1\.1/.test(line), `${file} keeps an undated eight-tool counter`);
      assert.ok(!/v2\.1\.1/.test(line), `${file} keeps an orphan v2.1.1 mention`);
    }
  }
  for (const name of ['llms.txt', 'llms-core.txt']) {
    const text = readFileSync(join(PUBLIC, name), 'utf8');
    assert.ok(!/nine rules|9 deterministic|eight tools|\b8 tools\b|v2\.1\.1/i.test(text), `${name} keeps a stale counter or version`);
  }
  const core = readFileSync(join(PUBLIC, 'llms-core.txt'), 'utf8');
  assert.ok(Buffer.byteLength(core) < 25000, 'llms-core.txt must stay below 25 KB');
  assert.ok(core.includes('integrations/inspect_ai/nutra_forensics'), 'llms-core.txt must link the Inspect AI adapter');
  const bench = readFileSync(join(DIST, 'benchmark/index.html'), 'utf8');
  for (const needle of ['Evidence status at a glance', '58/58', '12/12', '0/500', '88/88', '176/176',
    'v1.1, pre-Evidence Gate', '33.3% (5/15)', 'Inspect AI task adapter',
    'never autonomous legal or clinical compliance verdicts', 'After (8 tools, v1.1)']) {
    assert.ok(bench.includes(needle), `/benchmark/ missing ${needle}`);
  }
  const signals = readFileSync(join(DIST, 'signals/index.html'), 'utf8');
  assert.ok(!signals.includes('not reviewed yet'), '/signals/ still shows heuristic not-reviewed badges');
  assert.ok(!signals.includes('Automated heuristic mapping'), '/signals/ still shows the heuristic mapping label');
  for (const needle of ['Agency', 'Official Date', 'Reference / Product Category', 'Official Source URL',
    'Last automated feed sync', 'Raw relays of public authorities']) {
    assert.ok(signals.includes(needle), `/signals/ missing ${needle}`);
  }
  const tools = readFileSync(join(DIST, 'tools/index.html'), 'utf8');
  for (const needle of ['Verification of client-side execution', "default-src 'self'", '0 external network request',
    'scripts/verify_client_isolation.py', '.github/workflows/deploy.yml']) {
    assert.ok(tools.includes(needle), `/tools/ missing ${needle}`);
  }
});
