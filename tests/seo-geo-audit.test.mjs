// Blocking SEO/GEO gate on every generated HTML page (dist/**/index.html).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIST = join(ROOT, 'dist');

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (name === 'index.html') out.push(p);
  }
  return out;
}

const pages = walk(DIST).map((file) => {
  const html = readFileSync(file, 'utf8');
  const path = file.slice(DIST.length).replace(/index\.html$/, '');
  const title = (/<title>([\s\S]*?)<\/title>/.exec(html) || [])[1]?.trim() ?? '';
  const description =
    (/<meta[^>]+name="description"[^>]+content="([^"]*)"/.exec(html) || [])[1]?.trim() ?? '';
  const levels = [...html.matchAll(/<h([1-6])[^>]*>/g)].map((m) => Number(m[1]));
  const canonical = (/<link[^>]+rel="canonical"[^>]+href="([^"]*)"/.exec(html) || [])[1] ?? '';
  const robots = (/<meta[^>]+name="robots"[^>]+content="([^"]*)"/.exec(html) || [])[1] ?? '';
  const ldBlocks = [...html.matchAll(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
  return { path, html, title, description, levels, canonical, robots, ldBlocks };
});

test('the build ships the expected public pages', () => {
  assert.equal(pages.length, 75, `expected 75 pages, found ${pages.length}`);
  assert.ok(pages.some((p) => p.path === '/'), 'home page must exist');
});

test('every page has a unique title of 68 characters or fewer', () => {
  const seen = new Map();
  for (const page of pages) {
    assert.ok(page.title.length > 0, `${page.path} has no title`);
    assert.ok(page.title.length <= 68, `${page.path} title is ${page.title.length} characters`);
    assert.ok(!seen.has(page.title), `${page.path} duplicates the title of ${seen.get(page.title)}`);
    seen.set(page.title, page.path);
  }
});

const DANGLING = /(?:\s|^)(?:is|are|was|were|be|been|from|of|with|and|or|for|the|a|an|to|in|by|on|at|vs\.?|via|that|which|as|per|into|than)[.,]?$/i;

test('no title or description ends on a truncated function word or auxiliary verb', () => {
  for (const page of pages) {
    const head = page.title.split(/\s*[|(]\s*/)[0].replace(/[.,]\s*$/, '');
    assert.ok(!DANGLING.test(head), `${page.path} title ends on a dangling word: "${page.title}"`);
    assert.ok(/[.?!]$/.test(page.description), `${page.path} description lacks a final full stop`);
    const body = page.description.replace(/[.,]\s*$/, '');
    assert.ok(!DANGLING.test(body), `${page.path} description ends on a dangling word: "${page.description}"`);
    assert.ok(!/[\s,;:&/\-–—(]$/.test(body), `${page.path} description ends on punctuation: "${page.description}"`);
  }
});

test('every page has a unique meta description between 100 and 165 characters', () => {
  const seen = new Map();
  for (const page of pages) {
    assert.ok(page.description.length >= 100, `${page.path} description is ${page.description.length} characters`);
    assert.ok(page.description.length <= 165, `${page.path} description is ${page.description.length} characters`);
    assert.ok(!seen.has(page.description), `${page.path} duplicates the description of ${seen.get(page.description)}`);
    seen.set(page.description, page.path);
  }
});

test('every page has exactly one h1 and no heading level jump', () => {
  for (const page of pages) {
    const h1 = page.levels.filter((l) => l === 1).length;
    assert.equal(h1, 1, `${page.path} has ${h1} h1 elements`);
    for (let i = 1; i < page.levels.length; i += 1) {
      assert.ok(
        page.levels[i] - page.levels[i - 1] <= 1,
        `${page.path} jumps from h${page.levels[i - 1]} to h${page.levels[i]}`,
      );
    }
  }
});

test('every page has an absolute canonical URL with a trailing slash', () => {
  for (const page of pages) {
    assert.ok(page.canonical.startsWith('https://actaprobata.org/'), `${page.path} canonical is not absolute`);
    assert.ok(page.canonical.endsWith('/'), `${page.path} canonical lacks a trailing slash`);
    assert.equal(page.canonical, `https://actaprobata.org${page.path}`, `${page.path} canonical does not match its path`);
  }
});

test('every internal page renders a visible breadcrumb in one-to-one parity with its BreadcrumbList', () => {
  for (const page of pages.filter((p) => p.path !== '/')) {
    const nav = /<nav aria-label="Breadcrumb">([\s\S]*?)<\/nav>/.exec(page.html);
    assert.ok(nav, `${page.path} has no visible breadcrumb nav`);
    assert.ok(nav[1].includes('aria-current="page"'), `${page.path} breadcrumb lacks aria-current on the last item`);
    const renderedItems = (nav[1].match(/<li>/g) || []).length;
    assert.ok(page.ldBlocks.length === 1, `${page.path} must ship exactly one JSON-LD block`);
    const graph = JSON.parse(page.ldBlocks[0])['@graph'];
    assert.ok(Array.isArray(graph), `${page.path} JSON-LD has no @graph`);
    const crumbList = graph.find((node) => node['@type'] === 'BreadcrumbList');
    assert.ok(crumbList, `${page.path} has no BreadcrumbList in the graph`);
    assert.equal(crumbList.itemListElement.length, renderedItems, `${page.path} breadcrumb parity is broken`);
    for (const item of crumbList.itemListElement) {
      assert.ok(String(item.item).startsWith('https://actaprobata.org/'), `${page.path} breadcrumb item is not absolute`);
      assert.ok(String(item.item).endsWith('/'), `${page.path} breadcrumb item lacks a trailing slash`);
    }
  }
});

test('every data table carries a caption and scoped header cells', () => {
  let tables = 0;
  for (const page of pages) {
    for (const match of page.html.matchAll(/<table[^>]*>[\s\S]*?<\/table>/g)) {
      tables += 1;
      const table = match[0];
      assert.ok(/<caption>[^<]+<\/caption>/.test(table), `${page.path} has a table without a caption`);
      assert.ok(/<thead>/.test(table), `${page.path} has a table without a thead`);
      assert.ok(/<th[^>]+scope="(col|row)"/.test(table), `${page.path} has a table without scoped header cells`);
      const thOpen = (table.match(/<th[\s>]/g) || []).length;
      const thScoped = (table.match(/<th[^>]+scope="(col|row)"/g) || []).length;
      assert.equal(thScoped, thOpen, `${page.path} has an unscoped th`);
    }
  }
  assert.ok(tables > 100, `expected more than 100 data tables, found ${tables}`);
});

test('every page carries the machine-readable head contract', () => {
  for (const page of pages) {
    assert.match(page.robots, /max-snippet:-1/, `${page.path} robots meta lacks max-snippet:-1`);
    assert.match(page.robots, /index, follow/, `${page.path} must stay indexable`);
    for (const tag of ['og:title', 'og:description', 'og:url', 'og:type', 'og:image']) {
      assert.ok(page.html.includes(`property="${tag}"`), `${page.path} lacks ${tag}`);
    }
    assert.ok(page.html.includes('name="twitter:card" content="summary_large_image"'), `${page.path} lacks twitter:card`);
    assert.ok(page.html.includes('https://actaprobata.org/og-card.png'), `${page.path} lacks the local og:image`);
  }
});

test('the five master tables ship without any client JavaScript', () => {
  const tables = pages.filter((p) => p.path.startsWith('/tables/'));
  assert.equal(tables.length, 5, `expected 5 table pages, found ${tables.length}`);
  for (const page of tables) {
    const external = [...page.html.matchAll(/<script[^>]+src=/g)];
    assert.equal(external.length, 0, `${page.path} loads ${external.length} script with src`);
    const inline = [...page.html.matchAll(/<script(?![^>]*application\/ld\+json)[^>]*>([\s\S]*?)<\/script>/g)];
    assert.equal(inline.length, 0, `${page.path} ships ${inline.length} inline script`);
    assert.ok(!/<link[^>]+rel="modulepreload"/.test(page.html), `${page.path} preloads a module`);
  }
});

test('the three flat-text digests exist and stay under 25 000 bytes', () => {
  for (const name of ['llms-core.txt', 'llms-specs.txt', 'llms-coa.txt']) {
    const file = join(DIST, name);
    const size = statSync(file).size;
    assert.ok(size > 500, `${name} is only ${size} bytes`);
    assert.ok(size < 25000, `${name} is ${size} bytes, above 25 000`);
  }
  const full = readFileSync(join(DIST, 'llms-full.txt'), 'utf8');
  assert.ok(full.includes('/tables/'), 'llms-full.txt must link the master tables');
  const index = readFileSync(join(DIST, 'llms.txt'), 'utf8');
  for (const name of ['llms-core.txt', 'llms-specs.txt', 'llms-coa.txt']) {
    assert.ok(index.includes(`/${name}`), `llms.txt must list ${name}`);
  }
});

test('no forbidden medical or rating schema appears anywhere', () => {
  for (const page of pages) {
    for (const banned of ['MedicalWebPage', 'MedicalCondition', 'AggregateRating', '"@type":"Review"', '"@type": "Review"']) {
      assert.ok(!page.html.includes(banned), `${page.path} contains ${banned}`);
    }
  }
});

test('specification pages publish TechArticle, DefinedTerm and a last-verified time', () => {
  const specs = pages.filter((p) => p.path.startsWith('/specs/ap-m'));
  assert.equal(specs.length, 42);
  for (const page of specs) {
    const graph = JSON.parse(page.ldBlocks[0])['@graph'];
    const types = graph.map((node) => node['@type']);
    assert.ok(types.includes('TechArticle'), `${page.path} lacks a TechArticle`);
    assert.ok(types.includes('DefinedTerm'), `${page.path} lacks a DefinedTerm`);
    assert.ok(types.includes('BreadcrumbList'), `${page.path} lacks a BreadcrumbList`);
    assert.match(page.html, /<time datetime="\d{4}-\d{2}-\d{2}">/, `${page.path} has no time element`);
  }
});

test('the 90 pages and tools expose SoftwareApplication, and key pages carry a last-verified time', () => {
  for (const path of ['/scan/', '/coa-check/', '/audit/']) {
    const page = pages.find((p) => p.path === path);
    assert.ok(page, `${path} missing from the build`);
    const graph = JSON.parse(page.ldBlocks[0])['@graph'];
    const app = graph.find((node) => node['@type'] === 'SoftwareApplication');
    assert.ok(app, `${path} lacks a SoftwareApplication node`);
    assert.equal(app.isAccessibleForFree, true, `${path} must declare isAccessibleForFree`);
  }
  for (const path of ['/methodology/', '/charter/', '/corrections-log/']) {
    const page = pages.find((p) => p.path === path);
    assert.match(page.html, /<time datetime="\d{4}-\d{2}-\d{2}">/, `${path} has no time element`);
  }
});
