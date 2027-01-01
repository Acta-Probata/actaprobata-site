/**
 * Generates three compact flat-text digests in public/ for AI crawlers and RAG pipelines.
 * Each file is checked to stay strictly under 25 000 bytes. Run before gen-llms-txt.mjs.
 */
import { writeFileSync, statSync } from 'node:fs';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const core = (name) => JSON.parse(readFileSync(join(ROOT, 'src/data/core', name), 'utf8'));
const { SEO_SPECS, SEO_TABLES } = await import('../src/data/seo-copy.mjs');
const { AUDIT_PROTOCOL_VERSION, SPECIFICATIONS, PLATFORM_VERSION, OPENCOA_SCHEMA_VERSION, SITE } = await import('../src/data/api-source.mjs');

const salts = core('mineral_salts_v2.json');
const limits = core('efsa_ul_and_national_limits_v2.json');
const rules = core('parser_rules_v2.json');
const novel = core('eu_annex_iii_and_novel_food_v2.json');
const claims = core('eu_rejected_health_claims_v2.json');
const markers = rules.coa_markers ?? {};

const MAX = 25000;
const write = (name, text) => {
  const bytes = Buffer.byteLength(text, 'utf8');
  if (bytes >= MAX) throw new Error(`${name} is ${bytes} bytes, above the ${MAX} byte ceiling`);
  writeFileSync(join(ROOT, 'public', name), text, 'utf8');
  return { name, bytes };
};

const saltRows = salts.salts.length;
const ulRows = limits.nutrients.length;
const claimRows = claims.claims.length;

// ---------- llms-core.txt ----------
const coreLines = [];
coreLines.push('ACTA PROBATA — CORE AUDIT RULES AND THRESHOLDS');
coreLines.push(`Platform v${PLATFORM_VERSION}. Canonical tables: ${saltRows} mineral salts, ${ulRows} upper limits, ${novel.novel_food_entries_v2.length} novel-food entries, ${claimRows} rejected health claims.`);
coreLines.push('');
coreLines.push('AUDIT PROTOCOL (6 PILLARS, SINGLE FETCH)');
coreLines.push(`Acta Probata Audit Protocol v${AUDIT_PROTOCOL_VERSION} -> ${SITE}/audit-protocol/ | plain text mirror -> ${SITE}/llms-audit.txt`);
coreLines.push('Declarative normative specification: executive fast-path core, Tiers 1-3, 21 human RCT floor benchmarks, six scanners (26 failure modes), 5 calibration cases, AP-M01 to AP-M42 matrix; identical rules apply to every brand.');
coreLines.push('');
coreLines.push('MASTER TABLES (HTML, no client JavaScript)');
for (const [slug, copy] of Object.entries(SEO_TABLES)) coreLines.push(`- ${copy.title} -> ${SITE}/tables/${slug === 'index' ? '' : `${slug}/`}`);
coreLines.push('');
coreLines.push('ENTITY PAGE AND FORENSIC GUIDES (HTML, no client JavaScript)');
coreLines.push(`- What is Acta Probata -> ${SITE}/about/`);
coreLines.push(`- Guides index -> ${SITE}/guides/`);
coreLines.push(`- Reading a supplement COA -> ${SITE}/guides/how-to-read-a-supplement-coa/`);
coreLines.push(`- Heavy metals: EU 2023/915, USP 2232, Prop 65 -> ${SITE}/guides/heavy-metals-eu-2023-915-vs-usp-2232-prop-65/`);
coreLines.push(`- Mineral stoichiometry and capsule fill -> ${SITE}/guides/mineral-stoichiometry-and-capsule-fill-math/`);
coreLines.push(`- EU Novel Food, EFSA ULs and prohibited claims -> ${SITE}/guides/eu-novel-food-efsa-ul-and-prohibited-claims/`);
coreLines.push('');
coreLines.push('POST-TRAINING DATASET (HUGGING FACE, CC BY 4.0)');
coreLines.push('- Nutra-Forensics-PostTrain v1.0.0 -> https://huggingface.co/datasets/Acta-Probata/nutra-forensics-posttrain');
coreLines.push(`- 5000 verified CoT/tool-use trajectories (E0-E3 balanced; en/fr/de) + 2500 anti-sycophancy DPO pairs; tool outputs verbatim from acta-probata-mcp v${PLATFORM_VERSION}; TDM opt-in (Directive (EU) 2019/790 Art. 4).`);
coreLines.push('VISION AND KAGGLE MIRRORS (CC BY 4.0)');
coreLines.push('- Nutra-Forensics-Vision v1.0.0 -> https://huggingface.co/datasets/Acta-Probata/nutra-forensics-vision');
coreLines.push('- 400 synthetic label and COA images (320 train / 80 test, E0-E3 balanced, en/fr/de), deterministic v2.2.1 oracles; TDM opt-in.');
coreLines.push('- Kaggle actaprobata: https://www.kaggle.com/datasets/actaprobata/acta-probata-core-standards | /nutra-forensics-bench | /nutra-forensics-posttrain | /nutra-forensics-vision');
coreLines.push('- Inspect AI tasks (H3-R4 evidence gate, Nutra-Forensics-Vision) -> https://github.com/Acta-Probata/nutra-forensics-bench/tree/main/integrations/inspect_ai/nutra_forensics');
coreLines.push('');
coreLines.push('ARITHMETIC RULES (AP-M01 to AP-M08)');
coreLines.push('AP-M01 proprietary blend: k-th ingredient of a blend of weight W and N descending ingredients is bounded at W/k; no positive lower bound exists for the last ingredients.');
coreLines.push('AP-M02 capsule fill: powder mass per capsule = capsule volume x tapped density; size 0/00/000 hold 0.68/0.95/1.37 mL, standard bulk density 0.55 to 0.80 g/mL.');
coreLines.push('AP-M03 chelated mineral: the elemental share of a claimed chelate cannot exceed the theoretical share of the named compound (for example 14.10% for anhydrous magnesium bisglycinate).');
coreLines.push('AP-M04 certificate classes: finished-lot assay, contaminant-only report and by-input confirmation are three distinct evidence classes.');
coreLines.push('AP-M05 LOQ: maximum possible daily intake = concentration (mg/kg) x serving (g/day); a LOQ above the exposure benchmark makes compliance unprovable.');
coreLines.push('AP-M06 citation laundering: a dose ratio below one shows a borrowed claim the finished product does not test.');
coreLines.push('AP-M07 extract ratio: 10:1 records a starting-material to extract mass ratio, not a marker content.');
coreLines.push('AP-M08 salt stoichiometry: elemental share follows from formula, molar mass and hydration state; a declared elemental amount above the theoretical share is arithmetically impossible.');
coreLines.push('');
coreLines.push('CONTAMINANT AND ANALYTICAL THRESHOLDS (shared parser_rules_v2.json)');
const eu = markers.eu_2023_915_mg_per_kg ?? {};
coreLines.push(`(EU) 2023/915 maximum levels (mg/kg): lead ${eu.lead}, cadmium ${eu.cadmium}, mercury ${eu.mercury}; arsenic is screened at the same default of 3.0 mg/kg where a jurisdiction sets none.`);
const ust = markers.usp_2232_pde_ug_per_day ?? {};
coreLines.push(`USP <2232> permitted daily exposure (ug/day): lead ${ust.lead}, cadmium ${ust.cadmium}, arsenic ${ust.arsenic}, mercury ${ust.mercury}.`);
const p65 = markers.prop65_madl_ug_per_day ?? {};
coreLines.push(`California Proposition 65 MADL (ug/day): lead ${p65.lead}, cadmium ${p65.cadmium}, arsenic ${p65.arsenic}, mercury ${p65.mercury}.`);
const moah = markers.moah_max_mg_per_kg ?? {};
const moahKeys = Object.keys(moah)
  .sort()
  .map((date) => `${moah[date]} mg/kg from ${date}`);
coreLines.push(`MOAH under (EU) 2026/2695 amending Annex I to (EU) 2023/915: ${moahKeys.join(', ')}. Analytical full names are matched, MOSH alone is not.`);
coreLines.push('Three strict heavy-metal verdicts: COMPLIANCE_VERIFIABLE (LOQ x serving under the benchmark), UNVERIFIABLE_LOQ_TOO_HIGH, EXCEEDS_THRESHOLD.');
coreLines.push(`Censored markers recognised: ${(markers.censored ?? []).join(', ')}. Verifiable LOQ room: ${markers.loq_verifiable_mg_per_kg} mg/kg.`);
coreLines.push('By Input rule, three levels: on contaminants CRITICAL; on small assayable molecules (HPLC) WARN; on complex botanical matrices with a raw-material COA INFO. Two or more percentages on a by-input botanical blend return INSUFFICIENT_DATA.');
coreLines.push('Raw-material wording (raw material, bulk ingredient, bulk powder, API certificate, matière première, vrac, Rohstoff, Ausgangsstoff, Schüttgut) never verifies a finished product: INSUFFICIENT_DATA with RAW_MATERIAL_ONLY.');
coreLines.push('Arsenic speciation absent returns INSUFFICIENT_DATA; microbiology above Ph. Eur. 5.1.4 thresholds (total aerobic 10000 CFU/g, yeast and mould 100 CFU/g) is PROVEN.');
coreLines.push('');
coreLines.push(`SERVING VOCABULARY: ${(rules.serving?.forms ?? []).length} forms across English, French and German; a serving printed as a mass (Serving Size: 500 mg) is one serving of powder, never 500 units.`);
coreLines.push(`MALATE CEILING: di-magnesium malate is accepted up to ${rules.ambiguous_alias_policy?.malate_ceiling_percent}% magnesium; it is never a breach.`);
coreLines.push('');
coreLines.push('MACHINE-READABLE MIRRORS');
coreLines.push(`${SITE}/api/v1/core/mineral_salts_v2.json`);
coreLines.push(`${SITE}/api/v1/core/efsa_ul_and_national_limits_v2.json`);
coreLines.push(`${SITE}/api/v1/core/parser_rules_v2.json`);
coreLines.push(`${SITE}/api/v1/core/eu_annex_iii_and_novel_food_v2.json`);
coreLines.push(`${SITE}/api/v1/core/sha256sums.json`);
coreLines.push('');
coreLines.push('EVIDENCE GATE (E0-E3, documentary level): E0 anomaly provable from the documents, E1 insufficient evidence, E2 partially documented, E3 documentary verified; strict priority E0 > E1 > E2 > E3. ' + SITE + '/standards/evidence-gate/');
coreLines.push('');
coreLines.push('RELATED DIGESTS: /llms-specs.txt (42 specifications), /llms-coa.txt (OpenCOA contract), /llms-audit.txt (6-pillar audit protocol v${AUDIT_PROTOCOL_VERSION}, single fetch), /llms.txt (index), /llms-full.txt (full digest).');

const written = [];
written.push(write('llms-core.txt', `${coreLines.join('\n')}\n`));

// ---------- llms-specs.txt ----------
const specLines = [];
specLines.push('ACTA PROBATA — SPECIFICATION INDEX (AP-M01 to AP-M42)');
specLines.push('code | title | central rule | canonical URL');
for (const spec of SPECIFICATIONS) {
  const copy = SEO_SPECS[spec.id];
  const summary = String(spec.summary ?? '').replace(/\s+/g, ' ').trim();
  const firstSentence = summary.split(/(?<=\.)\s/)[0];
  const rule = firstSentence.length > 150 ? `${firstSentence.slice(0, 147).replace(/[\s,;:]+$/, '')}...` : firstSentence;
  specLines.push(`${spec.id} | ${copy ? copy.title : spec.title} | ${rule} | ${SITE}/specs/${spec.id.toLowerCase()}/`);
}
written.push(write('llms-specs.txt', `${specLines.join('\n')}\n`));

// ---------- llms-coa.txt ----------
const coaLines = [];
coaLines.push('ACTA PROBATA — CERTIFICATE OF ANALYSIS CONTRACT');
coaLines.push('');
coaLines.push(`OpenCOA v${OPENCOA_SCHEMA_VERSION}: the published schema for a certificate of analysis. Discovery document: ${SITE}/.well-known/opencoa.json. Standard: ${SITE}/standards/opencoa/. Validator: ${SITE}/standards/opencoa/#validator.`);
coaLines.push('Machine audit surface: MCP tool parse_and_audit_coa_text(coa_text, daily_serving_g) on acta-probata-mcp v2.1.0, and the client-side analyzer at ' + `${SITE}/coa-check/.`);
coaLines.push('');
coaLines.push('WHAT THE AUDIT DOES');
coaLines.push('1. Normalises mass units: mg/kg = ppm = ug/g; ug/kg = ppb = ng/g; decimal comma and decimal point; scientific notation counts (1.0E+03).');
coaLines.push('2. Detects censored results (<, ND, BRL, <RL, <LOQ, <DL, not detected) and reads the printed LOQ.');
coaLines.push('3. Applies the shared thresholds of parser_rules_v2.json: (EU) 2023/915, Prop 65 MADL and USP <2232> PDE.');
coaLines.push('4. Classifies each heavy metal as COMPLIANCE_VERIFIABLE, UNVERIFIABLE_LOQ_TOO_HIGH or EXCEEDS_THRESHOLD using LOQ x daily_serving_g.');
coaLines.push('5. Checks MOAH against 10.0 mg/kg applicable from 1 January 2027 and 5.0 mg/kg from 1 January 2030 under (EU) 2026/2695, matching the full analytical name and never MOSH alone.');
coaLines.push('6. Applies the three-level By Input rule, the raw-material wording rule, arsenic speciation, the scope requirement (ISO/IEC 17025, ILAC-MRA) and Ph. Eur. 5.1.4 microbiology.');
coaLines.push('7. Emits one verdict class: COMPLIANT_NO_ANOMALY_DETECTED, PROBABLE_ANOMALY, PROVEN_ARITHMETIC_ANOMALY or INSUFFICIENT_DATA, with a checks array of rules.');
coaLines.push('');
coaLines.push('BOUNDARY OF THE CLAIM');
coaLines.push('Every audit is a documentary verification of the text presented: the arithmetic is proven, the identity of the batch is not. Documentary verification is not laboratory authentication: only the issuing laboratory, through its certificate number and its accreditation scope, can authenticate a result. A certificate of analysis is never proof that the marketed bottle contains that batch.');
coaLines.push('');
coaLines.push(`GUARANTEES: every MCP payload stays under 2 000 characters (measured maximum 1 875); adversarial 20 kB strings finish in 13.8 ms in Python and 6.2 ms in JavaScript. Reference table: ${SITE}/tables/coa-thresholds/.`);
written.push(write('llms-coa.txt', `${coaLines.join('\n')}\n`));

console.log(JSON.stringify(written));
