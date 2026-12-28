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
  mcp_tools: 8,
};

const report = {
  schema_version: '1.0.0',
  platform_version: '2.0.0',
  generated_utc: new Date().toISOString().replace(/\.\d+Z$/, 'Z'),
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
      { name: 'actaprobata-site', command: 'npm test', suites: 'machine, coherence, api, taxonomy, v1.5.0, core parity, engine parity Python to JavaScript' },
      { name: 'acta-probata-mcp', command: 'pytest', suites: 'tools, protocol, distribution, constants parity, core tables' },
      { name: 'nutra-forensics-bench', command: 'pytest', suites: 'datasets, metrics, heldout, v1.2.0 package, ledger' },
    ],
    evaluation: {
      mcp_version: '1.2.0',
      balanced_heldout: 'https://actaprobata.org/benchmark/',
      failure_mode_ledger: 'https://actaprobata.org/api/v1/error-ledger.json',
    },
  },
};
writeFileSync(join(ROOT, 'public', 'api', 'v1', 'verification-report.json'), JSON.stringify(report, null, 2) + '\n');
console.log('verification-report written:', JSON.stringify({ parity_all_equal: report.checks.core_parity.all_equal, salts: salts.salts.length }));
