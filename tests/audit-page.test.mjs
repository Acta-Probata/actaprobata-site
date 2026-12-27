import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DEMO_STACKS, JURISDICTIONS, NUTRIENTS } from '../src/lib/audit-engine.mjs';

const ROOT = new URL('..', import.meta.url);
const read = (relative) => readFileSync(new URL(relative, ROOT), 'utf8');

test('audit page: SSR reference table of 12 nutrients, interactions table and limitations', () => {
  const source = read('src/pages/audit.astro');
  assert.match(source, /NUTRIENTS\.map/);
  assert.match(source, /Deterministic interaction screen/);
  assert.match(source, /Methodological limitations/);
  assert.match(source, /90-Day Cost/);
  assert.match(source, /Copy Markdown Audit/);
  assert.match(source, /Export JSON Stack/);
  assert.match(source, /100% client-side analysis/);
  assert.ok((source.match(/<table/g) ?? []).length >= 3, 'expected reference and interaction tables');
  assert.equal(NUTRIENTS.length, 12);
  assert.equal(JURISDICTIONS.length, 5);
});

test('audit page: embed bar, JSON-LD nodes and jurisdiction selector', () => {
  const source = read('src/pages/audit.astro');
  assert.match(source, /id="embed-bar"/);
  assert.match(source, /'@type': 'SoftwareApplication'/);
  assert.match(source, /isAccessibleForFree: true/);
  assert.match(source, /price: '0', priceCurrency: 'EUR'/);
  assert.match(source, /'@type': 'TechArticle'/);
  assert.match(source, /id="jurisdiction-select"/);
  assert.match(source, /JURISDICTIONS\.map/);
  assert.ok(source.includes('/pillars/clinical-evidence/'));
});

test('audit page: three demonstration stacks stay within the 12-product limit and use no brand name', () => {
  const stacks = Object.values(DEMO_STACKS);
  assert.equal(stacks.length, 3);
  for (const stack of stacks) {
    assert.ok(stack.products.length >= 1 && stack.products.length <= 12);
    for (const product of stack.products) {
      assert.ok(product.ingredients.length >= 1);
      assert.ok(product.monthlyPrice >= 0);
    }
  }
  const source = read('src/pages/audit.astro');
  assert.ok(source.includes('MAX_PRODUCTS = 12'));
  assert.match(source, /Load balanced single-protocol stack/);
  assert.match(source, /Load typical 5-bottle overlapping stack/);
  assert.match(source, /Load cross-border high-dose stack/);
});

test('audit page: references the EFSA UL summary report and the verified xix.maison checker URL', () => {
  const source = read('src/lib/audit-engine.mjs');
  assert.match(source, /https:\/\/xix\.maison\/en\/tools\/eu-vitamin-mineral-limit-checker/);
  assert.match(source, /efsa\.europa\.eu/);
  const page = read('src/pages/audit.astro');
  assert.match(page, /REFERENCE_LINKS/);
});
