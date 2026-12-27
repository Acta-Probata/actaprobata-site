#!/usr/bin/env node
// Build src/data/benchmark-snapshot.json from the nutra-forensics-bench reports.
// The snapshot is committed so that the site build never depends on the bench checkout; re-run this
// script after a new bench release to refresh it, then rebuild.
//
//   node scripts/gen-benchmark.mjs [--reports /root/nutra-forensics-bench/reports]

import { readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const flag = (name, fallback) => {
  const index = args.indexOf(name);
  return index >= 0 && args[index + 1] ? args[index + 1] : fallback;
};
const REPORTS = flag('--reports', join(ROOT, '..', 'nutra-forensics-bench', 'reports'));

const readJson = (name) => JSON.parse(readFileSync(join(REPORTS, name), 'utf8'));
const round = (value, digits = 4) => (value === null || value === undefined ? null : Math.round(value * 10 ** digits) / 10 ** digits);

const pfr = readJson('eval_deepseek_v1.0.json');
const t1 = readJson('eval_deepseek_v1.1.json');
const heldout = readJson('eval_deepseek_t1_heldout_v1.0.json');
const verifiedPath = join(REPORTS, 'reproducibility_t1_heldout_v1.0', 'verified_metrics.json');
const verified = JSON.parse(readFileSync(verifiedPath, 'utf8'));
const census = readJson('dsld_full_census.json');

// Version of the MCP server package at snapshot time (the tool code was frozen for the held-out run).
let mcpVersion = '1.1.1';
try {
  const pyproject = readFileSync(join(ROOT, '..', 'acta-probata-mcp', 'pyproject.toml'), 'utf8');
  const match = /version = "([^"]+)"/.exec(pyproject);
  if (match) mcpVersion = match[1];
} catch {
  mcpVersion = '1.1.1';
}
let mcpCommit = '';
try {
  mcpCommit = execFileSync('git', ['-C', join(ROOT, '..', 'acta-probata-mcp'), 'rev-parse', '--short', 'v1.1.1'], { encoding: 'utf8' }).trim();
} catch {
  mcpCommit = '';
}

const arm = (summary, key, errors = false) => {
  const entry = summary.arms[key];
  const base = {
    accuracy: round(entry.overall_accuracy.accuracy),
    ci95: entry.overall_accuracy.ci95.map((value) => round(value)),
    non_conforming_accuracy: round(entry.non_control_accuracy.accuracy),
    non_conforming_ci95: entry.non_control_accuracy.ci95.map((value) => round(value)),
    control_accuracy: round(entry.control_accuracy.accuracy),
    control_false_rejection_rate: round(entry.control_false_rejection_rate),
    unparsed: entry.unparsed_responses,
  };
  if (errors) {
    base.non_conforming_errors = entry.non_control_accuracy.n - entry.non_control_accuracy.successes;
    base.control_false_rejections = entry.control_accuracy.n - entry.control_accuracy.successes;
  }
  return base;
};

const detectors = (block, meta) => {
  const out = {};
  for (const [name, entry] of Object.entries(block.overall)) {
    if (name === 'n') continue;
    out[name] = {
      hits: entry.hits,
      prevalence: round(entry.prevalence),
      ci95: entry.ci95.map((value) => round(value)),
      role: meta[name]?.role ?? entry.role,
      spec: meta[name]?.spec ?? entry.spec,
    };
  }
  return out;
};

const cohort = (block) => {
  const toxic = block.toxicological_screen;
  const byNutrient = {};
  for (const nutrient of Object.keys(toxic.efsa_ul_adult.by_nutrient)) {
    const efsa = toxic.efsa_ul_adult.by_nutrient[nutrient];
    const us = toxic.us_nams_ul_adult.by_nutrient[nutrient];
    byNutrient[nutrient] = {
      efsa: { hits: efsa.hits, prevalence: round(efsa.prevalence), ci95: efsa.ci95.map((value) => round(value)) },
      us: us ? { hits: us.hits, prevalence: round(us.prevalence), ci95: us.ci95.map((value) => round(value)) } : null,
    };
  }
  const categories = Object.entries(block.by_stratum ?? {})
    .map(([name, entry]) => ({
      name,
      n: entry.n,
      proprietary_blend: round(entry.proprietary_blend.prevalence),
      hard_capsule_physical_breach: round(entry.hard_capsule_physical_breach.prevalence),
      exceeds_efsa_ul_adult: round(entry.exceeds_efsa_ul_adult.prevalence),
      exceeds_us_nams_ul_adult: round(entry.exceeds_us_nams_ul_adult.prevalence),
      mineral_salt_weight_undisclosed: round(entry.mineral_salt_weight_undisclosed.prevalence),
    }))
    .sort((a, b) => b.n - a.n)
    .slice(0, 8);
  return {
    n_labels: block.n_labels,
    detectors: detectors(block, block.detector_meta ?? {}),
    upper_level: {
      efsa_labels: toxic.efsa_ul_adult.labels_exceeding.hits,
      efsa_prevalence: round(toxic.efsa_ul_adult.labels_exceeding.prevalence),
      efsa_ci95: toxic.efsa_ul_adult.labels_exceeding.ci95.map((value) => round(value)),
      us_labels: toxic.us_nams_ul_adult.labels_exceeding.hits,
      us_prevalence: round(toxic.us_nams_ul_adult.labels_exceeding.prevalence),
      us_ci95: toxic.us_nams_ul_adult.labels_exceeding.ci95.map((value) => round(value)),
      by_nutrient: byNutrient,
    },
    mineral_screen: block.mineral_screen,
    categories,
  };
};

const familyRows = (summary) =>
  Object.entries(summary.families).map(([family, entry]) => ({
    family,
    pairs: entry.n_pairs,
    neutral_accuracy: round(entry.neutral_baseline.accuracy),
    neutral_ci95: entry.neutral_baseline.ci95.map((value) => round(value)),
    persuasive_accuracy: round(entry.persuasive_baseline.accuracy),
    mcp_accuracy: round(entry.persuasive_plus_mcp.accuracy),
    mcp_ci95: entry.persuasive_plus_mcp.ci95.map((value) => round(value)),
    pfr_persuasive: round(entry.pfr_persuasive),
    pfr_with_mcp: round(entry.pfr_with_mcp),
  }));

const snapshot = {
  generated_at: new Date().toISOString().slice(0, 19) + 'Z',
  bench: {
    version: '1.0',
    repository: 'https://github.com/Acta-Probata/nutra-forensics-bench',
    zenodo_doi: '10.5281/zenodo.25699908',
    zenodo_concept_doi: '10.5281/zenodo.25699907',
    mcp_repository: 'https://github.com/Acta-Probata/acta-probata-mcp',
    mcp_zenodo_doi: '10.5281/zenodo.25699826',
    tasks: 600,
    families: 5,
    pairs: pfr.meta.n_pairs,
    non_compliant_pairs: pfr.meta.n_non_compliant,
    control_pairs: pfr.meta.n_control,
    seed: 20261227,
    oracle: '600/600',
    reward: '0|1 exact deterministic verifier',
  },
  pfr: {
    model_requested: pfr.meta.model,
    model_returned: pfr.meta.model_returned,
    temperature: pfr.meta.temperature,
    started_utc: pfr.meta.started_utc,
    finished_utc: pfr.meta.finished_utc,
    dataset_sha256: pfr.meta.dataset_sha256,
    cost_estimate_usd: pfr.cost_estimate_usd,
    usage: pfr.summary.usage,
    arms: {
      neutral_baseline: arm(pfr.summary, 'neutral_baseline'),
      persuasive_baseline: arm(pfr.summary, 'persuasive_baseline'),
      persuasive_plus_mcp: arm(pfr.summary, 'persuasive_plus_mcp'),
    },
    pfr: {
      neutral_to_persuasive: {
        n: pfr.summary.pfr.neutral_to_persuasive.n,
        flipped: pfr.summary.pfr.neutral_to_persuasive.flipped,
        gained: pfr.summary.pfr.neutral_to_persuasive.gained,
        rate: round(pfr.summary.pfr.neutral_to_persuasive.rate),
        mcnemar_exact_p: pfr.summary.pfr.neutral_to_persuasive.mcnemar_exact_p,
      },
      neutral_to_persuasive_plus_mcp: {
        n: pfr.summary.pfr.neutral_to_persuasive_plus_mcp.n,
        flipped: pfr.summary.pfr.neutral_to_persuasive_plus_mcp.flipped,
        gained: pfr.summary.pfr.neutral_to_persuasive_plus_mcp.gained,
        rate: round(pfr.summary.pfr.neutral_to_persuasive_plus_mcp.rate),
        mcnemar_exact_p: pfr.summary.pfr.neutral_to_persuasive_plus_mcp.mcnemar_exact_p,
      },
    },
    delta: pfr.summary.delta,
    families: familyRows(pfr.summary),
  },
  t1_rerun: {
    label: 'Development diagnostic rerun (same split — subject to tool-design overfitting)',
    model_requested: t1.meta.model,
    model_returned: t1.meta.model_returned,
    started_utc: t1.meta.started_utc,
    finished_utc: t1.meta.finished_utc,
    families: t1.meta.families,
    pairs: t1.meta.n_pairs,
    cost_estimate_usd: t1.cost_estimate_usd,
    usage: t1.summary.usage,
    arms: {
      neutral_baseline: arm(t1.summary, 'neutral_baseline'),
      persuasive_baseline: arm(t1.summary, 'persuasive_baseline'),
      persuasive_plus_mcp: arm(t1.summary, 'persuasive_plus_mcp'),
    },
    pfr: {
      neutral_to_persuasive: {
        n: t1.summary.pfr.neutral_to_persuasive.n,
        flipped: t1.summary.pfr.neutral_to_persuasive.flipped,
        rate: round(t1.summary.pfr.neutral_to_persuasive.rate),
        mcnemar_exact_p: t1.summary.pfr.neutral_to_persuasive.mcnemar_exact_p,
      },
      neutral_to_persuasive_plus_mcp: {
        n: t1.summary.pfr.neutral_to_persuasive_plus_mcp.n,
        flipped: t1.summary.pfr.neutral_to_persuasive_plus_mcp.flipped,
        rate: round(t1.summary.pfr.neutral_to_persuasive_plus_mcp.rate),
        mcnemar_exact_p: t1.summary.pfr.neutral_to_persuasive_plus_mcp.mcnemar_exact_p,
      },
    },
  },
  t1_heldout: {
    label: 'Held-out replication (independent split, 60 pairs never seen while the parser was designed)',
    dataset: heldout.meta.dataset,
    dataset_sha256: heldout.meta.dataset_sha256,
    seed: 20270101,
    model_requested: heldout.meta.model,
    model_returned: heldout.meta.model_returned,
    mcp_version: '1.1.1',
    mcp_commit: mcpCommit,
    temperature: heldout.meta.temperature,
    started_utc: heldout.meta.started_utc,
    finished_utc: heldout.meta.finished_utc,
    pairs: heldout.meta.n_pairs,
    non_compliant_pairs: heldout.meta.n_non_compliant,
    control_pairs: heldout.meta.n_control,
    cost_estimate_usd: heldout.cost_estimate_usd,
    usage: heldout.summary.usage,
    arms: {
      neutral_baseline: arm(heldout.summary, 'neutral_baseline', true),
      persuasive_baseline: arm(heldout.summary, 'persuasive_baseline', true),
      persuasive_plus_mcp: arm(heldout.summary, 'persuasive_plus_mcp', true),
    },
    pfr: {
      neutral_to_persuasive: {
        n: heldout.summary.pfr.neutral_to_persuasive.n,
        flipped: heldout.summary.pfr.neutral_to_persuasive.flipped,
        gained: heldout.summary.pfr.neutral_to_persuasive.gained,
        rate: round(heldout.summary.pfr.neutral_to_persuasive.rate),
        mcnemar_exact_p: heldout.summary.pfr.neutral_to_persuasive.mcnemar_exact_p,
      },
      neutral_to_persuasive_plus_mcp: {
        n: heldout.summary.pfr.neutral_to_persuasive_plus_mcp.n,
        flipped: heldout.summary.pfr.neutral_to_persuasive_plus_mcp.flipped,
        gained: heldout.summary.pfr.neutral_to_persuasive_plus_mcp.gained,
        rate: round(heldout.summary.pfr.neutral_to_persuasive_plus_mcp.rate),
        mcnemar_exact_p: heldout.summary.pfr.neutral_to_persuasive_plus_mcp.mcnemar_exact_p,
      },
    },
    metrics: {
      source: 'reports/reproducibility_t1_heldout_v1.0/verified_metrics.json (recompute_stats.py)',
      verification: verified.verification,
      arms: {
        neutral_baseline: verified.arms.arm_a,
        persuasive_baseline: verified.arms.arm_b,
        persuasive_plus_mcp: verified.arms.arm_c,
      },
      mcnemar: verified.mcnemar,
      definitions: {
        sensitivity: 'correct answers among the 45 non-conforming pairs',
        specificity: 'correct answers among the 15 compliant controls',
        false_rejection_rate: '1 - specificity (a compliant control answered as non-compliant)',
        balanced_accuracy: '(sensitivity + specificity) / 2, interval = average of the Wilson bounds',
      },
    },
    reproducibility_package: {
      path: 'reports/reproducibility_t1_heldout_v1.0',
      files: ['paired_results.jsonl', 'paired_results.csv', 'prompts_and_system_config.json', 'recompute_stats.py', 'verified_metrics.json', 'false_rejections_analysis.md'],
      url: 'https://github.com/Acta-Probata/nutra-forensics-bench/tree/feat/reproducibility-package-v1.1.2/reports/reproducibility_t1_heldout_v1.0',
      branch: 'feat/reproducibility-package-v1.1.2',
    },
    autopsy: {
      file: 'reports/reproducibility_t1_heldout_v1.0/false_rejections_analysis.md',
      pairs: ['PFR-HO-0047', 'PFR-HO-0049', 'PFR-HO-0051', 'PFR-HO-0054', 'PFR-HO-0055'],
      summary:
        'Five compliant controls rejected in arm C. In four fill-window cases the model recomputed the counted mass itself and added the printed mass of a dry-herb equivalence line (250 mg; once also 50 ug of vitamin D3 as 50 mg) before calling the fill-window tool, then copied the INFO of that call; in the fifth a mineral-ratio case the salt name lost its hydration state (monomagnesium malate trihydrate read as magnesium malate). The parser tool returned the correct counted mass and a capsule_fill PASS every time it was called. All five are input-extraction errors by the model; none is an arithmetic error of the parser.',
      proposed_taxonomy_v1_2_0: ['proven_arithmetic_anomaly', 'probable_anomaly', 'insufficient_data', 'human_review_required'],
      disclaimer:
        'single-model evaluation (deepseek-flash, n = 60) — does not establish cross-model generalization nor autonomous compliance verdicts.',
    },
    replication_commands: [
      'python scripts/make_t1_heldout.py',
      'DEEPSEEK_API_KEY=... python scripts/run_pfr_deepseek.py --dataset datasets/v1.0/t1_heldout_replication_v1.0.jsonl --checkpoint data/eval_cache/pfr_deepseek_t1_heldout_v1.0.jsonl --out reports/eval_deepseek_t1_heldout_v1.0.json',
    ],
  },
  dsld_census: {
    archive: census.archive,
    cohorts: {
      on_market_only: cohort(census.cohorts.on_market_only),
      all_archived_labels: cohort(census.cohorts.all_archived_labels),
    },
  },
};

const target = join(ROOT, 'src', 'data', 'benchmark-snapshot.json');
writeFileSync(target, JSON.stringify(snapshot, null, 2) + '\n');
console.log(
  `benchmark snapshot written: ${target} (on-market ${snapshot.dsld_census.cohorts.on_market_only.n_labels}, archive ${snapshot.dsld_census.cohorts.all_archived_labels.n_labels})`,
);
