import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const CORE = join(ROOT, 'src', 'data', 'core');
const PY_CORE = join(ROOT, '..', 'acta-probata-mcp', 'src', 'acta_probata_mcp', 'data', 'core');
const read = (name) => JSON.parse(readFileSync(join(CORE, name), 'utf8'));
const sha = (path) => createHash('sha256').update(readFileSync(path)).digest('hex');

test('core v2.0.0: manifest hashes match the shipped files', () => {
  const manifest = read('sha256sums.json');
  assert.equal(manifest.core_version, '2.2.1');
  for (const [name, expected] of Object.entries(manifest.files)) {
    assert.equal(sha(join(CORE, name)), expected.sha256, name);
  }
  assert.ok(read('mineral_salts_v2.json').salts.length >= 60);
});

test('core v2.0.0: the same 25 vectors give the same elemental share in JavaScript', () => {
  const weights = read('atomic_weights_v2.json').weights;
  const vectors = read('parity_vectors_v2.json').vectors;
  assert.equal(vectors.length, 25);
  const symbols = { magnesium: 'Mg', calcium: 'Ca', zinc: 'Zn', iron: 'Fe', copper: 'Cu', manganese: 'Mn', selenium: 'Se', chromium: 'Cr', potassium: 'K', boron: 'B', iodine: 'I' };
  for (const vector of vectors) {
    const computed = (vector.element_atoms * weights[symbols[vector.element]]) / vector.molar_mass_g_mol * 100;
    assert.ok(Math.abs(computed - vector.theoretical_elemental_pct) < 0.01, vector.id);
  }
});

test('core v2.0.0: byte parity with the Python repository when the sibling checkout is present', () => {
  if (!existsSync(PY_CORE)) return;
  for (const name of Object.keys(read('sha256sums.json').files)) {
    assert.equal(sha(join(CORE, name)), sha(join(PY_CORE, name)), name);
  }
});
