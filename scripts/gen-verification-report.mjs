#!/usr/bin/env node
// Build public/api/v1/verification-report.json: the machine record of what is checked per release.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const CORE = join(ROOT, 'src', 'data', 'core');
const PY_CORE = join(ROOT, '..', 'acta-probata-mcp', 'src', 'acta_probata_mcp', 'data', 'core');
const sha = (p) => createHash('sha256').update(readFileSync(p)).digest('hex');

const audit = JSON.parse(readFileSync(join(ROOT, 'reports', 'reference_audit_v2.0.json'), 'utf8'));
const coreFiles = readdirSync(CORE).filter((n) => n.endsWith('.json')).sort();
const parity = coreFiles.map((name) => ({
  file: name,
  sha256: sha(join(CORE, name)),
  python_sha256: existsSync(join(PY_CORE, name)) ? sha(join(PY_CORE, name)) : null,
  equal: existsSync(join(PY_CORE, name)) ? sha(join(CORE, name)) === sha(join(PY_CORE, name)) : null,
}));
const salts = JSON.parse(readFileSync(join(CORE, 'mineral_salts_v2.json'), 'utf8'));
const limits = JSON.parse(readFileSync(join(CORE, 'efsa_ul_and_national_limits_v2.json'), 'utf8'));
const annex = JSON.parse(readFileSync(join(CORE, 'eu_annex_iii_and_novel_food_v2.json'), 'utf8'));
const claims = JSON.parse(readFileSync(join(CORE, 'eu_rejected_health_claims_v2.json'), 'utf8'));
const counts = {
  mineral_salts: salts.salts.length,
  efsa_ul_nutrients: limits.nutrients.length,
  efsa_ul_established: limits.nutrients.filter((n) => n.efsa_status === 'ul_established').length,
  annex_iii_part_a: annex.annex_iii_consolidated.part_a.length,
  annex_iii_part_b: annex.annex_iii_consolidated.part_b.length,
  annex_iii_part_c: annex.annex_iii_consolidated.part_c.length,
  annex_iii_amendments: (annex.annex_iii_consolidated.post_consolidation_amendments || []).map((a) => a.celex),
  novel_food_entries: annex.novel_food_entries_v2.length,
  novel_food_status: annex.novel_food_entries_v2.reduce((acc, n) => { acc[n.status] = (acc[n.status] || 0) + 1; return acc; }, {}),
  rejected_health_claims: claims.total_entries,
  mcp_tools: 10,
};

const report = {
  schema_version: '1.0.0',
  platform_version: '2.1.0',
  generated_utc: salts.generated_utc || '2026-12-28T00:00:00Z',
  generator: 'scripts/gen-verification-report.mjs',
  method_page: 'https://actaprobata.org/methodology/',
  checks: {
    reference_audit: {
      artifact: '/reports/reference_audit_v2.0.json',
      specifications: audit.scope.specifications,
      urls_checked: audit.totals.urls_checked,
      urls_ok: audit.totals.urls_ok,
      cas_checked: audit.totals.cas_checked,
      cas_ok: audit.totals.cas_ok,
      dois_checked: audit.totals.dois_checked,
      dois_ok: audit.totals.dois_ok,
      pubmed_checked: audit.totals.pubmed_checked,
      blocked_or_broken: audit.totals.blocked_or_broken,
      urls_waf_blocked: (audit.blocked_by_waf_manual_check || []).filter((row) => [403, 429].includes(Number(row.status))).length,
      urls_broken: (audit.blocked_by_waf_manual_check || []).filter((row) => ![403, 429].includes(Number(row.status))).length,
      waf_label: 'WAF / automated access blocked - verified in browser',
      retractions: audit.totals.retractions,
    },
    core_parity: {
      core_version: salts.core_version,
      licence: salts.licence,
      mineral_salts: salts.salts.length,
      counts,
      files: parity,
      all_equal: parity.every((row) => row.equal === true),
    },
    lexical_audit: { command: 'npm run audit:lexical', expected_findings: 0 },
    test_suites: [
      { name: 'actaprobata-site', command: 'npm test', suites: 'machine, coherence, api, taxonomy, v1-5-0, core parity, engine parity Python to JavaScript' },
      { name: 'acta-probata-mcp', command: 'pytest', suites: 'tools, protocol, distribution, constants parity, core tables' },
      { name: 'nutra-forensics-bench', command: 'pytest', suites: 'datasets, metrics, heldout, v1.2.0 package, ledger' },
    ],
    evaluation: {
      mcp_version: '1.2.0',
      balanced_heldout: 'https://actaprobata.org/benchmark/',
      failure_mode_ledger: 'https://actaprobata.org/api/v1/error-ledger.json',
    },
    h2_realworld_rounds: {
      description: 'Real-world H2 rounds on the frozen engines: Round 1 was blocked by our own gates, Round 2 was a single blind run after class-level generalisation.',
      round_1: {
        n: 68, sealed_sha256: 'dc0054e56a841d825af9802ebf7439621426b6a3ba394dc39a3f489a23c5fa4c',
        gates: 'BLOCKED', s1: '35/40 (87.5%) Python, 36/40 (90%) JS', s2: '10/12 (83.3%)', s3: '7/8 (87.5%) Python, 6/8 (75%) JS',
        s4_certificates: '4/8', divergences: 4,
        reason: 'S4 certificates scored 4/8 and gates G2 to G6 failed; the release was frozen and no engine line was retuned on the sealed split.',
      },
      round_2: {
        n: 100, sealed_sha256: '3875b253fcf6ca5eec5403114e39817dc1e8d9dc6f4cb1d7e06aea95f127ee0c',
        single_blind_run: true, crashes: 0,
        s1: { n: 50, python: '48/50', js: '49/50', python_accuracy: 0.96, js_accuracy: 0.98, wilson_ci95_python: [0.8654, 0.989], wilson_ci95_js: [0.895, 0.9965] },
        s2: { n: 20, python: '20/20', js: '20/20', wilson_ci95: [0.8389, 1.0] },
        s3: { n: 14, python: '14/14', js: '14/14', wilson_ci95: [0.7847, 1.0] },
        s4: { n: 16, python: '16/16', js: '16/16', wilson_ci95: [0.8064, 1.0] },
        verdict_divergences: 0, sub_field_divergences: 4,
        max_payload_chars: 1875, redos_python_ms: { before: 44600, after: 13.8 }, redos_js_ms: { before: 6800, after: 6.2 },
        gates: { G1: true, G2: true, G3: true, G4: true, G5: true, G6: 'sub-field parity failed, verdicts identical' },
      },
      known_limits_v2_1_1: [
        'Four sub-field divergences between the Python and JavaScript engines on the sealed Round 2 split, with zero verdict difference: an abstained label keeps a blend or stoichiometry finding on the JavaScript side, and a French two-column header ("Pour 2 gélules") can be read as the serving size.',
        'A serving-size adjective before the form is not yet in the shared vocabulary ("Serving Size: 1 White Caplets"), so such a label returns INSUFFICIENT_DATA.',
      ],
    },
  },
};
writeFileSync(join(ROOT, 'public', 'api', 'v1', 'verification-report.json'), JSON.stringify(report, null, 2) + '\n');
console.log('verification-report written:', JSON.stringify({ parity_all_equal: report.checks.core_parity.all_equal, salts: salts.salts.length }));
