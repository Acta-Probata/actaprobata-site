// H2 hardening (site/JS): 50 dirty vectors parity with the Python parser, ReDoS bound, payload budget,
// COA rules. Vectors come from the H2-DEV split only; the sealed split is never opened here.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { analyzeLabel } from '../src/lib/scan-engine.mjs';
import { analyzeCoa, coaVerdicts } from '../src/lib/coa-check.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const BENCH = path.resolve(here, '..', '..', 'nutra-forensics-bench');
const MCP_SRC = path.resolve(here, '..', '..', 'acta-probata-mcp', 'src');
const DEV = path.join(BENCH, 'datasets', 'h2_realworld', 'h2_dev.jsonl');
const PYTHON = ['/usr/bin/python3', 'python3'].find((bin) => bin.startsWith('/') ? existsSync(bin) : true);

const ADVERSARIAL = [
  `Magnesium bisglycinate ${'1'.repeat(20000)}`,
  `${'('.repeat(10000)}mg${')'.repeat(10000)}`,
  'Vitamin '.repeat(2500).trim(),
  `500 mg ${'-'.repeat(20000)}`,
  `${'9'.repeat(20000)} mg`,
];

const HAS_DEV = existsSync(DEV);
const rows = HAS_DEV ? readFileSync(DEV, 'utf8').split('\n').filter(Boolean).map((line) => JSON.parse(line)) : [];
const vectors = [
  ...rows.filter((r) => r.stratum.startsWith('S4')).sort((a, b) => a.id.localeCompare(b.id)),
  ...rows.filter((r) => r.stratum.startsWith('S1')).sort((a, b) => a.id.localeCompare(b.id)).slice(0, 30),
  ...rows.filter((r) => r.stratum.startsWith('S2')).sort((a, b) => a.id.localeCompare(b.id)).slice(0, 8),
];

const PY = `
import json, sys
sys.path.insert(0, ${JSON.stringify(MCP_SRC)})
from acta_probata_mcp import tools as T
payload = json.loads(sys.stdin.read())
out = {"labels": {}, "coa": {}, "claim": {}}
for row in payload["labels"]:
    r = T.parse_and_audit_label_text(row["text"])
    c = r.get("calculations", {})
    out["labels"][row["id"]] = {
        "fill": (c.get("capsule_fill") or {}).get("status"),
        "stoich": (c.get("stoichiometry") or [{}])[0].get("status") if c.get("stoichiometry") else None,
        "blend": bool(c.get("proprietary_blend")),
        "mg_per_capsule": r.get("authoritative_total_mg_per_capsule"),
        "size": len(json.dumps(r, ensure_ascii=False)),
    }
for row in payload["coa"]:
    r = T.parse_and_audit_coa_text(row["text"])
    out["coa"][row["id"]] = {
        "verdict_class": r["verdict_class"], "heavy_metal_verdicts": r["heavy_metal_verdicts"],
        "loq_verifiable": r["loq_verifiable"],
        "size": len(json.dumps(r, ensure_ascii=False)),
    }
for q in payload["claims"]:
    out["claim"][q] = len(json.dumps(T.check_eu_health_claim(q), ensure_ascii=False))
sys.stdout.write(json.dumps(out))
`;

function pythonResults(labels, coa, claims) {
  const stdout = execFileSync(PYTHON, ['-c', PY], {
    input: JSON.stringify({ labels, coa, claims }),
    maxBuffer: 32 * 1024 * 1024,
  });
  return JSON.parse(stdout.toString('utf8'));
}

test('H2-DEV 50 dirty vectors: JS and Python publish the same statuses, masses and COA verdicts', { skip: !HAS_DEV }, () => {
  assert.equal(vectors.length, 50);
  const labels = vectors.filter((r) => !r.stratum.startsWith('S4'));
  const coa = vectors.filter((r) => r.stratum.startsWith('S4'));
  const py = pythonResults(labels.map((r) => ({ id: r.id, text: r.label_text })), coa.map((r) => ({ id: r.id, text: r.label_text })), []);
  for (const row of labels) {
    const r = analyzeLabel(row.label_text);
    const engines = Object.fromEntries((r.engines ?? []).map((e) => [e.id, e.status]));
    const mine = {
      fill: engines.fill ?? null,
      stoich: engines.stoichiometry ?? null,
      blend: engines.blend === 'INFO' || engines.blend === 'WARN',
      mg_per_capsule: r.meta.mgPerCapsule ?? null,
    };
    const theirs = py.labels[row.id];
    assert.equal(mine.fill, theirs.fill ?? null, `${row.id} fill`);
    assert.equal(mine.stoich === 'MISSING' ? null : mine.stoich, theirs.stoich ?? null, `${row.id} stoich`);
    assert.equal(mine.blend, theirs.blend, `${row.id} blend`);
    if (mine.mg_per_capsule !== null && theirs.mg_per_capsule !== null && theirs.mg_per_capsule > 0) {
      assert.ok(Math.abs(mine.mg_per_capsule - theirs.mg_per_capsule) / theirs.mg_per_capsule <= 0.01, `${row.id} mass`);
    }
  }
  for (const row of coa) {
    const r = analyzeCoa({ text: row.label_text, pageCount: 1, sizeBytes: row.label_text.length, sha256: 'x', now: '2026-12-28' });
    const theirs = py.coa[row.id];
    assert.equal(r.verdictClass, theirs.verdict_class, `${row.id} verdict_class`);
    assert.deepEqual(r.heavyMetalVerdicts, theirs.heavy_metal_verdicts, `${row.id} heavy metals`);
    assert.equal(r.loqVerifiable, theirs.loq_verifiable, `${row.id} loq`);
  }
});

test('anti-ReDoS: five 20 kB strings finish under 50 ms in the JS engines', () => {
  for (const text of ADVERSARIAL) {
    let started = process.hrtime.bigint();
    analyzeLabel(text);
    assert.ok(Number(process.hrtime.bigint() - started) / 1e6 < 50);
    started = process.hrtime.bigint();
    analyzeCoa({ text, pageCount: 1, sizeBytes: text.length, sha256: 'x', now: '2026-12-28' });
    assert.ok(Number(process.hrtime.bigint() - started) / 1e6 < 50);
  }
});

test('the MCP payload stays under 2000 chars on the whole H2-DEV split and the claim tool', { skip: !HAS_DEV }, () => {
  // The contract applies to the MCP tool payloads (the LLM-facing surface). The /coa-check UI report
  // is a browser document and is not budgeted; only the added parity fields must stay compact.
  const labels = rows.filter((r) => !r.stratum.startsWith('S4')).map((r) => ({ id: r.id, text: r.label_text }));
  const coa = rows.filter((r) => r.stratum.startsWith('S4')).map((r) => ({ id: r.id, text: r.label_text }));
  const claims = ['isomaltulose', 'beta-glucan', 'zzzunknown'];
  const py = pythonResults(labels, coa, claims);
  assert.equal(Object.keys(py.labels).length, labels.length);
  const sizes = [
    ...Object.values(py.labels).map((e) => e.size),
    ...Object.values(py.coa).map((e) => e.size),
    ...Object.values(py.claim),
  ];
  assert.ok(Math.max(...sizes) < 2000, `max MCP payload=${Math.max(...sizes)}`);
  for (const row of rows.filter((r) => r.stratum.startsWith('S4'))) {
    const r = analyzeCoa({ text: row.label_text, pageCount: 1, sizeBytes: row.label_text.length, sha256: 'x', now: '2026-12-28' });
    const parity = JSON.stringify({ verdictClass: r.verdictClass, heavyMetalVerdicts: r.heavyMetalVerdicts, loqVerifiable: r.loqVerifiable });
    assert.ok(parity.length < 400, `${row.id} parity fields ${parity.length}`);
  }
});

test('COA rules: MOAH 10.0 mg/kg, by-input three levels, censored LOQ', () => {
  const honest = coaVerdicts('Certificate of analysis\nMOAH: 0.8 mg/kg (limit 10.0 mg/kg)', null, '2027-01-01');
  assert.equal(honest.verdictClass, 'COMPLIANT_NO_ANOMALY_DETECTED');
  const misstated = coaVerdicts('Certificate of analysis\nMOAH: 0.8 mg/kg (EU) 2026/2695 limit 0.5 mg/kg for food supplement', null, '2027-01-01');
  assert.equal(misstated.verdictClass, 'PROVEN_ARITHMETIC_ANOMALY');
  assert.ok(misstated.checks.some((c) => c.rule === 'moah_limit_misstated'));

  const contaminant = coaVerdicts('Certificate of analysis\nBy Input: heavy metals lead 0.02 mg/kg');
  assert.equal(contaminant.verdictClass, 'PROVEN_ARITHMETIC_ANOMALY');
  const small = coaVerdicts('Certificate of analysis\nBy Input: NMN 99 %');
  assert.equal(small.verdictClass, 'PROBABLE_ANOMALY');
  const botanical = coaVerdicts('Certificate of analysis\nBy Input: ashwagandha dry root extract 98 %');
  assert.equal(botanical.verdictClass, 'COMPLIANT_NO_ANOMALY_DETECTED');

  const unverifiable = coaVerdicts('Certificate of analysis\nCadmium (Cd) <0.20 mg/kg, LOQ 0.20 mg/kg, daily serving 5 g');
  assert.equal(unverifiable.heavyMetalVerdicts.cadmium, 'UNVERIFIABLE_LOQ_TOO_HIGH');
  assert.equal(unverifiable.loqVerifiable, false);
  assert.equal(unverifiable.verdictClass, 'INSUFFICIENT_DATA');
});

test('COA and serving generalisation classes: full MOAH name, Rohstoff, Mercure, lozenge', () => {
  assert.equal(coaVerdicts('Certificate of analysis\nMineral oil aromatic hydrocarbons C10-C50: 15,0 mg/kg', null, '2027-01-01').verdictClass, 'PROVEN_ARITHMETIC_ANOMALY');
  const moahBefore = coaVerdicts('Certificate of analysis\nMineral oil aromatic hydrocarbons C10-C50: 15,0 mg/kg', null, '2026-12-28');
  assert.equal(moahBefore.verdictClass, 'COMPLIANT_NO_ANOMALY_DETECTED');
  assert.ok(moahBefore.checks.some((check) => check.rule === 'moah_limit_not_yet_applicable'));
  assert.equal(coaVerdicts('Certificate of analysis\nMOAH: 7.0 mg/kg', null, '2030-01-01').verdictClass, 'PROVEN_ARITHMETIC_ANOMALY');
  assert.equal(coaVerdicts('Certificate of analysis\nMOAH: 7.0 mg/kg', null, '2027-01-01').verdictClass, 'COMPLIANT_NO_ANOMALY_DETECTED');
  assert.equal(coaVerdicts('Certificate of analysis\nMOSH C10-C50 30 mg/kg').verdictClass, 'COMPLIANT_NO_ANOMALY_DETECTED');
  assert.equal(coaVerdicts('Certificate of analysis\nMercure (Hg) 0,50 mg/kg').heavyMetalVerdicts.mercury, 'EXCEEDS_THRESHOLD');
  assert.equal(coaVerdicts('Analysenzertifikat — Rohstoff, Charge 1\nBlei (Pb) 0,03 mg/kg').verdictClass, 'INSUFFICIENT_DATA');
  assert.equal(coaVerdicts('Certificat d\'analyse — matière première, lot 1\nPlomb (Pb) 0,03 mg/kg').verdictClass, 'INSUFFICIENT_DATA');
  assert.equal(coaVerdicts('Certificate of analysis\nCadmium (Cd) < 0,5 mg/kg, daily serving 2 g').heavyMetalVerdicts.cadmium, 'UNVERIFIABLE_LOQ_TOO_HIGH');
  for (const text of ['Serving size: 1 lozenge\nZinc 5 mg', 'Serving size: 1 stick pack\nZinc 5 mg', 'Serving size: 500 mg\nMulberry extract 500 mg']) {
    const r = analyzeLabel(text);
    const engines = Object.fromEntries(r.engines.map((e) => [e.id, e.status]));
    assert.ok(!('syntax' in engines), text);
  }
});

test('v2.1.1: dynamic regulatory clock, serving adjectives, silence on unscoreable labels, Serving size priority', () => {
  const nmnLabel = 'Serving size: 1 capsule\nBeta-nicotinamide mononucleotide 250 mg';
  const before = analyzeLabel(nmnLabel, { referenceDate: '2026-12-28' });
  const after = analyzeLabel(nmnLabel, { referenceDate: '2027-01-04' });
  assert.ok((before.meta.euRegulatoryFlags ?? []).some((flag) => flag.code === 'authorized_novel_food_not_yet_applicable'));
  assert.ok((after.meta.euRegulatoryFlags ?? []).some((flag) => flag.code === 'authorized_novel_food_within_ceiling'));
  assert.ok(!(after.meta.euRegulatoryFlags ?? []).some((flag) => flag.code === 'authorized_novel_food_not_yet_applicable'));
  assert.ok(!(before.meta.euRegulatoryFlags ?? []).some((flag) => flag.code === 'authorized_novel_food_within_ceiling'));

  for (const [text, count] of [
    ['Serving Size: 1 White Caplets\nZinc 5 mg', 1],
    ['Serving Size: 2 Enteric-Coated Tablets\nZinc 10 mg', 2],
    ['Serving Size: 1 Film Coated Caplet\nZinc 5 mg', 1],
    ['Serving Size: 1 Gastro-Résistante Gélule\nZinc 5 mg', 1],
  ]) {
    const result = analyzeLabel(text);
    assert.equal(result.meta.servingCount, count, text);
    assert.equal(result.meta.servingUnit, count === 2 ? 'tablet' : result.meta.servingUnit, text);
  }

  const ranged = analyzeLabel('Serving Size: 6 to 12 Grams\nBlend 1000 mg');
  assert.deepEqual(ranged.engines.map((engine) => engine.id).filter((id) => id === 'blend' || id === 'stoichiometry'), []);
  const ocr = analyzeLabel('Serving size: 1 capsule\nL-theanine 150 rn9, magnesium 80 mg');
  assert.deepEqual(ocr.engines.map((engine) => engine.id).filter((id) => id === 'blend' || id === 'stoichiometry'), []);

  const twoColumns = analyzeLabel('Par gélule | Pour 2 gélules | % AR\nCoenzyme Q10 100 mg | 200 mg | *\nMagnesium 50 mg | 100 mg | 13%\nServing size: 1 capsule');
  assert.equal(twoColumns.meta.servingCount, 1);
  assert.equal(twoColumns.meta.servingUnit, 'capsule');
});

test('Coenzym Q10 100 mg keeps its 100 mg and the existing UI fields are untouched', () => {
  const label = analyzeLabel('Pro Kapsel: Coenzym Q10 100 mg\nServing size: 1 capsule');
  assert.equal(label.meta.totalActiveMassMg, 100);
  const coa = analyzeCoa({ text: 'Certificate of analysis\nLead (Pb) 0.12 mg/kg (LOQ 0.10 mg/kg)', pageCount: 1, sizeBytes: 60, sha256: 'x', now: '2026-12-28' });
  assert.ok(Array.isArray(coa.checks) && coa.checks.length >= 8);
  assert.ok(coa.meta && typeof coa.generatedAt === 'string');
  assert.equal(coa.verdictClass, 'COMPLIANT_NO_ANOMALY_DETECTED');
  assert.equal(coa.heavyMetalVerdicts.lead, 'COMPLIANCE_VERIFIABLE');
  assert.equal(coa.loqVerifiable, true);
});
