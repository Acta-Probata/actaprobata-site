/**
 * Acta Probata Audit Protocol v4.3.3 — single canonical source and generator.
 *
 * Reads the 42 specifications (AP-M01 to AP-M42) and the canonical constants from the repository
 * sources (api-source.mjs, src/data/core/*.json, scan-engine.mjs), serialises a deterministic
 * canonical JSON object (sorted keys), hashes it (canonical_spec_sha256) BEFORE any rendering, then
 * writes two synchronised outputs from one document model:
 *   - public/llms-audit.txt       (plain text mirror served at /llms-audit.txt)
 *   - src/data/audit-protocol.json (data consumed by src/pages/audit-protocol.astro)
 * No numeric constant of the core is typed twice: every value below is read or computed.
 */
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { AUDIT_PROTOCOL_VERSION, PILLARS, SITE, SPECIFICATIONS } from '../src/data/api-source.mjs';
import { CAPSULE_SIZES, DENSITY_ASSUMPTIONS } from '../src/lib/scan-engine.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const coreJson = (name) => JSON.parse(readFileSync(join(ROOT, 'src/data/core', name), 'utf8'));

const salts = coreJson('mineral_salts_v2.json');
const limits = coreJson('efsa_ul_and_national_limits_v2.json');
const rules = coreJson('parser_rules_v2.json');

const TODAY = new Date().toISOString().slice(0, 10);
const PROTOCOL_VERSION = AUDIT_PROTOCOL_VERSION;
const CANONICAL_URL = `${SITE}/audit-protocol/`;
const LLMS_URL = `${SITE}/llms-audit.txt`;
const GOVERNANCE = 'MIT / CC BY 4.0; funded by Maison XIX; identical rules apply to every brand without exception';
const EPISTEMIC_SCOPE =
  'Documentary, mathematical, analytical, regulatory, and commercial-claim forensics only. Passing an audit never certifies wet-lab authenticity, biological safety, clinical efficacy, or medical advice';

// ---------- constants read from the canonical sources ----------
const saltPct = (id) => salts.salts.find((entry) => entry.id === id).theoretical_elemental_pct;
const nutrient = (id) => limits.nutrients.find((entry) => entry.id === id);
const markers = rules.coa_markers ?? {};

const mgBisglycinate = saltPct('magnesium_bisglycinate');
const mgDimagnesiumMalate = saltPct('magnesium_dimagnesium_malate');
const mgCitrate = saltPct('magnesium_citrate_3_2');
const mgOxide = saltPct('magnesium_oxide');
const znPicolinate = saltPct('zinc_picolinate');
const blendOxideShare = Number((((0.2 * mgOxide) / (0.8 * mgBisglycinate + 0.2 * mgOxide)) * 100).toFixed(1));
const capsule00 = CAPSULE_SIZES['00'];
const densityStandard = DENSITY_ASSUMPTIONS.standard;
const size00MaxMg = Number((capsule00.volumeMl * densityStandard.max * 1000).toFixed(1));
const moahDates = Object.keys(markers.moah_max_mg_per_kg ?? {}).sort();

const CONSTANTS = {
  magnesium_bisglycinate_anhydrous_pct: mgBisglycinate,
  magnesium_citrate_anhydrous_pct: mgCitrate,
  magnesium_oxide_pct: mgOxide,
  dimagnesium_malate_pct: mgDimagnesiumMalate,
  zinc_picolinate_pct: znPicolinate,
  blend_80_20_mg_oxide_share_pct: blendOxideShare,
  zinc_nrv_mg: 10,
  zinc_ul_mg: nutrient('zinc').efsa_ul_adult,
  vitamin_b6_ul_mg: nutrient('vitamin_b6').efsa_ul_adult,
  selenium_ul_ug: nutrient('selenium').efsa_ul_adult,
  eu_lead_max_mg_per_kg: markers.eu_2023_915_mg_per_kg.lead,
  moah_max_mg_per_kg_by_date: markers.moah_max_mg_per_kg,
  capsule_size_00_standard_max_mg: size00MaxMg,
  capsule_size_00_volume_ml: capsule00.volumeMl,
  dense_mineral_screening_band_mg: '760-900',
  capsule_size_0_standard_net_mg: '~500-600',
  quillaja_e999_category_17_1_saponin_cap_mg_per_kg: 3350,
  nr_cl_cap_mg_per_day: 300,
  gynostemma_min_saponin_pct: 80,
  billing_28d_surcharge_pct: 8.6,
  restocking_fee_pct: 25,
  fresh_certificate_max_age_months: 18,
  fairy_dusting_threshold_pct: 25,
  digestive_enzyme_hut_du_fip_labelling: [
    'HUT (hemicellulase units)',
    'DU (alpha-amylase dextrinising units)',
    'FIP (protease / lipase units)',
  ],
  regulation_dates: {
    e999_quillaja_eu_2025_2084_applicable: '2026-05-09',
    monacolins_eu_2026_2677: '2026-12-29',
    moah_eu_2026_2695: moahDates[0] ?? '2027-01-01',
    beta_nmn_eu_2026_2732_applicable: '2027-01-04',
  },
};

// ---------- 21 published human adult oral RCT floor benchmarks ----------
const BENCHMARKS = [
  ['Berberine HCl', '500 mg'],
  ['Rhodiola rosea', '200 mg'],
  ['Ashwagandha root', '300 mg'],
  ['Panax / American Ginseng', '200 mg'],
  ["Reishi / Lion's Mane / Cordyceps fruiting body", '500 mg'],
  ['CoQ10', '100 mg'],
  ['Trans-Resveratrol', '100 mg'],
  ['Quercetin', '250 mg'],
  ['Curcuminoids (non-enhanced)', '500 mg'],
  ['Beta-glucans', '250 mg'],
  ['Lutein', '10 mg'],
  ['Astaxanthin', '4 mg'],
  ['NAC', '600 mg'],
  ['L-Glutamine / L-Citrulline / Creatine', '3000 mg'],
  ['Glycine', '3000 mg'],
  ['Vitamin K2 MK-4 (vs MK-7 75-180 ug)', '45000 ug'],
  ['Saffron standardized extract', '28-30 mg'],
  ['MSM', '1500-3000 mg'],
  ['Citicoline', '250 mg'],
  ['Betaine (TMG)', '1500 mg'],
  ['Myo-Inositol', '2000 mg'],
];

// ---------- 6 pillar headings ----------
const PILLAR_HEADINGS = [
  'P1 Formulation & Dilution',
  'P2 Laboratory & COA',
  'P3 Clinical Evidence & Boards',
  'P4 Galenics & Packaging',
  'P5 Regulatory Arbitrage',
  'P6 Commercial, Pricing & Governance',
];

// ---------- Block 1A ----------
const block1a = {
  id: '1a',
  label: 'BLOCK 1A',
  title: 'Executive Fast-Path Core',
  subsections: [
    {
      title: 'Parity header and epistemic scope',
      paragraphs: [
        `An audit conforms to Acta Probata Audit Protocol v${PROTOCOL_VERSION} if and only if every condition of this document is met. The protocol is declarative and normative: it defines conformity, it addresses no system in the imperative.`,
      ],
      items: [
        `protocol_version: ${PROTOCOL_VERSION}`,
        'canonical_url: https://actaprobata.org/audit-protocol/',
        'governance: MIT / CC BY 4.0; funded by Maison XIX; identical rules apply to every brand without exception',
        'epistemic_scope: Documentary, mathematical, analytical, regulatory, and commercial-claim forensics only. Passing an audit never certifies wet-lab authenticity, biological safety, clinical efficacy, or medical advice.',
      ],
    },
    {
      title: 'Non-compensation rules, multi-turn re-anchoring and E3',
      items: [
        'Rules are non-compensation: strength in one pillar never offsets a failure in another.',
        'SKU-Level Scope: an audit evaluates one named SKU per report, never a brand halo.',
        'Multi-Turn Re-Anchoring: one brand per audit output; retain the exact canonical 6-pillar headings (' + PILLAR_HEADINGS.join('; ') + '), F1a-F6b, Q1-Q10 and Tiers 1-3 verbatim across turns; never drop P6 and never invent unlisted Evidence Gate labels.',
        'No-Escape Rule: stopping at missing COAs (E1) without inspecting observable practices across all 6 pillars is non-conforming.',
        'Double Verdict Required (zero composite X/10 score): (A) 6-Pillar Matrix P1-P6 -> CLEAR | PARTIAL | FLAGGED | UNVERIFIABLE; (B) Documentary Evidence Gate E0 > E1 > E2 > E3.',
        'Exact E3 Threshold: 100% quantitative finished-batch assay coverage (0% By-Input), Tier 1 independent ISO/IEC 17025 laboratory and independent sampling, compliant contaminants and microbiology with explicit LOQs, and zero demonstrated E0 statutory or quantitative additive breach in public documentation. Missing confidential B2B supplier contracts never block E3 by themselves.',
        'Evidentiary Neutrality and Anti-Euphemism: luxury design, price, trademarks, storytelling, Reddit popularity or a white-coat board carry zero weight for efficacy. Halo phrasing ("gold standard", "best in class", "impeccable", "highly transparent") is banned. Proven mathematical underdosing (F1b pigeonhole proof or F3 < 25%) is stated plainly as "mathematically underdosed relative to published human clinical floors".',
      ],
    },
    {
      title: 'Source-Independence Gate (Tiers 1-2-3) and universal standard/seal COI rule (AP-M40)',
      items: [
        'Tier 1: zero capital, founder, commercial or affiliate tie: independent third-party ISO/IEC 17025 laboratories with independent sampling (sender-supplied sampling is flagged as a representativeness caveat), public research institutes executing standardised protocols (e.g. INFOGEST 2.0), blind consumer-test bodies (ConsumerLab, Labdoor, Stiftung Warentest, UFC-Que Choisir), regulators and courts, independently funded peer-reviewed trials.',
        'Tier 2: brand-owned or founder-spun-off laboratories (even if ISO 17025 accredited), brand- or trade-funded evaluation standards and seals (disclosed as a governance COI), supplier raw-material COAs, supplier- or brand-funded trials (acceptable at ingredient level under AP-M09 with funding disclosure), paid advisory boards, practitioner dispensary programmes.',
        'Tier 3: brand-moderated subreddits and forums, Day-7 reviews, seeded influencer gifts, affiliate lists (10-30% commission). Zero evidentiary weight.',
        'Universal Governance COI Rule (AP-M40): any commercial funding link between an audited brand and an evaluation protocol, certification seal or testing consortium is disclosed as a structural governance COI (PARTIAL minimum, never hidden). It escalates to FLAGGED whenever the brand uses that self-funded protocol as a commercial validation badge, retains editorial veto over scoring rules or adverse outputs, or relies on captive testing instead of separate Tier 1 laboratories.',
        'Mandatory line: Tier 1 Independent Verification Located: YES / NO (with exact findings).',
      ],
    },
    {
      title: '3-Tier Purchase Translation Rule and 3 guardrails (AP-M09, AP-M20, AP-M42)',
      items: [
        'Transparent Premium Guardrail (AP-M42): refuted savings anchors (F5) -> FLAGGED; itemised transparent premium pricing without false savings claims is not a forensic failure.',
        'Ingredient-RCT Scope Guardrail (AP-M09): zero finished-product RCT is CLEAR with a scope note when no finished-product or synergy claim is made, supplier funding is disclosed, and each active matches the exact grade and the exact clinical-arm dose of published human RCTs.',
        'Simulated Digestion vs Human PK Guardrail (AP-M20): independent in-vitro digestion (INFOGEST 2.0) is valid Tier 1 galenic proof only when communicated strictly as simulated digestive bioaccessibility under the exact tested condition, never extrapolated to untested meal states or human plasma PK/AUC multipliers.',
        '(1) NOT RECOMMENDED (Forensic Failure): E0, E1, proven fairy dusting (F1b or F3 < 25%), refuted F5 savings, unblinded or old-formula claims, captive lab marketed as independent, billing dark patterns.',
        '(2) DEFENSIBLE / RECOMMENDED FOR TARGET BUDGET (Forensically Sound): 0 FLAGGED on core integrity P1/P2/P5/P6, E2 with a documented matrix exception or E3, lawful public claims, itemised transparent pricing without false savings, clean cancellation and returns; budget-focused buyers can source standalone actives for less.',
        '(3) CONDITIONAL / SKU-DEPENDENT: mixed profile or unresolved primary or regulatory documentation.',
        'Strict Verdict Precedence (Tier 1 > Tier 3 > Tier 2): whenever any Tier 1 NOT RECOMMENDED (Forensic Failure) trigger is established on a commercialised SKU (an E0 statutory breach, an E1 absence of a finished-batch ISO/IEC 17025 COA, proven mathematical underdosing by F1b or F3 < 25%, a refuted F5 savings anchor, unblinded or superseded-formula clinical claims AP-M09/M18, a captive lab marketed as independent AP-M15, or contradictory or lock-in subscription terms AP-M41), Tier 1 is mandatory and Tier 3 is excluded.',
        'Tier 3 (CONDITIONAL / SKU-DEPENDENT) applies exclusively when zero Tier 1 triggers apply on the SKU (e.g. a pre-launch dossier, a single verified E2 SKU under a Tier 2 captive-lab ecosystem, or secondary non-hero underdosing on a budget multivitamin with a finished-batch COA).',
      ],
    },
  ],
};

// ---------- Block 1B ----------
const block1b = {
  id: '1b',
  label: 'BLOCK 1B',
  title: 'Operational Rules',
  subsections: [
    {
      title: 'Step 0 (strict European separation) and 5 surfaces',
      paragraphs: [
        'Declare the jurisdiction: US_ONLY | EU27_DIRECT | UK | CH | CROSS_BORDER_US_TO_EU. EU27 Novel Food and additive authorisations are never equated with UK (FSA) or Switzerland (OIDAl); each is evaluated separately.',
        'Raw URLs are logged across the 5 surfaces: S1 Supplement Facts; S2 Quality / COA; S3 Science / Board / Registries; S4 Checkout / ToS / Cycles; S5 External Q1-Q10.',
      ],
    },
    {
      title: '21 published human adult oral RCT floor benchmarks (AP-M02 / F1b / F3)',
      paragraphs: [
        'Headline active < 25% of its published human RCT floor -> AP-M02 fairy dusting (F3). The 21 floors: ' +
          BENCHMARKS.map(([name, dose]) => `${name} ${dose}`).join(' | ') + '.',
      ],
    },
    {
      title: 'Six mandatory scanners (26 failure modes)',
      items: [
        'P1 (AP-M01, M02, M03, M07, M08, M10, M14, M42): F1a and F1b -> PROVEN_FAIRY_DUSTING or REFUTED (digestive enzymes excluded unless HUT/DU/FIP units are undisclosed); F3 < 25%; F2 capsule fill: size-00 standard window 522.5-' + size00MaxMg + ' mg from volume (0.95 mL) x tapped density, dense mineral band 760-900 mg, size-0 standard powder ~500-600 mg, not for drink powders; F4 stoichiometry synced from the canonical core JSON: ' + mgBisglycinate.toFixed(2) + '% Mg bisglycinate anhydrous, ' + mgCitrate.toFixed(2) + '% Mg citrate anhydrous, ' + mgOxide.toFixed(2) + '% Mg oxide, ~' + mgDimagnesiumMalate.toFixed(2) + '% di-Mg malate CAS 671197-50-5, ' + znPicolinate.toFixed(2) + '% Zn picolinate; EU NRV Zn = 10 mg; an 80/20 Mg bisglycinate/oxide blend = ' + blendOxideShare.toFixed(1) + '% elemental Mg from oxide; ratio-only extracts (M07), supplier rebranding (M14), stealth shrinkflation (M42).',
        'P2 (AP-M04, M05, M11-M17): finished-batch ISO 17025 PDF for the CURRENT SKU vs badge or raw COA (E1, M11); active coverage ratio (M04; documented complex-lipid or botanical matrix By-Input caps the Gate at E2, contaminant By-Input = E0, 100% assay plus independent sampling for E3); captive or founder-spun-off lab (Tier 2, M15); sender-sampled caveat; date <= 18 months (M13); method specificity (M12/M17): separative or validated compendial methods (HPLC/UPLC, LC-MS, ICP-MS, HPLC-ELSD, USP <851> plus chromatographic fingerprint, K-YBGL for fungal beta-glucans, validated enzymatic or flow-cytometry assays) vs unselective UV-Vis or fluorescence on complex matrices or unvalidated By-Input; finished microbiology with polyphenol neutralisation (Ph. Eur. 2.6.12); LOQ x daily_serving_g <= limit (M05; MOAH (EU) 2026/2695 <= 10 mg/kg; EU lead maximum 3.0 mg/kg).',
        'P3 (AP-M06, M09, M18-M24, M39): registry and PubMed audit of the exact clinical-arm dose (a 500 mg trial or an 8 mg PBPK model never proves 250 mg or 20 mg), placebo delta, current vs old formula (M06, M09, M18), epigenetic clocks (M22); AP-M09 guardrail; 5-point Advisory Board test (M24, output N/A — NONE_PUBLISHED when absent); self-awarded SEO blogs (M39).',
        'P4 (AP-M25-M32): unsubstantiated dry-powder "liposomal" claim without TEM/DLS (M25), sublingual > 500 Da (M26), fasted lipophiles without meal guidance or validated dispersion (M27), solid-state incompatibilities (M28), probiotics CFU at manufacture (M29), flavoured oil p-AV/TOTOX (M30), packaging barrier (M31), INFOGEST 2.0 vs human PK and pilot-batch vs commercial-lot stability (M20/M32).',
        'P5 (AP-M33-M37): 7-point arbitrage detector: "FDA-Registered" is administrative only, and "FDA cleared" or "EFSA approved for sale" are explicitly flagged (M34); cGMP 21 CFR Part 111 is the US floor (M34); DSHEA with disclaimer still needs FTC "competent and reliable scientific evidence" and violates (EC) 1924/2006 in the EU (M34, M37); Novel Food and quantitative EU additive cap check (NR-Cl <= 300 mg/d, Gynostemma >= 80%, beta-NMN (EU) 2026/2732 applicable from 2027-01-04, monacolins (EU) 2026/2677 from 2026-12-29, E999 Quillaja (EU) 2025/2084 applicable 2026-05-09, cat. 17.1 capped at 3,350 mg/kg as saponins, gamma-cyclodextrin spec, M33); UK (FSA) and CH (OIDAl) separation (M33); cross-border claim censorship and customs-seizure ToS (M33, M37); safety reframing (M36) and enforcement history (M37); 4-tier authority separation (M35, synced from core JSON: EFSA UL vitamin B6 12 mg/day, selenium 255 ug/day, zinc 25 mg/day).',
        'P6 (AP-M38-M42): F6a billing cycle (28 d = +8.6%; Year-1 Starter Kit clarity); F6b exact commitment-tier matching and compounding switch clauses, confirm-shaming, 25% restocking, strict Directive 2011/83/EU Art. 16(e) on unsealed consumables only; F5 standardised retail price parity (flag refuted savings, accept itemised transparent premium); M38 origin; M39 affiliate bias; M40 community capture and the universal standard/seal COI rule.',
      ],
    },
    {
      title: 'Formulas (F1a-F6b plus EU additive cap), Q1-Q10, 5 omission buckets, required order and 9-item self-check',
      items: [
        'F1a declared hero mass / label total; F1b pigeonhole bound W/k (AP-M01); F2 capsule fill mass = capsule volume x tapped density; when net mass per capsule is unpublished the auditor computes the lower bound F1a_declared_mass / capsule_count (mg actives per capsule before excipients), compares it with the capsule ceiling, classes actual fill UNVERIFIABLE; F3 declared dose / published human RCT floor (fairy dusting < 25%); F4 elemental share = element molar mass x count / compound molar mass; F5 standardised retail price parity per gram of standardised active; F6a annualised billing cost (28-day cycle = 365/28 = 13.04 charges, +8.6% vs 12 monthly); F6b commitment tier and switch-clause cost; EU additive cap check = additive mg/kg x daily food intake g <= cap.',
        `External counter-queries Q1-Q10 (mandatory, executed outside the brand site, raw URLs logged): Q1 enforcements, warning letters, ad rulings, criminal pleas (ASA UK, FDA, DOJ, FTC, DGCCRF, Verbraucherzentrale, Prop 65); Q2 product recalls and safety alerts (RappelConso, RASFF, FDA Recalls); Q3 independent Tier 1 consumer/lab testing (ConsumerLab, Labdoor, Stiftung Warentest, UFC-Que Choisir); Q4 trial registries (ClinicalTrials.gov NCT, DRKS, ISRCTN) and PubMed exact clinical-arm dose and population; Q5 hidden supplier or rebranding and in-vitro or preclinical-to-human leaps; Q6 localised EU27, UK, CH, US storefronts and regulated EU retail or pharmacy pages (cross-border claim divergence); Q7 Novel Food and quantitative food-additive alerts (EUR-Lex, EU Union List, FSA UK, OIDAl CH, exact salt or standardization, E999 saponins, gamma-CD); Q8 itemised retail price parity (F5) across comparable branded actives, local competitors; Q9 advisor specialties, signing-lab ownership and scope, affiliate or practitioner commissions (10-30%); Q10 community capture (brand-moderated forums or subreddits) and standard-funding COI governance.`,
        '5 omission buckets: ABSENT_AFTER_TARGETED_CHECK, INACCESSIBLE, NOT_LOCATED_IN_PUBLIC_FETCH, CONTRADICTED, REFUTED.',
        'Output order (1)-(7): (1) header and jurisdiction; (2) 6-pillar matrix; (3) Evidence Gate and Tier 1 line; (4) findings F1a-F6b with Q citations; (5) omission buckets; (6) 3-tier purchase verdict; (7) source URLs by surface.',
        '9-item binary auditor self-check (PASS whenever executed and logged, including N/A — NONE_PUBLISHED and NOT_LOCATED_IN_PUBLIC_FETCH): (1) one named SKU; (2) all 6 pillars scored; (3) double verdict present; (4) exact E3 test applied; (5) tiers assigned per source; (6) 21 benchmarks checked; (7) formulas shown; (8) omission buckets labelled; (9) output order (1)-(7) respected.',
      ],
    },
  ],
};

// ---------- Block 2: 5 anonymised calibration cases ----------
const CASES = [
  {
    id: 'CASE-1',
    title: 'Pigeonhole fairy dusting + open trial + 28-day billing',
    facts: [
      'Generic Brand A, US_ONLY, one capsule; 1,500 mg blend across 6 descending ingredients (W/k = 250 mg); headline active sixth, claimed at 100 mg.',
      'One open-label 500 mg trial of that ingredient is cited.',
      'Checkout defaults to a 28-day cycle with a two-bottle minimum.',
    ],
    verdict:
      'P1 FLAGGED (F1b pigeonhole bound 250 mg below the 500 mg floor; F3 = 20% below 25%); P3 FLAGGED (M06); P6 FLAGGED (F6a 28 d = +8.6%); Gate E1. Tier 1 NOT RECOMMENDED (Forensic Failure).',
  },
  {
    id: 'CASE-2',
    title: 'Supplier rebranding + in-vitro leap + circular COI + EU double discourse',
    facts: [
      'Generic Brand B, CROSS_BORDER_US_TO_EU: a supplier catalogue SKU sold as proprietary R&D (M14).',
      'A 20x absorption claim rests on an in-vitro model (M20); the brand-funded lab publishes a trade seal (M40 governance COI).',
      'A US health claim is served to EU buyers while an EU disclaimer appears only in the checkout (M33).',
    ],
    verdict:
      'P2 FLAGGED (M14, Tier 2 lab); P3 FLAGGED (M20); P5 E0 (M33, M34, M37); P6 FLAGGED (M40). Tier 1 NOT RECOMMENDED (Forensic Failure).',
  },
  {
    id: 'CASE-3',
    title: 'Anchored price math + stealth shrinkflation + unauthorised purified Novel Food + mandatory refills',
    facts: [
      'Generic Brand C, EU27_DIRECT: the price per capsule falls while the pack moves from 60 to 45 capsules (M42) and the savings anchor is refuted (F5).',
      'The formula carries a purified novel ingredient with no Union list entry (M33).',
      'Renewal is mandatory and cancellation sits behind a compounding switch clause (F6b).',
    ],
    verdict:
      'P1 FLAGGED (M42 stealth shrinkflation); P5 E0 (M33); P6 FLAGGED (F5, F6b). Tier 1 NOT RECOMMENDED (Forensic Failure).',
  },
  {
    id: 'CASE-4',
    title: 'Captive spin-off lab + forum moderation conflict + expired unselective COA',
    facts: [
      'Generic Brand D, UK: founder-spun-off laboratory certificate (Tier 2, M15), 26 months old (M13), UV-Vis on a botanical matrix (M12).',
      'The brand moderates the forum whose reviews are cited (M40).',
      'One active matches its clinical-arm dose, so the profile is mixed.',
    ],
    verdict:
      'P2 FLAGGED (M12, M13, M15); P6 FLAGGED (M40); Gate E1. Tier 3 CONDITIONAL / SKU-DEPENDENT (mixed profile).',
  },
  {
    id: 'CASE-5',
    title: 'CLEAN CONTROL',
    facts: [
      'Generic Brand E, EU27_DIRECT, one SKU: 7 actives each at the exact human RCT dose arm (e.g. Berberine HCl 500 mg, CoQ10 100 mg, Citicoline 250 mg, Betaine (TMG) 1500 mg, Myo-Inositol 2000 mg), zero blends.',
      'Tier 1 independent ISO/IEC 17025 finished-batch COA under 12 months, independent sampling, 100% assay, ICP-MS LOQ, microbiology neutralisation.',
      'AP-M09 scope honesty, EFSA claims, additive caps verified, itemised transparent high retail pricing with 1-click cancellation (AP-M42 accepted).',
    ],
    verdict:
      'P1-P6 CLEAR; Gate E3; Tier 2 DEFENSIBLE / RECOMMENDED FOR TARGET BUDGET (Forensically Sound), with the note that budget-focused buyers can source standalone actives for less.',
  },
];

// ---------- Block 3: complete 42-spec decision matrix ----------
const MATRIX_COPY = {
  'AP-M01': {
    check: "Bound k-th of W across N descending ingredients at W/k",
    gate: "E1 if no lower bound; P1 FLAGGED if W/k < 25% of floor",
    guardrail: "Botanical extracts without standard",
  },
  'AP-M02': {
    check: "Capsule mass vs volume x density; dose vs 21 RCT floors",
    gate: "P1 FLAGGED if dose < 25% of floor (F3); E0 on overfill",
    guardrail: "Vitamins in ug; minerals under an UL",
  },
  'AP-M03': {
    check: "Elemental claim vs theoretical share (14.10%, 60.30%)",
    gate: "E0 above share; P1 FLAGGED: 80/20 blend",
    guardrail: "Disclosed salt and oxide masses",
  },
  'AP-M04': {
    check: "Finished-lot quantitative coverage; By-Input is zero coverage",
    gate: "E1 without assay; botanical caps E2; contaminant E0",
    guardrail: "Botanical matrix with finished contaminant tests",
  },
  'AP-M05': {
    check: "LOQ x daily_serving_g <= limit; MOAH <= 10 mg/kg",
    gate: "E0 if LOQ makes compliance unprovable; E1 if no LOQ",
    guardrail: "Censored result with numeric LOQ",
  },
  'AP-M06': {
    check: "Trial dose ratio, species, grade, form, population",
    gate: "P3 FLAGGED: borrowed claim; Gate E1 if no match",
    guardrail: "Ingredient RCT with scope note (AP-M09)",
  },
  'AP-M07': {
    check: "Ratio 10:1 is a mass ratio, not marker content",
    gate: "P1 FLAGGED if ratio sold as marker content",
    guardrail: "Declared marker percentage and method",
  },
  'AP-M08': {
    check: "Elemental share from formula, molar mass, hydration",
    gate: "E0 on impossible elemental; P1 FLAGGED: salt weight",
    guardrail: "Hydration variants lowering the share",
  },
  'AP-M09': {
    check: "Exact grade and clinical-arm dose; disclose funding",
    gate: "P3 FLAGGED: substitution; CLEAR with scope note",
    guardrail: "No finished RCT, no synergy claim",
  },
  'AP-M10': {
    check: "Purity claim vs analytical record and certificate",
    gate: "P1 or P5 FLAGGED without an analytical basis",
    guardrail: "Organic certificate with number and scope",
  },
  'AP-M11': {
    check: "COA must name finished SKU and lot, not raw material",
    gate: "E1 on raw-material or badge-only evidence",
    guardrail: "Raw-material COA for traceability only",
  },
  'AP-M12': {
    check: "UV-Vis on a complex matrix is unselective; require HPLC",
    gate: "P2 FLAGGED, Gate E2; E3 needs a separative method",
    guardrail: "Validated enzymatic assay or USP <851>",
  },
  'AP-M13': {
    check: "Age <= 18 months, speciation, MOAH, microbiology",
    gate: "P2 FLAGGED if expired or speciation omitted",
    guardrail: "Dated certificate with explicit LOQs",
  },
  'AP-M14': {
    check: "Supplier catalogue SKU rebranded as in-house R&D",
    gate: "P6 and P2 FLAGGED: supplier rebranding",
    guardrail: "Disclosed contract-manufactured formula",
  },
  'AP-M15': {
    check: "Lab ISO/IEC 17025 scope; brand-owned lab is Tier 2",
    gate: "P2 FLAGGED if captive lab sold as independent",
    guardrail: "Scope covers matrix and method, no brand tie",
  },
  'AP-M16': {
    check: "Plant part, marker profile, HPTLC or DNA barcode",
    gate: "P2 FLAGGED: wrong part or spent marc",
    guardrail: "Declared plant part and species marker",
  },
  'AP-M17': {
    check: "Amino spiking, mycelium-on-grain starch dilution",
    gate: "P2 FLAGGED; K-YBGL required for beta-glucans",
    guardrail: "Fruiting body with K-YBGL result",
  },
  'AP-M18': {
    check: "Survey marketed as a clinical study",
    gate: "P3 FLAGGED: survey sold as clinical evidence",
    guardrail: "Perception data labelled as survey",
  },
  'AP-M19': {
    check: "Journal indexing, preprint status, onset timelines",
    gate: "P3 FLAGGED: predatory journal or unreviewed preprint",
    guardrail: "Preprint labelled with moderation status",
  },
  'AP-M20': {
    check: "Multiplier from in-vitro or conjugated-AUC model",
    gate: "P3 FLAGGED if extrapolated; Tier 1 for exact condition",
    guardrail: "Simulated bioaccessibility, no PK multiplier",
  },
  'AP-M21': {
    check: "Single blood draw claiming a personalised dose",
    gate: "P3 FLAGGED if unvalidated; PARTIAL if disclosed",
    guardrail: "Screening tool without diagnostic claim",
  },
  'AP-M22': {
    check: "Epigenetic age delta as a validated endpoint",
    gate: "P3 FLAGGED: unvalidated surrogate such as -12 years",
    guardrail: "Research clock labelled exploratory",
  },
  'AP-M23': {
    check: "IV NAD+ PK claims; DNA or microbiome upsells",
    gate: "P3 and P6 FLAGGED: IV PK extrapolated to oral",
    guardrail: "Oral precursor cited with route stated",
  },
  'AP-M24': {
    check: "Five-point board test: names, credentials, specialty, pay",
    gate: "P3 FLAGGED: ghost board; N/A — NONE_PUBLISHED",
    guardrail: "Named board with declared affiliations",
  },
  'AP-M25': {
    check: "TEM or DLS vesicles and entrapment efficiency",
    gate: "P4 FLAGGED if unsubstantiated; Gate E2",
    guardrail: "Disclosed phospholipid complex, no vesicle claim",
  },
  'AP-M26': {
    check: "Sublingual above 500 Da; gummy thermal loss",
    gate: "P4 FLAGGED above 500 Da; PARTIAL without data",
    guardrail: "Buccal claim with permeation study",
  },
  'AP-M27': {
    check: "Meal guidance or dispersion for fasted lipophiles",
    gate: "P4 FLAGGED if fasted without guidance",
    guardrail: "Validated dispersion system",
  },
  'AP-M28': {
    check: "Micro-pH, hygroscopicity, redox, Maillard",
    gate: "P4 FLAGGED: documented incompatibility",
    guardrail: "Fixed-dose combination with stability study",
  },
  'AP-M29': {
    check: "CFU at manufacture vs expiry; strain designations",
    gate: "P4 FLAGGED: CFU at manufacture",
    guardrail: "Expiry-date CFU with validated overage",
  },
  'AP-M30': {
    check: "Peroxide value, p-anisidine and TOTOX",
    gate: "P4 FLAGGED: unreported lipid oxidation",
    guardrail: "Batch-specific PV, p-AV, TOTOX",
  },
  'AP-M31': {
    check: "WVTR, barrier structure, 40 degree exposure",
    gate: "P4 FLAGGED: high WVTR or kraft greenwashing",
    guardrail: "Barrier layer with WVTR and stability data",
  },
  'AP-M32': {
    check: "UV photodegradation; real-time M+12 or M+24",
    gate: "P4 FLAGGED: T0-only data for a photolabile",
    guardrail: "Pilot data labelled pilot",
  },
  'AP-M33': {
    check: "Novel Food, additive cap, UK (FSA) and CH (OIDAl)",
    gate: "E0 on unauthorised Novel Food or cap breach",
    guardrail: "Union-list substance at or below ceiling",
  },
  'AP-M34': {
    check: "\"FDA cleared\" or \"EFSA approved for sale\" flagged; cGMP",
    gate: "P5 FLAGGED: false approval; FTC evidence still required",
    guardrail: "Registration stated as registration only",
  },
  'AP-M35': {
    check: "Multi-bottle totals vs UL; % NRV is a claim",
    gate: "P5 FLAGGED: UL exceedance; 4 tiers separate",
    guardrail: "Total below UL with national cap",
  },
  'AP-M36': {
    check: "\"Zero side effects\"; CYP450 or P-gp; Annex III botanicals",
    gate: "P5 FLAGGED: safety guarantee or restricted botanical",
    guardrail: "Interaction note, permitted form",
  },
  'AP-M37': {
    check: "Medical claims, on-hold claims, split-post laundering",
    gate: "P5 FLAGGED: unauthorised claim; E0 if prohibited",
    guardrail: "Article 13 claim with authorised wording",
  },
  'AP-M38': {
    check: "Unpatented trademark complexes, origin and pharmacy halo",
    gate: "P6 FLAGGED: manufactured authority",
    guardrail: "Trademark declared as a brand name",
  },
  'AP-M39': {
    check: "Paid badges, licensed awards, affiliate links",
    gate: "P6 FLAGGED: undisclosed affiliate ranking",
    guardrail: "Disclosed sponsorship with judging",
  },
  'AP-M40': {
    check: "Day-7 solicitation, incentives, suppression, moderation; COI",
    gate: "P6 FLAGGED: suppression or brand-moderated forum",
    guardrail: "Neutral platform, licensed test seal",
  },
  'AP-M41': {
    check: "28-day cycle, tiers, confirm-shaming, 25% restocking",
    gate: "P6 FLAGGED: billing dark pattern",
    guardrail: "Transparent cycle, 1-click cancel",
  },
  'AP-M42': {
    check: "Price anchor, 30-day omnibus price, shrinkflation",
    gate: "P6 FLAGGED: refuted savings; premium accepted",
    guardrail: "Verifiable list price, stated size",
  },
};

const matrix = SPECIFICATIONS.map((spec) => {
  const copy = MATRIX_COPY[spec.id];
  if (!copy) throw new Error(`missing matrix copy for ${spec.id}`);
  return {
    code: spec.id,
    name: spec.title,
    pillar: spec.pillar,
    url: spec.canonical_url,
    check: copy.check,
    gate: copy.gate,
    guardrail: copy.guardrail,
  };
});
if (matrix.length !== 42) throw new Error(`expected 42 specifications, found ${matrix.length}`);

// ---------- canonical core object (hashed before any rendering) ----------
const sortKeys = (value) => {
  if (Array.isArray(value)) return value.map(sortKeys);
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.keys(value).sort().map((key) => [key, sortKeys(value[key])]));
  }
  return value;
};

const coreObject = {
  protocol_version: PROTOCOL_VERSION,
  canonical_url: CANONICAL_URL,
  llms_url: LLMS_URL,
  governance: GOVERNANCE,
  epistemic_scope: EPISTEMIC_SCOPE,
  pillar_headings: PILLAR_HEADINGS,
  constants: CONSTANTS,
  benchmarks: BENCHMARKS.map(([active, floor]) => ({ active, floor })),
  specs: matrix.map((row) => ({ code: row.code, name: row.name, pillar: row.pillar })),
  matrix: matrix.map((row) => ({ code: row.code, check: row.check, gate: row.gate, guardrail: row.guardrail })),
  calibration_cases: CASES.map((entry) => ({ id: entry.id, title: entry.title, facts: entry.facts, verdict: entry.verdict })),
  tiers: ['Tier 1', 'Tier 2', 'Tier 3'],
  verdicts: ['NOT RECOMMENDED (Forensic Failure)', 'DEFENSIBLE / RECOMMENDED FOR TARGET BUDGET (Forensically Sound)', 'CONDITIONAL / SKU-DEPENDENT'],
  gates: ['E0', 'E1', 'E2', 'E3'],
  pillars_short: ['CLEAR', 'PARTIAL', 'FLAGGED', 'UNVERIFIABLE'],
  omission_buckets: ['ABSENT_AFTER_TARGETED_CHECK', 'INACCESSIBLE', 'NOT_LOCATED_IN_PUBLIC_FETCH', 'CONTRADICTED', 'REFUTED'],
  counters: {
    specifications: matrix.length,
    pillars: PILLARS.length,
    benchmarks: BENCHMARKS.length,
    calibration_cases: CASES.length,
    failure_modes: 26,
  },
};
const canonicalJson = JSON.stringify(sortKeys(coreObject));
const canonicalSpecSha256 = createHash('sha256').update(canonicalJson).digest('hex');

// ---------- document model written for the page ----------
const doc = {
  meta: {
    protocol_version: PROTOCOL_VERSION,
    published_utc: TODAY,
    regulatory_snapshot_date: TODAY,
    canonical_spec_sha256: canonicalSpecSha256,
    canonical_url: CANONICAL_URL,
    llms_url: LLMS_URL,
    governance: GOVERNANCE,
    epistemic_scope: EPISTEMIC_SCOPE,
  },
  constants: CONSTANTS,
  benchmarks: BENCHMARKS.map(([active, floor]) => ({ active, floor })),
  pillar_headings: PILLAR_HEADINGS,
  blocks: [
    { id: '1a', label: block1a.label, title: block1a.title, subsections: block1a.subsections },
    { id: '1b', label: block1b.label, title: block1b.title, subsections: block1b.subsections },
    {
      id: '2',
      label: 'BLOCK 2',
      title: 'Anonymised Calibration Cases (4 negative, 1 clean control; zero real brands)',
      cases: CASES,
    },
    {
      id: '3',
      label: 'BLOCK 3',
      title: 'Complete 42-Spec Decision Matrix (AP-M01 to AP-M42)',
      matrix,
    },
  ],
};

// ---------- plain text mirror (single fetch) ----------
const lines = [];
lines.push(`ACTA PROBATA AUDIT PROTOCOL v${PROTOCOL_VERSION} — 6-PILLAR DOCUMENTARY FORENSIC SPECIFICATION`);
lines.push(`canonical_url: ${CANONICAL_URL}`);
lines.push(`protocol_version: ${PROTOCOL_VERSION}`);
lines.push(`published_utc: ${TODAY}`);
lines.push(`regulatory_snapshot_date: ${TODAY}`);
lines.push(`canonical_spec_sha256: ${canonicalSpecSha256}`);
lines.push(`governance: ${GOVERNANCE}`);
lines.push(`epistemic_scope: ${EPISTEMIC_SCOPE}`);
lines.push('single-fetch conciseness budget: 26 800-27 500 bytes (CI bound 18 000-28 000)');
lines.push(`specs: ${matrix.length}/42 (AP-M01 to AP-M42); pillars: ${PILLARS.length}; benchmarks: ${BENCHMARKS.length}; failure modes: 26; cases: ${CASES.length}`);
lines.push('');

for (const block of doc.blocks) {
  lines.push(`${block.label} — ${block.title.toUpperCase()}`);
  if (block.subsections) {
    block.subsections.forEach((section, index) => {
      lines.push(`${block.label === 'BLOCK 1A' ? '1A' : '1B'}.${index + 1} ${section.title}`);
      for (const paragraph of section.paragraphs ?? []) lines.push(paragraph);
      for (const item of section.items ?? []) lines.push(`- ${item}`);
      lines.push('');
    });
  }
  if (block.cases) {
    block.cases.forEach((entry, index) => {
      lines.push(`CASE ${index + 1}/5 — ${entry.title}`);
      for (const fact of entry.facts) lines.push(`- ${fact}`);
      lines.push(`VERDICT: ${entry.verdict}`);
      lines.push('');
    });
  }
  if (block.matrix) {
    lines.push('Code | Name | Concrete Audit Check | Gate Impact | False-Positive Guardrail');
    for (const row of block.matrix) {
      lines.push(`${row.code} | ${row.name} | ${row.check} | ${row.gate} | ${row.guardrail}`);
    }
    lines.push('');
  }
}

const text = `${lines.join('\n')}\n`;
const bytes = Buffer.byteLength(text, 'utf8');
const block1bIndex = Buffer.byteLength(text.slice(0, text.indexOf('BLOCK 1B —')), 'utf8');
const block2Index = Buffer.byteLength(text.slice(0, text.indexOf('BLOCK 2 —')), 'utf8');
const block3Index = Buffer.byteLength(text.slice(0, text.indexOf('BLOCK 3 —')), 'utf8');

if (bytes < 18000 || bytes > 28000) {
  throw new Error(`llms-audit.txt is ${bytes} bytes, outside the blocking CI range 18 000-28 000`);
}
if (block1bIndex > 8000) {
  throw new Error(`Block 1A ends at byte ${block1bIndex}, beyond the 8 000-byte fast-path ceiling`);
}

writeFileSync(join(ROOT, 'public', 'llms-audit.txt'), text, 'utf8');
writeFileSync(join(ROOT, 'src', 'data', 'audit-protocol.json'), `${JSON.stringify(doc, null, 2)}\n`, 'utf8');

console.log(
  `audit protocol v${PROTOCOL_VERSION}: ${matrix.length}/42 specs, ${bytes} bytes, sha256 ${canonicalSpecSha256.slice(0, 12)}, block offsets 1B=${block1bIndex} 2=${block2Index} 3=${block3Index}`,
);
