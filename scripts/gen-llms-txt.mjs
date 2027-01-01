/**
 * Generates public/llms.txt from the single source of truth in src/data/api-source.mjs so that every
 * count (pillars, canonical identifiers, published specifications, validation rules) is computed,
 * never typed. Run before build (prebuild) and before the test suite (pretest).
 */
import { existsSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  AUDIT_PROTOCOL_VERSION,
  OPENCOA_SCHEMA_VERSION,
  OPENCOA_STANDARD,
  OPENCOA_VALIDATOR_ERRATA,
  PILLARS,
  PLATFORM_VERSION,
  MCP_VERSION,
  PREPRINT_METAARXIV,
  BENCH_ZENODO_V1_2_0,
  SITE,
  SPECIFICATIONS,
  TAXONOMY_VERSION,
  ZENODO_DOIS,
  buildTaxonomyMap,
} from '../src/data/api-source.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));

const map = buildTaxonomyMap();
const totalIds = map.length;
const lastId = `AP-M${String(totalIds).padStart(2, '0')}`;
const publishedCount = SPECIFICATIONS.length;
const scheduledCount = map.filter((entry) => entry.status === 'scheduled').length;
const rulesCount = OPENCOA_STANDARD.validation_rules.length;

/** Compress AP-M01, AP-M02, AP-M03 into AP-M01–AP-M03 and join groups with commas. */
function compressIds(ids) {
  const numbers = ids
    .map((id) => Number(String(id).replace(/\D/g, '')))
    .filter((value) => Number.isFinite(value))
    .sort((a, b) => a - b);
  const groups = [];
  for (const value of numbers) {
    const last = groups[groups.length - 1];
    if (last && value === last[1] + 1) last[1] = value;
    else groups.push([value, value]);
  }
  return groups
    .map(([start, end]) => {
      const from = `AP-M${String(start).padStart(2, '0')}`;
      const to = `AP-M${String(end).padStart(2, '0')}`;
      return start === end ? from : `${from}–${to}`;
    })
    .join(', ');
}

const pillarLines = PILLARS.map((pillar) => {
  const published = pillar.published.length;
  const scheduled = pillar.scheduled.length;
  const parts = [];
  if (published > 0) parts.push(`${published} published: ${compressIds(pillar.published)}`);
  if (scheduled > 0) parts.push(`${scheduled} scheduled: ${compressIds(pillar.scheduled)}`);
  return `- [${pillar.id} · ${pillar.name}](${pillar.url}): ${parts.join('; ')}.`;
});

const specLines = SPECIFICATIONS.map(
  (spec) => `- [${spec.id} — ${spec.title}](${spec.canonical_url})`,
);

const digestFiles = ['llms-core.txt', 'llms-specs.txt', 'llms-coa.txt'];
const digestLines = digestFiles
  .map((name) => {
    const file = join(ROOT, 'public', name);
    if (!existsSync(file)) return null;
    return `- [${name}](${SITE}/${name}) (${statSync(file).size} bytes): ${name === 'llms-core.txt' ? 'compact summary of the audit rules, thresholds and master table URLs' : name === 'llms-specs.txt' ? 'one line per specification, AP-M01 to AP-M42, with its central rule and canonical URL' : 'OpenCOA v1.0 contract, discovery document and certificate-of-analysis audit rules'}`;
  })
  .filter(Boolean);

const lines = [
  '# Acta Probata',
  '',
  `> Open forensic documentation standards for dietary supplements: the OpenCOA v${OPENCOA_STANDARD.version} certificate-of-analysis specification and JSON schema, the AP-M forensic taxonomy (${PILLARS.length} pillars, ${totalIds} canonical identifiers, ${publishedCount} published specifications), a client-side COA PDF inspector, a label scanner, a multi-bottle stack auditor, a bibliography and citation integrity auditor, a stability screening calculator, a public correction log, and a static JSON API. Initiated and funded by Maison XIX. Zero advertising, zero affiliate links, zero paid seals. Specifications and data are published under CC BY 4.0. Full single-document digest: ${SITE}/llms-full.txt`,
  '',
  `Notice: the 6-pillar audit protocol v${AUDIT_PROTOCOL_VERSION} is published at ${SITE}/audit-protocol/ with a single-fetch plain-text mirror at ${SITE}/llms-audit.txt.`,
  `Identical rules apply to every brand without exception; protocol v${AUDIT_PROTOCOL_VERSION} is declarative and ships no client JavaScript.`,
  '',
  ...(digestLines.length > 0 ? ['## Compact digests (flat text, under 25 000 bytes each)', '', ...digestLines, ''] : []),
  '## Core documents',
  '',
  `- [Master reference tables](${SITE}/tables/): four HTML tables built from the canonical JSON core (mineral salt stoichiometry, upper limits by jurisdiction, certificate thresholds, EU regulatory traps), no client JavaScript.`,
  '',
  `- [Charter & Editorial Governance](${SITE}/charter/): mandate, funding disclosure, four methodological guardrails, evidence hierarchy, corrections policy and pre-publication protocol.`,
  `- [Charter — Origin, Governance & Declared Conflict of Interest](${SITE}/charter/#funding): Acta Probata is initiated and funded by Maison XIX (declared commercial alignment, shared founding direction); strict equality of treatment, publication of unfavourable findings, no funder veto.`,
  `- [Methodology](${SITE}/methodology/): source hierarchy, reproducible verification protocol, automated verification pipeline per release, versioned evolution and epistemic boundaries.`,
  `- [OpenCOA v${OPENCOA_STANDARD.version} Specification & Validator](${OPENCOA_STANDARD.canonical_url}): schema fields, ${rulesCount} validation rules and a browser-side JSON validator. DOI ${OPENCOA_STANDARD.doi} (concept DOI ${OPENCOA_STANDARD.concept_doi}) · source repository ${OPENCOA_STANDARD.repository_url}`,
  `- [Open Evidence Readiness Protocol (E0-E3)](${SITE}/standards/evidence-gate/): four documentary states, strict priority E0 over E1 over E2 over E3, deterministic conditions, missing artifacts and the epistemic limits.`,
  `- [Acta Probata Audit Protocol v${AUDIT_PROTOCOL_VERSION} (6 pillars, single fetch)](${SITE}/audit-protocol/): executive fast-path core, source-independence tiers, 21 published human RCT floor benchmarks, six scanners covering 26 failure modes, 5 anonymised calibration cases and the complete AP-M01 to AP-M42 decision matrix. Plain-text mirror: ${SITE}/llms-audit.txt (same protocol_version and canonical_spec_sha256).`,
  `- [About Acta Probata](${SITE}/about/): what the platform is and is not (open, deterministic documentary verification; MIT code; funded by Maison XIX; not a laboratory, not a certification body).`,
  `- [Forensic guides](${SITE}/guides/): four long-form guides (reading a supplement COA, heavy metals 2023/915 vs USP 2232 vs Prop 65, mineral stoichiometry and capsule fill, EU novel food, EFSA ULs and prohibited claims).`,
  `- [Guide: how to read and verify a supplement COA](${SITE}/guides/how-to-read-a-supplement-coa/): ISO/IEC 17025 scope, LOQ traps, By Input, multi-active coverage, CAS RN checks, potency arithmetic.`,
  `- [Guide: heavy metals, (EU) 2023/915 vs USP 2232 vs Prop 65](${SITE}/guides/heavy-metals-eu-2023-915-vs-usp-2232-prop-65/): three authority tiers, exposure formula, arsenic speciation, worst-case merging.`,
  `- [Guide: mineral stoichiometry and capsule fill math](${SITE}/guides/mineral-stoichiometry-and-capsule-fill-math/): elemental shares, fill windows for size 0, 00 and 000, elemental-in-salt reading trap.`,
  `- [Guide: EU novel food, EFSA upper limits and prohibited claims](${SITE}/guides/eu-novel-food-efsa-ul-and-prohibited-claims/): four authority tiers, Article 12(c), authority halo, Novel Food dates.`,
  `- [OpenCOA v${OPENCOA_STANDARD.version} JSON Schema](${OPENCOA_STANDARD.schema_url}): JSON Schema Draft 2020-12, CC BY 4.0.`,
  `- [OpenCOA v${OPENCOA_STANDARD.version} example document](${OPENCOA_STANDARD.example_url}): generic example, no commercial brand.`,
  `- [Forensic Taxonomy — AP-M series](${SITE}/taxonomy/): ${PILLARS.length} structural pillars, ${totalIds} canonical identifiers (AP-M01 to ${lastId}), ${publishedCount} published specifications, ${scheduledCount} scheduled.`,
  `- [AP-M taxonomy dataset](${SITE}/data/ap-taxonomy-v1.0.json): machine-readable index of the pillars and specifications, CC BY 4.0.`,
  `- [Nutra-Forensics-PostTrain dataset (Hugging Face)](https://huggingface.co/datasets/Acta-Probata/nutra-forensics-posttrain): 5 000 SFT CoT/tool-use trajectories + 2 500 anti-sycophancy DPO pairs, CC BY 4.0, verified by acta-probata-mcp v${MCP_VERSION}, TDM opt-in.`,
  `- [Nutra-Forensics-Vision dataset (Hugging Face)](https://huggingface.co/datasets/Acta-Probata/nutra-forensics-vision): 400 synthetic supplement label and certificate-of-analysis images (320 train / 80 test, four layouts, E0-E3 balanced) with ground-truth texts and deterministic v${MCP_VERSION} oracles, CC BY 4.0, TDM opt-in.`,
  `- [Kaggle mirrors (actaprobata)](https://www.kaggle.com/datasets/actaprobata/acta-probata-core-standards): core standards, bench, post-train and vision datasets, CC BY 4.0.`,
  `- [Kaggle notebook: Supplement Forensics Quickstart](https://www.kaggle.com/code/actaprobata/supplement-forensics-quickstart): executable demo (salt stoichiometry, mg/kg x g/day metals exposure, OpenCOA CAS check-digit validation), attached to the Vision and Core Standards datasets.`,
  `- [Forensic Verification Tools](${SITE}/tools/): active tools, roadmap and machine-readable endpoints.`,
  '',
  '## Pillars',
  '',
  ...pillarLines,
  '',
  '## Tools',
  '',
  `Five standalone forensic tools (/coa-check, /scan, /audit, /evidence-check, /stability-calc) plus one embedded OpenCOA v1.0 schema validator (/standards/opencoa): six interactive client-side utilities in total. User files, label photos, and stacks are processed locally in browser memory and are never uploaded to Acta Probata or any third party. Five of the six utilities operate under strict connect-src 'self' (fetching only same-origin static assets such as self-hosted /ocr/ files on demand); /evidence-check runs with zero external requests in Offline mode and queries public Europe PMC and CrossRef APIs directly from the browser only when the user initiates Live Lookup.`,
  '',
  `- [Label & Stoichiometry Scanner](${SITE}/scan/): client-side label audit with five deterministic engines (proprietary blend bounds AP-M01, mineral stoichiometry AP-M03/AP-M08, hard-capsule fill volume AP-M02, extraction ratios AP-M07, EU novel food screening AP-M33/AP-M36), a manual stoichiometry calculator and self-hosted OCR served from the same origin.`,
  `- [COA PDF Inspector](${SITE}/coa-check/): client-side inspection of a PDF certificate of analysis (SHA-256 fingerprint, metadata editing trace, ISO/IEC 17025 signals, assay vs by-input, LOQ sensitivity and left-censored encoding, batch traceability). Files are parsed in the browser and never uploaded. Supports \`?embed=1\` for embedding.`,
  `- [Multi-Bottle Stack Auditor](${SITE}/audit/): cumulative micronutrient totals across up to 12 products against EU NRV, EFSA UL v11 (August 2025), France, Germany BfR 006/2024, Luxembourg (binding) and Switzerland VNem (binding), with duplicate detector, interaction screen and 90-day cost.`,
  `- [Bibliography & Citation Integrity Auditor](${SITE}/evidence-check/): classifies citations into seven evidence tiers (meta-analysis, human RCT, human non-RCT, animal, in vitro, preprint, unclassified), extracts sample size, trial registry, preprint, retraction and funding signals, and states the portfolio proportions. Offline paste mode runs with zero external requests; Live Lookup queries public Europe PMC and CrossRef APIs directly from the browser only when the user initiates it. Supports \`?embed=1\`.`,
  `- [Stability Screening Calculator](${SITE}/stability-calc/): client-side physical screening of water vapour ingress from the WVTR of the container scaled to ICH Zone II, IVb or the accelerated condition, desiccant saturation against the dated period, and the Arrhenius acceleration factor with the equivalent duration at the reference temperature. Screening only; never replaces real-time ICH Q1A(R2) testing. Supports \`?embed=1\`.`,
  `- [OpenCOA v${OPENCOA_STANDARD.version} JSON Validator](${SITE}/standards/opencoa/#validator): validates an OpenCOA JSON certificate against ${rulesCount} deterministic rules.`,
  `Platform v${PLATFORM_VERSION} · taxonomy v${TAXONOMY_VERSION} · OpenCOA schema v${OPENCOA_SCHEMA_VERSION} (validator errata ${OPENCOA_VALIDATOR_ERRATA}). Zenodo archives with DOIs: ${ZENODO_DOIS.map((entry) => `${entry.component} v${entry.version} https://doi.org/${entry.doi} (concept https://doi.org/${entry.concept_doi})`).join('; ')}.`,
  `Preprint submitted to MetaArXiv (h8tbq_v1): ${PREPRINT_METAARXIV.url} (pending moderation, no OSF DOI assigned yet). Benchmark Zenodo archive v${BENCH_ZENODO_V1_2_0.version}: https://doi.org/${BENCH_ZENODO_V1_2_0.doi} (concept DOI ${BENCH_ZENODO_V1_2_0.concept_doi}).`,
  `Client-side forensic tools mirror (Hugging Face Space): https://huggingface.co/spaces/Acta-Probata/forensic-tools. MCP server listing on Glama: https://glama.ai/mcp/servers/oqdsw7ye6d.`,
  '',
  '## Epistemic hierarchy (four levels)',
  '',
  '- Level 1 · Statutory & Regulatory Authorities (EFSA, ANSES, European Commission, FDA): legal authorization and safety ceilings.',
  '- Level 2 · Peer-Reviewed Clinical Literature (PubMed, randomized controlled trials, systematic reviews): clinical efficacy evidence.',
  '- Level 3 · Acta Probata (OpenCOA, AP-M01 to AP-M42, deterministic tools): documentary verification, arithmetic consistency, and analytical transparency. This is where Acta Probata stands; it issues no legal authorization and no clinical efficacy verdict.',
  '- Level 4 · Manufacturer & Laboratory Documents (labels, certificates of analysis, technical sheets): product-specific claims subject to verification.',
  '',
  `- [Benchmark & Empirical Results](${SITE}/benchmark/): Nutra-Forensics-Bench v1.0 (600 canonical RLVR tasks, 200 paired Persuasion Flip Rate prompts including 50 compliant controls, binary exact verifier), the three-arm evaluation of a real model (neutral, persuasive, persuasive with the acta-probata-mcp tools) with Wilson 95% intervals and exact McNemar p, the frozen v1.1.1 held-out replication (n = 60, 15 controls), the v1.2.0 post-autopsy regression check (n = 60, arm C), the balanced held-out evaluation v2.0 (n = 90: 45 non-conforming and 45 compliant controls, three arms, five models, sensitivity, specificity, false rejection rate, balanced accuracy, INSUFFICIENT_DATA rate and exact McNemar matrices), the open Failure-Mode Ledger (AP-ERR-*), and the census of the public NIH ODS DSLD database split on the official offMarket flag (on-market and full archive).`,
  `- [Regulatory Signals](${SITE}/signals/): weekly watch of official government recall notices on dietary supplements from the U.S. FDA openFDA Food Enforcement database and the French DGCCRF RappelConso open dataset, normalised as immutable AP-SIG records kept in three separate layers: official_record (verbatim facts, official reference and direct URL), automated_classification (category and candidate AP-M codes from a keyword rule (automated heuristic v2: a microbiological recall never maps to AP-M05 and carries no AP code unless the motif also states a documentary or analytical anomaly, in which case it maps to AP-M11), explicitly not an official authority classification, editable via correction) and editorial_review (reviewed / reviewed_at / note). Brand and firm names are withheld. Rolling window of 50 signals, last_successful_sync_utc recorded; Atom feed at ${SITE}/signals/feed.xml.`,
  `- [Public Correction Log](${SITE}/corrections-log/): immutable chronological log of every published change, with version, date, classes of change and primary sources.`,
  '',
  '## Machine-readable API',
  '',
  `- [API root manifest](${SITE}/api/v1/index.json)`,
  `- [OpenAPI 3.1.0 description](${SITE}/api/v1/openapi.json)`,
  `- [AP-M taxonomy JSON](${SITE}/api/v1/taxonomy.json)`,
  `- [Benchmark mirror JSON](${SITE}/api/v1/benchmark.json)`,
  `- [Failure-Mode Ledger JSON (AP-ERR-*)](${SITE}/api/v1/error-ledger.json): open ledger of every observed benchmark failure from MCP v1.1.1 to v1.2.0, root cause class, structural fix, re-test result and per-family counts.`,
  `- [OpenCOA v${OPENCOA_STANDARD.version} metadata JSON](${SITE}/api/v1/standards/opencoa.json)`,
  `- [Regulatory signals JSON](${SITE}/api/v1/signals.json)`,
  `- [Regulatory signals Atom feed](${SITE}/signals/feed.xml)`,
  `- [OpenCOA discovery manifest schema (v1.1-draft)](${SITE}/schemas/opencoa-discovery-v1.1.schema.json)`,
  `- [RFC 9727 api-catalog linkset](${SITE}/api/v1/api-catalog.json) (also at ${SITE}/.well-known/api-catalog.json)`,
  `- [Croissant 1.0 dataset description](${SITE}/data/croissant.json)`,
  `- [llms-full.txt](${SITE}/llms-full.txt): single-document Markdown digest (Charter, OpenCOA v${OPENCOA_STANDARD.version}, ${PILLARS.length} pillars, ${publishedCount} published specifications).`,
  '',
  '## Specifications',
  '',
  ...specLines,
  '',
  '## Contact',
  '',
  '- Corrections and issues: editorial@actaprobata.org',
  '- Source repository: https://github.com/acta-probata/actaprobata-site',
  `- OpenCOA standard repository: ${OPENCOA_STANDARD.repository_url}`,
  `- OpenCOA DOI: ${OPENCOA_STANDARD.doi} (concept DOI ${OPENCOA_STANDARD.concept_doi})`,
  `- License: ${OPENCOA_STANDARD.license}`,
  '',
];

writeFileSync(join(ROOT, 'public', 'llms.txt'), lines.join('\n'), 'utf8');
console.log(
  `llms.txt: ${PILLARS.length} pillars, ${totalIds} identifiers, ${publishedCount} published, ${scheduledCount} scheduled, ${rulesCount} validation rules.`,
);
