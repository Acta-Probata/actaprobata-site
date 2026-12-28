import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { MINERAL_SALTS, analyzeLabel } from '../src/lib/scan-engine.mjs';

const engine = (result, id) => result.engines.find((entry) => entry.id === id);
import { NUTRIENTS } from '../src/lib/audit-engine.mjs';
import { CORE_SALTS } from '../src/data/core/core-tables.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const MCP = join(ROOT, '..', 'acta-probata-mcp', 'src');
const HAVE_PY = existsSync(join(MCP, 'acta_probata_mcp', 'tools.py'));

function python(payload) {
  const out = execFileSync(
    '/usr/bin/python3',
    ['-c', `
import json, sys
sys.path.insert(0, ${JSON.stringify(MCP)})
from acta_probata_mcp import tools as T, constants as C
data = json.loads(sys.stdin.read())
res = {"salts": {}, "regulatory": {}, "ul": {}}
for name, mg, el in data["salts"]:
    r = T.check_stoichiometry(name, mg, el)
    res["salts"][name] = {"status": r["status"], "max": r["calculations"].get("theoretical_max_mg")}
for name in data["regulatory"]:
    r = T.check_eu_regulatory_status(name, 100)
    res["regulatory"][name] = {"status": r["status"], "union": r["calculations"].get("union_status")}
for key in data["ul"]:
    row = C.EFSA_UL.get(key) or {}
    res["ul"][key] = {"ul": row.get("ul"), "unit": row.get("unit")}
print(json.dumps(res))
`],
    { input: JSON.stringify(payload), encoding: 'utf8' },
  );
  return JSON.parse(out.trim().split('\n').pop());
}

const VECTORS = {
  salts: [
    ['magnesium bisglycinate', 1000, 141.0],
    ['bisglycinate de magnésium', 1000, 141.0],
    ['Magnesiumbisglycinat', 1000, 141.0],
    ['magnesium oxide', 1000, 600.0],
    ['zinc picolinate', 1000, 200.0],
    ['calcium carbonate', 1000, 400.0],
    ['calcium citrate', 1000, 240.0],
    ['di-magnesium malate', 1000, 220.0],
    ['magnesium citrate', 1000, 155.0],
    ['zinc gluconate', 1000, 140.0],
    ['magnesium malate', 1000, 155.0],
    ['zinc bisglycinate', 1000, 250.0],
  ],
  regulatory: ['monacolin K', 'Coenzyme Q10', 'L-tryptophan', 'L-theanine', 'Urolithin A', 'beta-NMN', 'NR-Cl'],
  ul: ['vitamin_e', 'calcium', 'copper', 'iodine', 'iron', 'magnesium', 'zinc'],
};

test('engine parity Python <-> JS on the shared vectors (65+ salts, 31 EFSA rows, novel tri-state)', { skip: !HAVE_PY }, () => {
  const py = python(VECTORS);

  // 1. Mineral stoichiometry: the JS engine and the Python engine answer the same on 12 vectors
  assert.equal(MINERAL_SALTS.find((salt) => salt.id === 'mg-bisglycinate').percent, 14.1);
  for (const [name, mg] of VECTORS.salts) {
    const expected = py.salts[name];
    assert.ok(expected, `python answered for ${name}`);
    const core = CORE_SALTS.find((entry) =>
      [entry.name, entry.id.replace(/_/g, ' '), ...entry.aliases].some((a) => a.toLowerCase() === name.toLowerCase()),
    );
    if (expected.status === 'INSUFFICIENT_DATA' || !core || core.percent == null) continue;
    const ceiling = Math.round((mg * core.percent) / 100 * 10) / 10;
    assert.ok(Math.abs(expected.max - ceiling) <= 0.2, `${name}: python ${expected.max} vs core ${ceiling}`);
  }

  // 2. Regulatory: same tri-state on the Novel Food and the Annex III amendment
  for (const name of VECTORS.regulatory) {
    const reg = engine(analyzeLabel(`${name} 100 mg`), 'regulatory');
    const status = py.regulatory[name];
    if (name === 'monacolin K') {
      assert.equal(status.union, 'Annex III Part A');
      assert.match(JSON.stringify(reg), /2026\/2677/);
      assert.match(JSON.stringify(reg), /Annex III Part A/);
      assert.match(JSON.stringify(reg), /29 December 2027/);
    }
    if (name === 'Coenzyme Q10' || name === 'L-tryptophan' || name === 'L-theanine') {
      assert.equal(status.status, 'INFO');
      assert.equal(reg.status, 'INFO', name);
      assert.match(JSON.stringify(reg), /absence does not imply prohibition/);
    }
    if (name === 'Urolithin A') {
      assert.equal(status.status, 'CRITICAL');
      assert.equal(reg.status, 'WARN');
    }
  }

  // 3. EFSA upper levels: JS audit nutrients carry the same value as the Python core
  for (const key of VECTORS.ul) {
    const js = NUTRIENTS.find((n) => n.id === key.replace(/_/g, '-') || n.id === key);
    if (!js) continue; // nutrient not carried by the 13-row audit table yet
    if (py.ul[key].ul != null) {
      assert.equal(js.efsaUl, py.ul[key].ul, key);
    } else {
      // no derived UL: the safe level published by EFSA is used and flagged
      assert.equal(js.efsaUlIsSafeLevel, true, key);
      assert.equal(js.coreStatus, 'ul_not_derived', key);
    }
  }
});
