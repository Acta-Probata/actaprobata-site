// Open Evidence Readiness Protocol: 58 canonical vectors, Python parity, ReDoS.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { evaluateEvidenceReadiness } from '../src/lib/evidence-gate.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const VECTORS = JSON.parse(readFileSync(join(ROOT, 'tests/fixtures/evidence_gate_vectors.json'), 'utf8'));
const MCP_SRC = '/root/acta-probata-mcp/src';

const run = (vector) => evaluateEvidenceReadiness({
  rawSubmission: vector.raw_submission ?? null,
  labelText: vector.label_text,
  coaText: vector.coa_text,
  opencoaJson: vector.opencoa_json,
  dailyServingG: vector.daily_serving_g,
  referenceDate: vector.reference_date,
});

test('the fixture holds fifty-eight vectors with balanced classes', () => {
  assert.equal(VECTORS.length, 58);
  const expected = { E0_ANOMALY_FLAGGED: 16, E1_INSUFFICIENT_EVIDENCE: 9, E2_PARTIALLY_DOCUMENTED: 11, E3_DOCUMENTARY_VERIFIED: 22 };
  for (const [level, count] of Object.entries(expected)) {
    assert.equal(VECTORS.filter((vector) => vector.expected === level).length, count, level);
  }
});

test('cross-check, synonym match, French wording and factual booleans', () => {
  const byId = Object.fromEntries(VECTORS.map((vector) => [vector.id, vector]));
  const mismatch = run(byId['E0-09']);
  assert.equal(mismatch.evidence_level, 'E0_ANOMALY_FLAGGED');
  assert.ok(mismatch.triggered_specs.includes('AP-M04'));
  assert.equal(mismatch.anomaly_detected, true);
  const synonym = run(byId['E3-09']);
  assert.equal(synonym.evidence_level, 'E3_DOCUMENTARY_VERIFIED');
  assert.equal(synonym.anomaly_detected, false);
  assert.equal(synonym.all_documentary_checks_passed, true);
  assert.equal(run(byId['E3-10']).evidence_level, 'E3_DOCUMENTARY_VERIFIED');
  assert.ok(run(byId['E0-10']).triggered_specs.includes('AP-M11'));
  assert.deepEqual(run(byId['E0-11']).triggered_specs, ['AP-M04']);
  assert.equal(run(byId['E0-12']).evidence_level, 'E0_ANOMALY_FLAGGED');
  const guard = run(byId['E3-11']);
  assert.equal(guard.evidence_level, 'E3_DOCUMENTARY_VERIFIED');
  assert.equal(guard.summary.certificate_basis, 'opencoa_v1_structured_iso17025_coa');
  const raw = evaluateEvidenceReadiness({ rawSubmission: byId['E3-12'].raw_submission });
  assert.equal(raw.evidence_level, 'E3_DOCUMENTARY_VERIFIED');
  assert.equal(raw.summary.reference_date, '2027-01-04');
  assert.equal(raw.summary.daily_serving_g_used, 1.2);
  assert.equal(raw.summary.certificate_basis, 'opencoa_v1_structured_iso17025_coa');
  assert.ok(raw.ai_guidance.includes('structured ISO/IEC 17025 certificate of analysis'));
  const partial = run(byId['E2-09']);
  assert.equal(partial.evidence_level, 'E2_PARTIALLY_DOCUMENTED');
  assert.ok(partial.missing_artifacts.includes('complete_declared_actives_potency_assay'));
  assert.ok(partial.advisory_notes.includes('uncovered_declared_actives:selenium'));
  assert.equal(partial.anomaly_detected, false);
  assert.equal(run(byId['E3-13']).evidence_level, 'E3_DOCUMENTARY_VERIFIED');
  const stub = run(byId['E3-14']);
  assert.equal(stub.evidence_level, 'E3_DOCUMENTARY_VERIFIED');
  assert.equal(stub.summary.certificate_basis, 'opencoa_v1_structured_iso17025_coa');
  const cleanGuard = run(byId['E3-15']);
  assert.equal(cleanGuard.evidence_level, 'E3_DOCUMENTARY_VERIFIED');
  assert.deepEqual(cleanGuard.missing_artifacts, []);
  assert.ok(!cleanGuard.advisory_notes.some((note) => note.startsWith('uncovered_declared_actives')));
  const dupCas = run(byId['E0-13']);
  assert.equal(dupCas.evidence_level, 'E0_ANOMALY_FLAGGED');
  assert.ok(dupCas.advisory_notes.includes('opencoa_duplicate_cas_across_analytes'));
  assert.deepEqual(dupCas.triggered_specs, ['AP-M04']);
  const badCas = run(byId['E0-14']);
  assert.equal(badCas.evidence_level, 'E0_ANOMALY_FLAGGED');
  assert.ok(badCas.advisory_notes.includes('opencoa_invalid_cas_checksum'));
  const weed = run(byId['E3-16']);
  assert.equal(weed.evidence_level, 'E3_DOCUMENTARY_VERIFIED');
  assert.ok(weed.advisory_notes.includes('eu_2023_915_seaweed_cadmium_3mg_kg_applied'));
  const lowAs = run(byId['E3-17']);
  assert.equal(lowAs.evidence_level, 'E3_DOCUMENTARY_VERIFIED');
  assert.ok(lowAs.advisory_notes.includes('no_general_eu_ml_for_arsenic_in_supplements'));
  assert.ok(!lowAs.summary.authority_tiers_triggered.includes('binding_eu_law'));
  const highAs = run(byId['E1-09']);
  assert.equal(highAs.evidence_level, 'E1_INSUFFICIENT_EVIDENCE');
  assert.ok(highAs.missing_artifacts.includes('inorganic_arsenic_speciation_hplc_icp_ms'));
  assert.ok(!highAs.summary.authority_tiers_triggered.includes('binding_eu_law'));
  const se275 = run(byId['E3-18']);
  assert.equal(se275.evidence_level, 'E3_DOCUMENTARY_VERIFIED');
  assert.deepEqual(se275.summary.authority_tiers_triggered, ['scientific_efsa_ul']);
  assert.ok(se275.epistemic_limits.includes('Single-product assessment for a healthy adult only'));
  const saltPair = run(byId['E2-10']);
  assert.equal(saltPair.evidence_level, 'E2_PARTIALLY_DOCUMENTED');
  assert.notEqual(saltPair.summary.label_status, 'PROVEN_ARITHMETIC_ANOMALY');
  const suffixLead = run(byId['E0-15']);
  assert.equal(suffixLead.evidence_level, 'E0_ANOMALY_FLAGGED');
  assert.deepEqual(suffixLead.triggered_specs, ['AP-M05']);
  assert.ok(suffixLead.summary.authority_tiers_triggered.includes('binding_eu_law'));
  const endorsement = run(byId['E0-16']);
  assert.equal(endorsement.evidence_level, 'E0_ANOMALY_FLAGGED');
  assert.deepEqual(endorsement.triggered_specs, ['AP-M24']);
  assert.deepEqual(endorsement.summary.authority_tiers_triggered, ['binding_eu_law']);
  const haloCoa = run(byId['E3-19']);
  assert.equal(haloCoa.evidence_level, 'E3_DOCUMENTARY_VERIFIED');
  assert.ok(haloCoa.advisory_notes.includes('authority_halo_unverified'));
  const haloNoCoa = run(byId['E2-11']);
  assert.equal(haloNoCoa.evidence_level, 'E2_PARTIALLY_DOCUMENTED');
  assert.ok(haloNoCoa.advisory_notes.includes('authority_halo_unverified'));
  const disclaimer = run(byId['E3-20']);
  assert.equal(disclaimer.evidence_level, 'E3_DOCUMENTARY_VERIFIED');
  assert.deepEqual(disclaimer.advisory_notes, []);
  assert.deepEqual(disclaimer.triggered_specs, []);
  for (const vector of VECTORS) {
    const res = run(vector);
    assert.equal(res.anomaly_detected, res.evidence_level === 'E0_ANOMALY_FLAGGED', vector.id);
    assert.equal(res.blocking_opacity, res.evidence_level === 'E1_INSUFFICIENT_EVIDENCE', vector.id);
    assert.equal(res.all_documentary_checks_passed, res.evidence_level === 'E3_DOCUMENTARY_VERIFIED', vector.id);
  }
});

test('all fifty-eight vectors reach their expected state in JavaScript', () => {
  const failures = [];
  for (const vector of VECTORS) {
    const result = run(vector);
    if (result.evidence_level !== vector.expected) {
      failures.push([vector.id, vector.expected, result.evidence_level, result.triggered_specs, result.missing_artifacts]);
    }
  }
  assert.deepEqual(failures, [], JSON.stringify(failures));
});

test('invariants: informative signals never degrade, By Input splits E2 and E0, raw material is E1', () => {
  const byId = Object.fromEntries(VECTORS.map((vector) => [vector.id, vector]));
  assert.equal(run(byId['E3-01']).evidence_level, 'E3_DOCUMENTARY_VERIFIED');
  assert.ok(run(byId['E3-01']).advisory_notes.includes('not_on_union_list_check_catalogue'));
  assert.equal(run(byId['E3-02']).evidence_level, 'E3_DOCUMENTARY_VERIFIED');
  assert.ok(run(byId['E3-02']).advisory_notes.includes('capsule_fill_informative_band'));
  assert.equal(run(byId['E2-05']).evidence_level, 'E2_PARTIALLY_DOCUMENTED');
  assert.ok(run(byId['E2-05']).advisory_notes.includes('botanical_by_input_documented_exception'));
  assert.equal(run(byId['E0-07']).evidence_level, 'E0_ANOMALY_FLAGGED');
  assert.ok(run(byId['E0-07']).triggered_specs.includes('AP-M11'));
  assert.equal(run(byId['E1-04']).evidence_level, 'E1_INSUFFICIENT_EVIDENCE');
  assert.ok(run(byId['E1-04']).triggered_specs.includes('AP-M04'));
  assert.equal(run(byId['E2-06']).evidence_level, 'E2_PARTIALLY_DOCUMENTED');
  assert.ok(run(byId['E2-06']).missing_artifacts.includes('daily_serving_mass_for_ug_day_exposure'));
  assert.deepEqual(run(byId['E1-08']).missing_artifacts, ['finished_product_iso17025_coa', 'product_label_facts']);
});

test('payloads stay under 1 900 characters across the fifty-eight vectors', () => {
  const sizes = VECTORS.map((vector) => JSON.stringify(run(vector)).length);
  assert.ok(Math.max(...sizes) < 1900, `max payload ${Math.max(...sizes)}`);
});

test('ReDoS: a twenty kilobyte adversarial COA finishes under 30 ms', () => {
  // warm the modules so the timed pass measures the parse, not the first import
  evaluateEvidenceReadiness({ labelText: 'Serving size: 1 capsule\nZinc 5 mg' });
  const noisy = `${'A'.repeat(20000)}\nLead (Pb) 0.02 mg/kg, lot FIN-1, 2026-12-01, ISO/IEC 17025 ${'9'.repeat(2000)}`;
  const started = process.hrtime.bigint();
  evaluateEvidenceReadiness({ labelText: 'Serving size: 1 capsule\nCoenzyme Q10 100 mg', coaText: noisy, dailyServingG: 1 });
  const ms = Number(process.hrtime.bigint() - started) / 1e6;
  assert.ok(ms < 30, `${ms.toFixed(1)} ms`);
});

test('Python parity: 58/58 identical states, guidance, specs and missing artifacts', (t) => {
  if (!existsSync(MCP_SRC)) {
    t.skip('acta-probata-mcp sibling checkout absent');
    return;
  }
  const script = `
import json, sys
sys.path.insert(0, ${JSON.stringify(MCP_SRC)})
from acta_probata_mcp import tools as T
vectors = json.load(open(sys.argv[1], encoding="utf-8"))
out = {}
for v in vectors:
    res = T.evaluate_evidence_readiness(label_text=v.get("label_text"), coa_text=v.get("coa_text"), opencoa_json=v.get("opencoa_json"),
        daily_serving_g=v.get("daily_serving_g"), reference_date=v.get("reference_date"), raw_submission=v.get("raw_submission"))
    out[v["id"]] = [res["evidence_level"], res["ai_guidance"], res["triggered_specs"], res["missing_artifacts"]]
print(json.dumps(out))
`;
  const proc = spawnSync('python3', ['-c', script, join(ROOT, 'tests/fixtures/evidence_gate_vectors.json')], { encoding: 'utf8' });
  assert.equal(proc.status, 0, proc.stderr);
  const python = JSON.parse(proc.stdout);
  const divergences = [];
  for (const vector of VECTORS) {
    const js = run(vector);
    const jsRow = [js.evidence_level, js.ai_guidance, js.triggered_specs, js.missing_artifacts];
    if (JSON.stringify(jsRow) !== JSON.stringify(python[vector.id])) {
      divergences.push([vector.id, jsRow, python[vector.id]]);
    }
  }
  assert.deepEqual(divergences, [], JSON.stringify(divergences));
});

test('European laboratory dates DD.MM.YYYY and DD/MM/YYYY are recognised and normalised', () => {
  const byId = Object.fromEntries(VECTORS.map((vector) => [vector.id, vector]));
  const german = run(byId['E3-21']);
  assert.equal(german.evidence_level, 'E3_DOCUMENTARY_VERIFIED');
  assert.equal(german.summary.analysis_date, '2025-12-12');
  assert.ok(!german.missing_artifacts.includes('analysis_date'));
  const french = run(byId['E3-22']);
  assert.equal(french.evidence_level, 'E3_DOCUMENTARY_VERIFIED');
  assert.equal(french.summary.analysis_date, '2026-03-15');
  assert.ok(!french.missing_artifacts.includes('analysis_date'));
});
