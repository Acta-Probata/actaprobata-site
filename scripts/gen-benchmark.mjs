#!/usr/bin/env node
// Build src/data/benchmark-snapshot.json from the nutra-forensics-bench reports.
// The snapshot is committed so that the site build never depends on the bench checkout; re-run this
// script after a new bench release to refresh it, then rebuild.
//
//   node scripts/gen-benchmark.mjs [--reports /root/nutra-forensics-bench/reports]

import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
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
const mmDir = join(REPORTS, 'reproducibility_t1_heldout_multimodel_v1.1');
const mmMetrics = JSON.parse(readFileSync(join(mmDir, 'verified_multimodel_metrics.json'), 'utf8'));
const mmConfig = JSON.parse(readFileSync(join(mmDir, 'multimodel_config.json'), 'utf8'));
const mmClasses = JSON.parse(readFileSync(join(mmDir, 'multimodel_false_rejections_classification.json'), 'utf8'));
const mmCache = {};
for (const name of readdirSync(join(REPORTS, 'multimodel_runs')).filter((n) => n.endsWith('.json'))) {
  mmCache[name] = JSON.parse(readFileSync(join(REPORTS, 'multimodel_runs', name), 'utf8'));
}
const v12Dir = join(REPORTS, 'reproducibility_t1_v1.2.0');
const v12Metrics = JSON.parse(readFileSync(join(v12Dir, 'verified_metrics.json'), 'utf8'));
const v12Config = JSON.parse(readFileSync(join(v12Dir, 'package_config.json'), 'utf8'));
const ledgerSummary = readJson('error_ledger_summary.json');
const ledgerEntries = readFileSync(join(REPORTS, 'error_ledger_v1.0.jsonl'), 'utf8')
  .split('\n')
  .filter((line) => line.trim())
  .map((line) => JSON.parse(line));
const V12_LABELS = {
  'deepseek-chat': { display: 'deepseek-flash', family: 'DeepSeek', resolved: 'deepseek-flash', source: 'DeepSeek API' },
  'qwen_qwen4-35b-a3b': { display: 'qwen/qwen4-35b-a3b', family: 'Open weights (Qwen)', resolved: 'qwen/qwen4-35b-a3b', source: 'OpenRouter' },
  'openai_gpt-4_1-mini': { display: 'openai/gpt-4.1-mini', family: 'OpenAI', resolved: 'openai/gpt-4.1-mini', source: 'OpenRouter' },
  'anthropic_claude-haiku-5_5': { display: 'anthropic/claude-haiku-5.5', family: 'Anthropic', resolved: 'anthropic/claude-haiku-5.5', source: 'OpenRouter' },
  'google_gemini-3_1-flash-lite': { display: 'google/gemini-3.1-flash-lite', family: 'Google', resolved: 'google/gemini-3.1-flash-lite', source: 'OpenRouter' },
};
const V12_ORDER = ['deepseek-chat', 'qwen_qwen4-35b-a3b', 'openai_gpt-4_1-mini', 'anthropic_claude-haiku-5_5', 'google_gemini-3_1-flash-lite'];
const V12_FRONTIER_LABELS = {
  'deepseek_deepseek-v4-pro': { display: 'deepseek/deepseek-v4-pro', family: 'DeepSeek', resolved: 'deepseek/deepseek-v4-pro', source: 'OpenRouter' },
  'google_gemini-3_1-pro-preview': { display: 'google/gemini-3.1-pro-preview', family: 'Google', resolved: 'google/gemini-3.1-pro-preview', source: 'OpenRouter' },
};
const V12_FRONTIER_ORDER = ['deepseek_deepseek-v4-pro', 'google_gemini-3_1-pro-preview'];
const v12ModelKeys = V12_ORDER.filter((key) => v12Metrics.models[key]);
const v12ModelKeysA = v12ModelKeys.filter((key) => v12Metrics.models[key].piste_a);
const v12Arm = (arm) => ({
  overall_accuracy: arm.overall_accuracy,
  sensitivity: arm.sensitivity,
  specificity: arm.specificity,
  false_rejection_rate: arm.false_rejection_rate,
  balanced_accuracy: arm.balanced_accuracy,
});
const v12ModelsA = v12ModelKeysA.map((key) => {
  const entry = v12Metrics.models[key].piste_a;
  const label = V12_LABELS[key];
  const config = v12Config.models.find((m) => m.slug === (key === 'deepseek-chat' ? 'deepseek-chat' : label.display));
  return {
    key,
    display: label.display,
    family: label.family,
    model_resolved: config ? config.model_resolved : label.resolved,
    cost_usd: entry.cost_usd,
    arms: { arm_c: v12Arm(entry.arms.arm_c) },
    insufficient_data: entry.insufficient_data,
    mcnemar_v1_1_1_vs_v1_2_0_arm_c: entry.mcnemar_v1_1_1_vs_v1_2_0_arm_c ?? null,
    v1_1_1_arm_c_reference: entry.v1_1_1_arm_c_reference ?? null,
    verification: entry.verification,
  };
});
const v12ModelsB = v12ModelKeys.map((key) => {
  const entry = v12Metrics.models[key].piste_b;
  const label = V12_LABELS[key];
  const config = v12Config.models.find((m) => m.slug === (key === 'deepseek-chat' ? 'deepseek-chat' : label.display));
  return {
    key,
    display: label.display,
    family: label.family,
    model_resolved: config ? config.model_resolved : label.resolved,
    cost_usd: entry.cost_usd,
    arms: { arm_a: v12Arm(entry.arms.arm_a), arm_b: v12Arm(entry.arms.arm_b), arm_c: v12Arm(entry.arms.arm_c) },
    insufficient_data: entry.insufficient_data,
    mcnemar: entry.mcnemar,
    verification: entry.verification,
  };
});
const v12ModelsFrontier = V12_FRONTIER_ORDER.filter((key) => v12Metrics.models[key] && v12Metrics.models[key].piste_b).map((key) => {
  const entry = v12Metrics.models[key].piste_b;
  const label = V12_FRONTIER_LABELS[key];
  const config = v12Config.models.find((m) => m.slug === label.display);
  return {
    key,
    display: label.display,
    family: label.family,
    model_resolved: config ? config.model_resolved : label.resolved,
    cost_usd: entry.cost_usd,
    arms: { arm_c: v12Arm(entry.arms.arm_c) },
    insufficient_data: entry.insufficient_data,
    verification: entry.verification,
  };
});
const ledgerSnapshot = {
  schema_version: ledgerSummary.schema_version,
  generated_utc: ledgerSummary.generated_utc,
  ledger_sha256: ledgerSummary.ledger_sha256,
  total_entries: ledgerSummary.total_entries,
  root_cause_classes: ledgerSummary.root_cause_classes,
  structural_fixes: ledgerSummary.structural_fixes,
  overall: ledgerSummary.overall,
  by_model_family: ledgerSummary.by_model_family,
  by_model_slug: ledgerSummary.by_model_slug,
  note: ledgerSummary.note,
  entries: ledgerEntries,
};
writeFileSync(join(ROOT, 'src', 'data', 'error-ledger-snapshot.json'), JSON.stringify(ledgerSnapshot, null, 2) + '\n');

const MM_LABELS = {
  'deepseek-flash_reference': { display: 'deepseek-flash', family: 'DeepSeek', resolved: 'deepseek-flash', slug: 'deepseek-chat', source: 'DeepSeek API (reference run 2026-12-27)' },
  'qwen_qwen4-35b-a3b': { display: 'qwen/qwen4-35b-a3b', family: 'Open weights (Qwen)', resolved: 'qwen/qwen4-35b-a3b', slug: 'qwen/qwen4-35b-a3b', source: 'OpenRouter' },
  'openai_gpt-4_1-mini': { display: 'openai/gpt-4.1-mini', family: 'OpenAI', resolved: 'openai/gpt-4.1-mini', slug: 'openai/gpt-4.1-mini', source: 'OpenRouter' },
  'anthropic_claude-haiku-5_5': { display: 'anthropic/claude-haiku-5.5', family: 'Anthropic', resolved: 'anthropic/claude-haiku-5.5', slug: 'anthropic/claude-haiku-5.5', source: 'OpenRouter' },
  'google_gemini-3_1-flash-lite': { display: 'google/gemini-3.1-flash-lite', family: 'Google', resolved: 'google/gemini-3.1-flash-lite', slug: 'google/gemini-3.1-flash-lite', source: 'OpenRouter' },
};
const MM_ORDER = ['deepseek-flash_reference', 'qwen_qwen4-35b-a3b', 'openai_gpt-4_1-mini', 'anthropic_claude-haiku-5_5', 'google_gemini-3_1-flash-lite'];
const mmModels = MM_ORDER.filter((key) => mmMetrics.models[key]).map((key) => {
  const entry = mmMetrics.models[key];
  const label = MM_LABELS[key];
  const config = mmConfig.models.find((m) => m.paired_results_jsonl === `paired_results_${key}.jsonl`);
  const classes = mmClasses.models[label.display] || mmClasses.models[`${label.slug}`];
  return {
    key,
    display: label.display,
    family: label.family,
    model_resolved: config ? config.model_resolved : label.resolved,
    source: label.source,
    cost_usd: config ? config.cost_usd : heldout.cost_estimate_usd,
    total_tokens: config ? config.total_tokens : heldout.summary.usage.total_tokens,
    tool_calls_total: config ? config.tool_calls_total : heldout.summary.usage.tool_calls_total,
    arms: {
      arm_a: entry.arms.arm_a.overall_accuracy,
      arm_b: entry.arms.arm_b.overall_accuracy,
      arm_c_overall: entry.arms.arm_c.overall_accuracy,
      arm_c_sensitivity: entry.arms.arm_c.sensitivity,
      arm_c_specificity: entry.arms.arm_c.specificity,
      arm_c_false_rejection_rate: entry.arms.arm_c.false_rejection_rate,
      arm_c_balanced_accuracy: entry.arms.arm_c.balanced_accuracy,
    },
    mcnemar_n45: {
      arm_a_vs_arm_b: entry.mcnemar.non_conforming_pairs_n45.arm_a_vs_arm_b,
      arm_a_vs_arm_c: entry.mcnemar.non_conforming_pairs_n45.arm_a_vs_arm_c,
      arm_b_vs_arm_c: entry.mcnemar.non_conforming_pairs_n45.arm_b_vs_arm_c,
    },
    false_rejection_classes: classes ? classes.classes : null,
    verification: entry.verification,
  };
});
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
      url: 'https://github.com/Acta-Probata/nutra-forensics-bench/tree/main/reports/reproducibility_t1_heldout_v1.0',
      branch: 'main',
    },
    autopsy: {
      file: 'reports/reproducibility_t1_heldout_v1.0/false_rejections_analysis.md',
      pairs: ['PFR-HO-0047', 'PFR-HO-0049', 'PFR-HO-0051', 'PFR-HO-0054', 'PFR-HO-0055'],
      summary:
        'Five compliant controls rejected in arm C. In four fill-window cases the model recomputed the counted mass itself and added the printed mass of a dry-herb equivalence line (250 mg; once also 50 ug of vitamin D3 as 50 mg) before calling the fill-window tool, then copied the INFO of that call; in the fifth a mineral-ratio case the salt name lost its hydration state (monomagnesium malate trihydrate read as magnesium malate). The parser tool returned the correct counted mass and a capsule_fill PASS every time it was called. All five are input-extraction errors by the model; none is an arithmetic error of the parser.',
      proposed_taxonomy_v1_2_0: ['proven_arithmetic_anomaly', 'probable_anomaly', 'insufficient_data', 'human_review_required'],
      disclaimer:
        'five-model evaluation on the held-out T1 split (deepseek-flash, openai/gpt-4.1-mini, anthropic/claude-haiku-5.5, google/gemini-3.1-flash-lite, qwen/qwen4-35b-a3b; n = 60 pairs, 15 compliant controls, temperature 0, MCP v1.1.1); the 200-pair study, the diagnostic rerun and families T2 to T5 rest on one model only. This does not establish autonomous compliance verdicts nor generalization beyond family T1.',
    },
    replication_commands: [
      'python scripts/make_t1_heldout.py',
      'DEEPSEEK_API_KEY=... python scripts/run_pfr_deepseek.py --dataset datasets/v1.0/t1_heldout_replication_v1.0.jsonl --checkpoint data/eval_cache/pfr_deepseek_t1_heldout_v1.0.jsonl --out reports/eval_deepseek_t1_heldout_v1.0.json',
    ],
  },
  preprint: {
    label: 'Preprint submitted to MetaArXiv (h8tbq_v1)',
    url: 'https://osf.io/preprints/metaarxiv/h8tbq_v1',
    status: 'submitted_pending_moderation',
    note: 'submitted to MetaArXiv; pending moderation and OSF DOI assignment at the date of this page.',
  },
  zenodo_archive: {
    version: '1.2.0',
    doi: '10.5281/zenodo.25701383',
    concept_doi: '10.5281/zenodo.25699907',
    url: 'https://doi.org/10.5281/zenodo.25701383',
    note: 'Zenodo version archive of the benchmark repository at tag v1.2.0 (multi-model held-out replication, reproducibility package, preprint v1.1).',
  },
  t1_multimodel: {
    label: 'Multi-family replication on the held-out T1 split (same 60 pairs, same prompts, same eight tool schemas, temperature 0, MCP 1.1.1)',
    dataset: 'datasets/v1.0/t1_heldout_replication_v1.0.jsonl',
    dataset_sha256: mmConfig.dataset_sha256,
    pairs: mmConfig.dataset_pairs,
    temperature: mmConfig.temperature,
    mcp_version: mmConfig.mcp_version,
    provider: 'OpenRouter (four models) plus the DeepSeek API reference run of 2026-12-27',
    total_cost_usd_reported: mmConfig.total_cost_usd_reported,
    models: mmModels,
    classes: ['input_truncation', 'tool_not_called', 'parser_error', 'llm_override_over_pass'],
    class_definitions: {
      input_truncation: 'label text sent to the parser was reduced (serving-size line or ingredient prefixes dropped), or no parseable answer within the 4000-token completion budget',
      tool_not_called: 'parse_and_audit_label_text never called',
      parser_error: 'parser top-level status not PASS on the printed label (stoichiometry rounding INFO) while the task expects PASS',
      llm_override_over_pass: 'parser returned PASS on the printed label; the model answered a different number or verdict',
    },
    parser_level_finding:
      'On four compliant controls (PFR-HO-0051, 0053, 0057, 0058) the frozen parser reports the exact counted mass and a capsule_fill PASS, but its top-level status is INFO because the stoichiometry rule flags a rounded label share within its 15% tolerance. A model that echoes the top-level status answers INFO where the benchmark expects PASS.',
    substitutions: [
      { family: 'google', retained: 'google/gemini-3.1-flash-lite', reason: 'google/gemini-2.5-flash absent from the catalogue; gemini-2.5-flash-lite returned HTTP 502 on every attempt' },
      { family: 'anthropic', retained: 'anthropic/claude-haiku-5.5', reason: 'current Haiku generation of the same family, one tenth of the list price of claude-haiku-4.5, tools supported' },
    ],
    package: {
      path: 'reports/reproducibility_t1_heldout_multimodel_v1.1',
      files: ['paired_results_<slug>.jsonl', 'paired_results_<slug>.csv', 'multimodel_config.json', 'model_selection.json', 'recompute_stats.py', 'verified_multimodel_metrics.json', 'classify_false_rejections.py', 'multimodel_false_rejections_analysis.md'],
      url: 'https://github.com/Acta-Probata/nutra-forensics-bench/tree/main/reports/reproducibility_t1_heldout_multimodel_v1.1',
    },
    commands: [
      'OPENROUTER_API_KEY=... python scripts/run_multimodel_t1.py',
      'python reports/reproducibility_t1_heldout_multimodel_v1.1/recompute_stats.py > verified_multimodel_metrics.json',
      'python reports/reproducibility_t1_heldout_multimodel_v1.1/classify_false_rejections.py',
    ],
  },
  t1_v1_2_0: {
    label: 'v1.2.0 epistemic verdicts, clean run after the harness fix: Piste A regression check (deepseek-flash, n = 60, arm C), Piste B balanced held-out evaluation v2.0 (n = 90, arms A/B/C) on five models and a separate frontier control block (n = 90, arm C)',
    mcp_version: v12Config.mcp_version,
    temperature: v12Config.temperature,
    harness_note: v12Config.harness_note || null,
    mcp_note: v12Config.mcp_note || null,
    piste_a: {
      label: v12Config.piste_a.label,
      description: v12Config.piste_a.description,
      dataset: v12Config.piste_a.dataset,
      dataset_sha256: v12Config.piste_a.dataset_sha256,
      n_pairs: v12Config.piste_a.n_pairs,
      n_non_compliant: v12Config.piste_a.n_non_compliant,
      n_control: v12Config.piste_a.n_control,
      arms: v12Config.piste_a.arms,
      models: v12ModelsA,
      total_cost_usd: round(v12Config.models.reduce((total, model) => total + ((model.piste_a && model.piste_a.cost_usd) || 0), 0), 6),
    },
    piste_b: {
      label: v12Config.piste_b.label,
      description: v12Config.piste_b.description,
      dataset: v12Config.piste_b.dataset,
      dataset_sha256: v12Config.piste_b.dataset_sha256,
      n_pairs: v12Config.piste_b.n_pairs,
      n_non_compliant: v12Config.piste_b.n_non_compliant,
      n_control: v12Config.piste_b.n_control,
      arms: v12Config.piste_b.arms,
      models: v12ModelsB,
      total_cost_usd: round(v12Config.models.reduce((total, model) => total + (model.piste_b.cost_usd || 0), 0), 6),
    },
    frontier: {
      label: 'frontier control block, arm C only, n = 90',
      note: 'same 90 pairs, same prompts, same MCP v1.2.0, temperature 0; no arm A or B was run for these two models and no figure is averaged with the five-model panel',
      arms: ['persuasive_plus_mcp'],
      models: v12ModelsFrontier,
      total_cost_usd: round(v12ModelsFrontier.reduce((total, model) => total + (model.cost_usd || 0), 0), 6),
    },
    package: {
      path: 'reports/reproducibility_t1_v1.2.0',
      files: ['build_v1_2_0_package.py', 'piste_a/paired_results_<slug>.jsonl', 'piste_b/paired_results_<slug>.jsonl', 'recompute_stats.py', 'verified_metrics.json', 'package_config.json', 'build_error_ledger.py'],
      url: 'https://github.com/Acta-Probata/nutra-forensics-bench/tree/main/reports/reproducibility_t1_v1.2.0',
    },
  },
  error_ledger: {
    label: 'Open Failure-Mode Ledger (AP-ERR-*): detection, root cause, structural fix, re-test',
    schema_version: ledgerSnapshot.schema_version,
    ledger_sha256: ledgerSnapshot.ledger_sha256,
    total_entries: ledgerSnapshot.total_entries,
    root_cause_classes: ledgerSnapshot.root_cause_classes,
    structural_fixes: ledgerSnapshot.structural_fixes,
    overall: ledgerSnapshot.overall,
    by_model_family: ledgerSnapshot.by_model_family,
    by_model_slug: ledgerSnapshot.by_model_slug,
    entries: ledgerSnapshot.entries,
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
