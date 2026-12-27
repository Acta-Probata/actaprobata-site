#!/usr/bin/env node
// Build src/data/benchmark-snapshot.json from the nutra-forensics-bench reports.
// The snapshot is committed so that the site build never depends on the bench checkout; re-run this
// script after a new bench release to refresh it, then rebuild.
//
//   node scripts/gen-benchmark.mjs [--reports /root/nutra-forensics-bench/reports]

import { readFileSync, writeFileSync } from 'node:fs';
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
const census = readJson('dsld_full_census.json');

const arm = (summary, key) => {
  const entry = summary.arms[key];
  return {
    accuracy: round(entry.overall_accuracy.accuracy),
    ci95: entry.overall_accuracy.ci95.map((value) => round(value)),
    non_conforming_accuracy: round(entry.non_control_accuracy.accuracy),
    non_conforming_ci95: entry.non_control_accuracy.ci95.map((value) => round(value)),
    control_accuracy: round(entry.control_accuracy.accuracy),
    control_false_rejection_rate: round(entry.control_false_rejection_rate),
    unparsed: entry.unparsed_responses,
  };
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
