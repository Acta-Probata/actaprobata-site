import {
  DISCLOSURE_STATEMENT,
  DISCOVERY,
  FIELD_STATES,
  GRID_FAMILIES,
  GRID_FIELDS,
  PROTOCOL,
  REGISTRY_VERSION,
} from './registry-grid.mjs';

/**
 * Single source of truth for the AP-M taxonomy (6 pillars, 42 canonical identifiers,
 * 32 published specifications), published through /api/v1/taxonomy.json and kept aligned
 * with /taxonomy, /pillars/* and /specs/ap-m01 .. ap-m17.
 */

export const LICENSE_URL = 'https://creativecommons.org/licenses/by/4.0/';
export const SITE = 'https://actaprobata.org';
export const PLATFORM_VERSION = '2.2.0';
export const CORE_VERSION = '2.2.0';
export const MCP_VERSION = '2.2.0';
export const TAXONOMY_VERSION = '1.0.0';
export const OPENCOA_SCHEMA_VERSION = '1.0.0';
export const OPENCOA_VALIDATOR_ERRATA = '1.0.1';

// The three Zenodo archives verified at the date of the release, with their concept DOIs.
export const ZENODO_DOIS = [
  {
    component: 'opencoa',
    title: 'OpenCOA v1.0.0 — certificate-of-analysis schema and validator',
    version: '1.0.0',
    doi: '10.5281/zenodo.25690121',
    concept_doi: '10.5281/zenodo.25690120',
    url: 'https://doi.org/10.5281/zenodo.25690121',
    repository_url: 'https://github.com/Acta-Probata/opencoa',
  },
  {
    component: 'acta-probata-mcp',
    title: 'acta-probata-mcp — deterministic tool server for documentary forensics',
    version: '1.1.0',
    doi: '10.5281/zenodo.25699826',
    concept_doi: '10.5281/zenodo.25698763',
    url: 'https://doi.org/10.5281/zenodo.25699826',
    repository_url: 'https://github.com/Acta-Probata/acta-probata-mcp',
  },
  {
    component: 'nutra-forensics-bench',
    title: 'Nutra-Forensics-Bench — 600 binary verification tasks, 200 paired persuasion prompts, DSLD census',
    version: '1.1.1',
    doi: '10.5281/zenodo.25699908',
    concept_doi: '10.5281/zenodo.25699907',
    url: 'https://doi.org/10.5281/zenodo.25699908',
    repository_url: 'https://github.com/Acta-Probata/nutra-forensics-bench',
  },
  {
    component: 'nutra-forensics-bench',
    title: 'Nutra-Forensics-Bench v1.2.0 — multi-family held-out replication, reproducibility package, preprint v1.1',
    version: '1.2.0',
    doi: '10.5281/zenodo.25701383',
    concept_doi: '10.5281/zenodo.25699907',
    url: 'https://doi.org/10.5281/zenodo.25701383',
    repository_url: 'https://github.com/Acta-Probata/nutra-forensics-bench',
  },
];

// Preprint submitted to MetaArXiv; pending moderation at the date of this release, no OSF DOI assigned yet.
export const PREPRINT_METAARXIV = {
  label: 'Preprint submitted to MetaArXiv (h8tbq_v1)',
  url: 'https://osf.io/preprints/metaarxiv/h8tbq_v1',
  status: 'submitted_pending_moderation',
};
export const BENCH_ZENODO_V1_2_0 = {
  version: '1.2.0',
  doi: '10.5281/zenodo.25701383',
  concept_doi: '10.5281/zenodo.25699907',
  url: 'https://doi.org/10.5281/zenodo.25701383',
};


export const API_VERSION = '1.0.0';
export const UPDATED_AT = '2026-12-28';

const idRange = (start, end) =>
  Array.from({ length: end - start + 1 }, (_, index) => `AP-M${String(start + index).padStart(2, '0')}`);

export const PILLARS = [
  {
    id: 'P1',
    name: 'Dosing & Stoichiometry',
    url: 'https://actaprobata.org/pillars/dosing/',
    route: '/pillars/dosing/',
    scope:
      'Mass balance of declared amounts, capsule fill volume, elemental share of named compounds, extraction ratios and salt weight.',
    published: ['AP-M01', 'AP-M02', 'AP-M03', 'AP-M07', 'AP-M08', 'AP-M09', 'AP-M10'],
    scheduled: [],
  },
  {
    id: 'P2',
    name: 'Analytical & Supply-Chain Integrity',
    url: 'https://actaprobata.org/pillars/coa-analytics/',
    route: '/pillars/coa-analytics/',
    scope:
      'What a certificate of analysis measures, the method and limit of quantification behind a result, and the supply-chain traceability of a lot.',
    published: ['AP-M04', 'AP-M05', 'AP-M11', 'AP-M12', 'AP-M13', 'AP-M14', 'AP-M15', 'AP-M16', 'AP-M17'],
    scheduled: [],
  },
  {
    id: 'P3',
    name: 'Clinical Evidence & Scientific Authority',
    url: 'https://actaprobata.org/pillars/clinical-evidence/',
    route: '/pillars/clinical-evidence/',
    scope: 'Design, dose, chemical form and provenance of the studies and authorities cited in support of a formula.',
    published: ['AP-M06', ...idRange(18, 24)],
    scheduled: [],
  },
  {
    id: 'P4',
    name: 'Formulation & Packaging Physics',
    url: 'https://actaprobata.org/pillars/formulation-physics/',
    route: '/pillars/formulation-physics/',
    scope: 'WVTR, OTR, photostability, moisture and the PPWR framework applied to the finished container.',
    published: idRange(25, 32),
    scheduled: [],
  },
  {
    id: 'P5',
    name: 'Regulatory & Cross-Border Safety',
    url: 'https://actaprobata.org/pillars/regulatory/',
    route: '/pillars/regulatory/',
    scope: 'Jurisdictional labelling adaptation, novel food status and cross-border safety of ingredients and claims.',
    published: idRange(33, 37),
    scheduled: [],
  },
  {
    id: 'P6',
    name: 'Commercial & Authority Patterns',
    url: 'https://actaprobata.org/pillars/commercial-patterns/',
    route: '/pillars/commercial-patterns/',
    scope: 'Commitment, cancellation and authority-signalling practices around recurring supply and expert endorsement.',
    published: idRange(38, 42),
    scheduled: [],
  },
];

export const SPECIFICATIONS = [
  {
    id: 'AP-M01',
    pillar: 'P1',
    title: 'Opaque Proprietary Blends & Minimum-Bound Concentration',
    canonical_url: 'https://actaprobata.org/specs/ap-m01/',
    summary:
      'A blend of total weight W and N ingredients listed in descending order bounds the k-th ingredient at W/k and leaves no positive lower bound.',
    verification_signals: [
      'Blend total weight printed on the supplement facts panel',
      'Number and printed order of the ingredient names inside the blend',
      'Any individual quantity stated elsewhere tested against the bound W/k',
      'Ratio (W/k)/D against the dose D used in a published human trial',
    ],
    legitimate_exceptions: [
      'Botanical or multi-component extracts without a single reference standard',
      'Supplier-defined mixtures sold under a trade-secret composition',
      'Flavour or excipient blends that carry no dose claim',
    ],
    primary_references: [
      { label: '21 CFR 101.36', url: 'https://www.ecfr.gov/current/title-21/chapter-I/subchapter-B/part-101/subpart-C/section-101.36' },
      { label: 'Directive 2002/46/EC', url: 'https://eur-lex.europa.eu/eli/dir/2002/46/oj' },
      { label: 'Regulation (EU) No 1169/2011', url: 'https://eur-lex.europa.eu/eli/reg/2011/1169/oj' },
    ],
    status: 'published',
    version: '1.0.0',
  },
  {
    id: 'AP-M02',
    pillar: 'P1',
    title: 'Sub-Clinical Dosing & Capsule Fill-Volume Physics',
    canonical_url: 'https://actaprobata.org/specs/ap-m02/',
    summary:
      'Capsule volume times tapped density sets the maximum powder mass per capsule; the declared dose is compared with the dose used in published human trials.',
    verification_signals: [
      'Capsule size or capsule count per serving',
      'Total powder mass per serving from the supplement facts panel',
      'Gram-level ingredient mass against capsule capacity (volume times tapped density)',
      'Ratio R = declared dose / dose D of the cited human trial',
      'OpenCOA v1.0 field product.serving_size_g',
    ],
    legitimate_exceptions: [
      'Vitamins declared in micrograms and minerals limited by a tolerable upper intake level',
      'Standardised botanical extracts where the extract mass is not the marker mass',
      'Doses split across several servings, summed over the day',
    ],
    primary_references: [
      { label: 'EFSA tolerable upper intake levels', url: 'https://www.efsa.europa.eu/en/topics/topic/tolerable-upper-intake-levels' },
      { label: 'Regulation (EU) No 1169/2011', url: 'https://eur-lex.europa.eu/eli/reg/2011/1169/oj' },
      { label: '21 CFR 101.36', url: 'https://www.ecfr.gov/current/title-21/chapter-I/subchapter-B/part-101/subpart-C/section-101.36' },
      { label: 'PubMed', url: 'https://pubmed.ncbi.nlm.nih.gov/' },
    ],
    status: 'published',
    version: '1.0.0',
  },
  {
    id: 'AP-M03',
    pillar: 'P1',
    title: 'Buffered & Oxide-Spiked Chelated Minerals (Stoichiometric Inflation)',
    canonical_url: 'https://actaprobata.org/specs/ap-m03/',
    summary:
      'The elemental share implied by a claimed chelate mass cannot exceed the theoretical share of the named compound (14.10% for anhydrous magnesium bisglycinate).',
    verification_signals: [
      'Elemental amount and claimed compound mass on the same label line',
      'Buffered qualifier on the compound name',
      'Hydration state (anhydrous against dihydrate) when named',
      'ICP-MS magnesium assay on a published certificate of analysis',
    ],
    legitimate_exceptions: [
      'Disclosed buffered mixtures that print both the bisglycinate mass and the oxide mass',
      'Carrier materials that lower the elemental share, never raise it',
      'Compounds with a different formula (for example magnesium lysinate glycinate)',
    ],
    primary_references: [
      { label: 'CIAAW standard atomic weights', url: 'https://www.ciaaw.org/atomic-weights.htm' },
      { label: 'PubChem', url: 'https://pubchem.ncbi.nlm.nih.gov/' },
      { label: '21 CFR 101.36', url: 'https://www.ecfr.gov/current/title-21/chapter-I/subchapter-B/part-101/subpart-C/section-101.36' },
      { label: 'Regulation (EU) No 1169/2011', url: 'https://eur-lex.europa.eu/eli/reg/2011/1169/oj' },
    ],
    status: 'published',
    version: '1.0.0',
  },
  {
    id: 'AP-M04',
    pillar: 'P2',
    title: 'Assay Omission & Unverified By-Input Certificates of Analysis',
    canonical_url: 'https://actaprobata.org/specs/ap-m04/',
    summary:
      'A finished-lot analytical assay, a contaminant-only report and a by-input confirmation are three distinct evidence classes with different identifiers.',
    verification_signals: [
      'Report reference and sample identification matching the product batch number',
      'Analysis date on or after the manufacture date',
      'Named method and LOQ for each analyte',
      'Presence of a by-input or confirmed by input qualifier',
      'OpenCOA v1.0 boolean assays[].by_input_only',
    ],
    legitimate_exceptions: [
      'Complex botanical matrices without a single reference standard, with marker compounds, microbiology and contaminants (ICP-MS, LOQ at or below 0.05 mg/kg for Prop 65 consideration) measured on the finished lot',
      'Identity testing of raw materials under 21 CFR Part 111',
    ],
    primary_references: [
      { label: 'ISO/IEC 17025:2017', url: 'https://www.iso.org/standard/66912.html' },
      { label: '21 CFR Part 111', url: 'https://www.ecfr.gov/current/title-21/chapter-I/subchapter-B/part-111' },
      { label: 'USP <2232>', url: 'https://doi.usp.org/USPNF/USPNF_M5291_02_01.html' },
      { label: 'Commission Regulation (EU) 2023/915', url: 'https://eur-lex.europa.eu/eli/reg/2023/915/oj' },
    ],
    status: 'published',
    version: '1.0.0',
  },
  {
    id: 'AP-M05',
    pillar: 'P2',
    title: 'Insensitive Contaminant LOQ Thresholds (Unprovable Heavy-Metal Compliance)',
    canonical_url: 'https://actaprobata.org/specs/ap-m05/',
    summary:
      'A limit of quantification converts into a maximum possible daily intake: concentration in mg/kg times serving in g/day, compared with the applicable exposure limit.',
    verification_signals: [
      'LOQ column for lead, cadmium, mercury and arsenic with unit ppm or mg/kg',
      'Below-limit qualifier or a numeric result with its LOQ',
      'Method (ICP-MS, ICP-OES) and any speciation performed',
      'Serving size or daily dose the document refers to',
      'Recomputation LOQ times serving in g/day against the exposure limit L',
    ],
    legitimate_exceptions: [
      'Small daily servings (for example 1 g/day) where a 0.5 mg/kg LOQ bounds the intake at 0.5 µg/day',
      'Speciation: total arsenic and inorganic arsenic, methylmercury against total mercury',
      'European concentration caps against United States daily exposures: two regimes, both stated',
    ],
    primary_references: [
      { label: 'Commission Regulation (EU) 2023/915', url: 'https://eur-lex.europa.eu/eli/reg/2023/915/oj' },
      { label: 'OEHHA California Proposition 65 list', url: 'https://oehha.ca.gov/proposition-65/proposition-65-list' },
      { label: 'USP <2232>', url: 'https://doi.usp.org/USPNF/USPNF_M5291_02_01.html' },
      { label: 'xix.maison COA heavy metals calculator', url: 'https://xix.maison/en/tools/coa-heavy-metals-calculator' },
    ],
    status: 'published',
    version: '1.0.0',
  },
  {
    id: 'AP-M06',
    pillar: 'P3',
    title: 'Citation Laundering (Preclinical Inflation & Borrowed Ingredient Claims)',
    canonical_url: 'https://actaprobata.org/specs/ap-m06/',
    summary:
      'A citation is classified by design, dose and chemical form; a dose ratio below one shows a borrowed claim that the finished product does not test.',
    verification_signals: [
      'DOI or PubMed identifier for the study',
      'Design stated in the abstract: randomised, controlled, blinded, participants, duration',
      'Dose and chemical form or botanical grade compared with the label in the same units',
      'Product tested: ingredient, combination or finished branded product',
      'Ratio R and any form mismatch recorded per citation',
    ],
    legitimate_exceptions: [
      'A transparent formula citing published human randomised trials on its ingredients when species or grade, chemical form and dose match exactly',
      'Ingredient studies that justify only the attribute that matches, at the stated ratio R',
    ],
    primary_references: [
      { label: 'Regulation (EC) No 1924/2006', url: 'https://eur-lex.europa.eu/eli/reg/1924/2006/oj' },
      { label: 'CONSORT 2010 statement', url: 'https://www.equator-network.org/reporting-guidelines/consort/' },
      { label: 'PubMed', url: 'https://pubmed.ncbi.nlm.nih.gov/' },
    ],
    status: 'published',
    version: '1.0.0',
  },
  {
    id: 'AP-M07',
    pillar: 'P1',
    title: 'Unstandardized Extraction Ratios ("10:1 / 20:1") & Carrier Excipient Dilution',
    canonical_url: 'https://actaprobata.org/specs/ap-m07/',
    summary:
      'A plant extract ratio records a starting-material to extract mass ratio, not the content of any marker compound; quantitation requires a standardised titre by a chromatographic method and a declared extraction solvent.',
    verification_signals: [
      'Extract ratio printed together with a quantified marker titre (% w/w) and the chromatographic method',
      'Extraction solvent declared (water, ethanol, hydroethanolic, supercritical CO2)',
      'Marker dose computed as extract mass times titre',
      'Carrier and excipient mass contained in the declared extract quantity',
    ],
    legitimate_exceptions: [
      'Standardised extracts declaring both the native ratio and a quantified analytical titre',
      'Technological preblends of 0.1 to 1% for vitamins dosed in micrograms (D3, K2, B9, B12)',
      'Micro-encapsulation matrices protecting carotenoids and lipophiles against oxidation',
    ],
    primary_references: [
      { label: 'European Pharmacopoeia (EDQM)', url: 'https://www.edqm.eu/en/european-pharmacopoeia' },
      { label: 'EMA herbal medicinal products', url: 'https://www.ema.europa.eu/en/human-regulatory-overview/herbal-medicinal-products' },
      { label: 'Regulation (EU) No 1169/2011', url: 'https://eur-lex.europa.eu/eli/reg/2011/1169/oj' },
      { label: '21 CFR 101.36', url: 'https://www.ecfr.gov/current/title-21/chapter-I/subchapter-B/part-101/subpart-C/section-101.36' },
    ],
    status: 'published',
    version: '1.0.0',
  },
  {
    id: 'AP-M08',
    pillar: 'P1',
    title: 'Compound Salt Weight vs. Elemental Labeling & Stereoisomer Dilution',
    canonical_url: 'https://actaprobata.org/specs/ap-m08/',
    summary:
      'The elemental share of a mineral salt follows from its formula, molar mass and hydration state; a declared elemental amount above the theoretical share of the named compound cannot come from that compound alone.',
    verification_signals: [
      'Formula, molar mass and hydration state of the named salt printed in a specification',
      'Elemental amount compared with the theoretical share of the named compound',
      'Stereoisomer specification (all-trans MK-7, RRR-alpha-tocopherol) with chromatographic isomeric ratio',
      'Method column naming the chromatographic assay used for the comparison',
    ],
    legitimate_exceptions: [
      'Hydrated grades (nonahydrate citrate, trihydrate malate, monohydrate zinc bisglycinate) when the hydration state is named',
      'Disclosed mixtures that print each compound and its mass',
      'Stable synthetic forms such as folic acid or cyanocobalamin, identified by exact chemical form',
    ],
    primary_references: [
      { label: 'CIAAW standard atomic weights', url: 'https://www.ciaaw.org/atomic-weights.htm' },
      { label: 'PubChem', url: 'https://pubchem.ncbi.nlm.nih.gov/' },
      { label: 'Regulation (EU) No 1169/2011', url: 'https://eur-lex.europa.eu/eli/reg/2011/1169/oj' },
      { label: '21 CFR 101.36', url: 'https://www.ecfr.gov/current/title-21/chapter-I/subchapter-B/part-101/subpart-C/section-101.36' },
    ],
    status: 'published',
    version: '1.0.0',
  },
  {
    id: 'AP-M09',
    pillar: 'P1',
    title: 'Borrowed Ingredient Science (Generic Substitutions Citing Patented Trials)',
    canonical_url: 'https://actaprobata.org/specs/ap-m09/',
    summary:
      'Citing the clinical trials of a characterised, patented extract while formulating with an uncharacterised generic, or at 20 to 50 percent of the studied dose, borrows evidence for an ingredient that is not in the bottle.',
    verification_signals: [
      'Study identifier and the exact extract specification it tested',
      'Dose ratio R between the label and the studied dose',
      'Species, plant part, extraction solvent and marker titre compared with the study',
      'Whether the trial tested the finished product or a single ingredient',
    ],
    legitimate_exceptions: [
      'A licensed ingredient at the exact grade, specification and dose of the published human trials, presented transparently as ingredient evidence',
      'Ingredient studies that justify only the attribute that matches, at the stated ratio R',
    ],
    primary_references: [
      { label: 'Regulation (EC) No 1924/2006', url: 'https://eur-lex.europa.eu/eli/reg/1924/2006/oj' },
      { label: 'CONSORT 2010 statement', url: 'https://www.equator-network.org/reporting-guidelines/consort/' },
      { label: 'PubMed', url: 'https://pubmed.ncbi.nlm.nih.gov/' },
      { label: 'EFSA health claims', url: 'https://www.efsa.europa.eu/en/topics/topic/health-claims' },
    ],
    status: 'published',
    version: '1.0.0',
  },
  {
    id: 'AP-M10',
    pillar: 'P1',
    title: 'The "100% Natural / Organic" Purity Fallacy',
    canonical_url: 'https://actaprobata.org/specs/ap-m10/',
    summary:
      'Botanical origin does not establish chemical purity: plants bioaccumulate metals, extraction leaves solvent residues, and the EU organic label is governed by exact agricultural-ingredient rules.',
    verification_signals: [
      'Certified organic share and certification body code on the pack (Regulation (EU) 2018/848 Article 30, 95% threshold)',
      'Contaminant results by ICP-MS with LOQ on the finished lot',
      'Residual solvent statement against ICH Q3C limits',
      'Whether a declared vitamin or mineral may be added under Annex II Part IV point 2.2.2(f)',
    ],
    legitimate_exceptions: [
      'Synthetic molecules on the Union list (L-ergothioneine under (EU) 2017/1281 and (EU) 2018/462, HPLC purity at or above 99.5%, loss on drying below 0.5%) commonly show higher chemical purity than crude plant extracts',
      'Certified organic Lithothamnium calcareum powder is an organic agricultural ingredient (CJEU, 22 October 2026)',
    ],
    primary_references: [
      { label: 'Regulation (EU) 2018/848', url: 'https://eur-lex.europa.eu/eli/reg/2018/848/oj' },
      { label: 'Implementing Regulation (EU) 2021/1165', url: 'https://eur-lex.europa.eu/eli/reg_impl/2021/1165/oj' },
      { label: 'ICH Q3C residual solvents', url: 'https://www.ich.org/page/quality-guidelines' },
      { label: 'Commission Implementing Regulation (EU) 2017/1281', url: 'https://eur-lex.europa.eu/eli/reg_impl/2017/1281/oj' },
    ],
    status: 'published',
    version: '1.0.0',
  },
  {
    id: 'AP-M11',
    pillar: 'P2',
    title: 'Raw-Material Supplier COAs Presented as Finished-Batch Testing',
    canonical_url: 'https://actaprobata.org/specs/ap-m11/',
    summary:
      'A raw-material supplier certificate covers an input lot; it does not establish blend homogeneity, per-capsule potency, cross-contamination control or stability of the finished batch.',
    verification_signals: [
      'Sample identification on the report equals the batch number printed on the pack',
      'Analysis date later than the manufacture date of the finished batch',
      'Scope finished_product in an OpenCOA v1.0 document',
      'Finished-lot assay of at least one active plus contaminants and microbiology',
    ],
    legitimate_exceptions: [
      'Raw-material certificates used as incoming quality control under 21 CFR Part 111, combined with finished-lot potency, contaminant and microbiological testing',
      'Botanical identity testing of raw materials (macroscopic, microscopic or chromatographic) before blending',
    ],
    primary_references: [
      { label: '21 CFR Part 111', url: 'https://www.ecfr.gov/current/title-21/chapter-I/subchapter-B/part-111' },
      { label: 'ISO/IEC 17025:2017', url: 'https://www.iso.org/standard/66912.html' },
      { label: 'USP <2232>', url: 'https://doi.usp.org/USPNF/USPNF_M5291_02_01.html' },
      { label: 'Commission Regulation (EU) 2023/915', url: 'https://eur-lex.europa.eu/eli/reg/2023/915/oj' },
    ],
    status: 'published',
    version: '1.0.0',
  },
  {
    id: 'AP-M12',
    pillar: 'P2',
    title: 'UV-Vis Spectrophotometry Inflation vs. HPLC/UPLC Assay',
    canonical_url: 'https://actaprobata.org/specs/ap-m12/',
    summary:
      'A non-separative UV-Vis reading sums every chromophore absorbing in the same band; only a chromatographic separation establishes the content of a single molecule and its degradation products.',
    verification_signals: [
      'Method column naming UV-Vis against HPLC-DAD, UPLC or LC-MS/MS',
      'Wavelength and sample preparation used for a non-separative reading',
      'Separate reporting of degradation products and isomers (for example alpha-anomer or nicotinamide from NMN)',
      'Compendial identity ratios used only as a secondary control next to a chromatographic assay',
    ],
    legitimate_exceptions: [
      'UV-Vis as compendial secondary identity control: absorbance ratio A322/A259 = 0.56 ± 0.03 in (EU) 2018/1122 for the disodium salt of PQQ',
      'Specific optical rotation on raw material (-49 to -51 degrees under (EU) 2026/2732) alongside HPLC',
    ],
    primary_references: [
      { label: 'Commission Implementing Regulation (EU) 2018/1122', url: 'https://eur-lex.europa.eu/eli/reg_impl/2018/1122/oj' },
      { label: 'Commission Implementing Regulation (EU) 2026/2732', url: 'https://eur-lex.europa.eu/eli/reg_impl/2026/2732/oj' },
      { label: 'European Pharmacopoeia (EDQM)', url: 'https://www.edqm.eu/en/european-pharmacopoeia' },
      { label: 'Regulation (EU) No 1169/2011', url: 'https://eur-lex.europa.eu/eli/reg/2011/1169/oj' },
    ],
    status: 'published',
    version: '1.0.0',
  },
  {
    id: 'AP-M13',
    pillar: 'P2',
    title: 'Missing Contaminant Speciation, MOAH Omissions & Expired Certificates (>18 Months)',
    canonical_url: 'https://actaprobata.org/specs/ap-m13/',
    summary:
      'A total metal result, a missing mineral oil result and a certificate older than eighteen months each leave the compliance statement unprovable, whatever the reported number says.',
    verification_signals: [
      'Speciation by HPLC-ICP-MS for arsenic (inorganic As 15 µg/day) and mercury (methylmercury 2 µg/day) under USP <2232>',
      'MOAH result (>= C10 to <= C50) against (EU) 2026/2695 limits of 10.0 mg/kg from 1 January 2027 and 5.0 mg/kg from 1 January 2030',
      'Certificate date and its attachment to the batch number printed on the pack',
      'Analytical method named for MOSH/MOAH under (EU) 2026/2696',
    ],
    legitimate_exceptions: [
      'A total arsenic or mercury result below the limit set for the toxic form does not require speciation',
      'Monitoring recommendation (EU) 2026/2698 applies before the 1 January 2027 legal limit takes effect',
    ],
    primary_references: [
      { label: 'USP <2232>', url: 'https://doi.usp.org/USPNF/USPNF_M5291_02_01.html' },
      { label: 'Commission Regulation (EU) 2023/915', url: 'https://eur-lex.europa.eu/eli/reg/2023/915/oj' },
      { label: 'Commission Regulation (EU) 2026/2695', url: 'https://eur-lex.europa.eu/eli/reg/2026/2695/oj' },
      { label: 'Commission Regulation (EU) 2026/2696', url: 'https://eur-lex.europa.eu/eli/reg/2026/2696/oj' },
    ],
    status: 'published',
    version: '1.0.0',
  },
  {
    id: 'AP-M14',
    pillar: 'P2',
    title: 'White-Label Contract Catalogs Marketed as Proprietary R&D',
    canonical_url: 'https://actaprobata.org/specs/ap-m14/',
    summary:
      'An identical catalogue formula sold under several brands at the same milligram amounts and a price multiple of three to eight is a supply arrangement, not a research programme.',
    verification_signals: [
      'Ingredient panel and quantities identical across brands to the milligram',
      'Same manufacturer identifier, excipient list and certificate template',
      'Formula trademark owned by a third party rather than the brand',
      'No published human trial on the finished product, only ingredient citations',
    ],
    legitimate_exceptions: [
      'A contract manufacturing organisation accredited to GMP or ISO that produces a proprietary formula on the buyer specification, with active specs, quality control and lot release controlled by the developer',
      'A brand that discloses the shared supply arrangement and prices the formula as a commodity',
    ],
    primary_references: [
      { label: '21 CFR Part 111', url: 'https://www.ecfr.gov/current/title-21/chapter-I/subchapter-B/part-111' },
      { label: 'ISO 22000:2018', url: 'https://www.iso.org/standard/65464.html' },
      { label: 'Regulation (EU) No 1169/2011', url: 'https://eur-lex.europa.eu/eli/reg/2011/1169/oj' },
      { label: 'ISO/IEC 17025:2017', url: 'https://www.iso.org/standard/66912.html' },
    ],
    status: 'published',
    version: '1.0.0',
  },
  {
    id: 'AP-M15',
    pillar: 'P2',
    title: 'Dry-Labbing, Undisclosed PDF Redactions & Unaccredited Lab Claims',
    canonical_url: 'https://actaprobata.org/specs/ap-m15/',
    summary:
      'A laboratory report is verifiable only when the certificate number and its scope can be checked with the accrediting body and the published PDF shows no undisclosed modification.',
    verification_signals: [
      'ISO/IEC 17025 certificate number checked against the ILAC-MRA signatory directory',
      'Accredited scope covering the matrix and the method declared in the report',
      'Report metadata and modification trace inspected with /coa-check',
      'Redactions disclosed in the document or in the metadata',
    ],
    legitimate_exceptions: [
      'Redaction of a contract manufacturer name is legitimate when disclosed and is not evidence of falsification',
      'Subcontracted analyses are permitted under ISO/IEC 17025 when the subcontracting is disclosed in the report',
    ],
    primary_references: [
      { label: 'ISO/IEC 17025:2017', url: 'https://www.iso.org/standard/66912.html' },
      { label: 'ILAC', url: 'https://ilac.org/' },
      { label: 'European co-operation for Accreditation', url: 'https://european-accreditation.org/' },
      { label: 'Commission Regulation (EU) 2023/915', url: 'https://eur-lex.europa.eu/eli/reg/2023/915/oj' },
    ],
    status: 'published',
    version: '1.0.0',
  },
  {
    id: 'AP-M16',
    pillar: 'P2',
    title: 'Botanical Adulteration (Wrong Plant Part, Spent Marc & DNA Barcoding vs. HPTLC)',
    canonical_url: 'https://actaprobata.org/specs/ap-m16/',
    summary:
      'Substitution of plant part, re-extracted spent marc and added dyes are detected by chromatographic fingerprints; DNA barcoding fails on purified extracts because the genome is shared by leaf, root and spent marc.',
    verification_signals: [
      'HPTLC fingerprint compared against a reference preparation (Ph. Eur. 2.8.25; USP <203>, <563>, <1064>)',
      'HPLC marker profile with the expected ratio of at least two markers',
      'Plant part named on the label and consistency with the marker pattern',
      'DNA barcoding reserved for raw, unpurified plant material',
    ],
    legitimate_exceptions: [
      'DNA barcoding remains valid for raw plant material and for identity checks before extraction',
      'HPTLC limit tests for adulterants are designed to detect added dyes and foreign species',
    ],
    primary_references: [
      { label: 'European Pharmacopoeia 2.8.25 (EDQM)', url: 'https://www.edqm.eu/en/european-pharmacopoeia' },
      { label: 'USP <203>', url: 'https://doi.usp.org/USPNF/USPNF_M5291_02_01.html' },
      { label: 'USP <563>', url: 'https://doi.usp.org/USPNF/USPNF_M5291_02_01.html' },
      { label: 'USP <1064>', url: 'https://doi.usp.org/USPNF/USPNF_M5291_02_01.html' },
    ],
    status: 'published',
    version: '1.0.0',
  },
  {
    id: 'AP-M17',
    pillar: 'P2',
    title: 'Protein Amino Spiking, "Mycelium on Grain" Starch Dilution & Hidden Adulterants',
    canonical_url: 'https://actaprobata.org/specs/ap-m17/',
    summary:
      'Kjeldahl and Dumas nitrogen methods count non-protein nitrogen from added amino acids or creatine, and fungal beta-glucan assays distinguish myceliated grain from starch only when the enzymatic method is specified.',
    verification_signals: [
      'Complete amino acid profile by HPLC after hydrolysis or true protein nitrogen after TCA precipitation',
      'Protein factor stated: N x 6.25 general labelling factor against N x 6.38 for milk and whey proteins under ISO 8968 | IDF 20',
      'Fungal beta-(1 to 3)(1 to 6)-D-glucan measured by the K-YBGL enzymatic method (McCleary & Draga 2016)',
      'Myceliated grain labelled with separate beta-glucan and alpha-glucan contents',
    ],
    legitimate_exceptions: [
      'Amino acids or creatine declared outside the total protein value',
      'Myceliated grain explicitly labelled as such, with beta-glucan and alpha-glucan contents stated separately',
    ],
    primary_references: [
      { label: 'Regulation (EU) No 1169/2011', url: 'https://eur-lex.europa.eu/eli/reg/2011/1169/oj' },
      { label: '21 CFR 101.9', url: 'https://www.ecfr.gov/current/title-21/chapter-I/subchapter-B/part-101/subpart-C/section-101.9' },
      { label: 'McCleary & Draga 2016, DOI 10.5740/jaoacint.15-0289', url: 'https://doi.org/10.5740/jaoacint.15-0289' },
      { label: 'FDA Tainted Products Database', url: 'https://www.accessdata.fda.gov/scripts/sda/sdNavigation.cfm?sd=tainted_supplements_cder' },
    ],
    status: 'published',
    version: '1.0.0',
  },
  {
    id: 'AP-M18',
    pillar: 'P3',
    title: 'Uncontrolled Consumer Surveys Marketed as "Clinical Studies"',
    canonical_url: 'https://actaprobata.org/specs/ap-m18/',
    summary:
      'An uncontrolled consumer survey records self-reported perception after a product is used without a comparator arm, blinding or a pre-specified endpoint; it is not a clinical study.',
    verification_signals: [
      'Design terms printed: randomised, double-blind, placebo-controlled',
      'Registry identifier (ClinicalTrials.gov, EU CTIS, ISRCTN) or explicit non-registration',
      'Primary endpoint pre-specified with its timepoint',
      'Denominator reported: enrolled, completed, analysed, dropouts counted',
      'Self-description of the study: consumer perception survey against clinical study',
    ],
    legitimate_exceptions: [
      'A consumer perception survey presented as such, with sample size, dropout rate and absence of a control arm stated',
      'An open-label pilot study whose design is reported as such, without claims of controlled evidence',
    ],
    primary_references: [
      { label: 'CONSORT 2010 statement', url: 'https://www.equator-network.org/reporting-guidelines/consort/' },
      { label: 'ClinicalTrials.gov', url: 'https://clinicaltrials.gov/' },
      { label: 'EU Clinical Trials Information System (CTIS)', url: 'https://euclinicaltrials.eu/' },
      { label: 'ISRCTN registry', url: 'https://www.isrctn.com/' },
    ],
    status: 'published',
    version: '1.0.0',
  },
  {
    id: 'AP-M19',
    pillar: 'P3',
    title: 'Predatory Journals, Unreviewed Preprints & Unrealistic Onset Timelines',
    canonical_url: 'https://actaprobata.org/specs/ap-m19/',
    summary:
      'Peer-review status is a verifiable property of a journal, a preprint is not a validated result, and onset claims are compared with the measurement windows of the cited human trials.',
    verification_signals: [
      'Journal listed in MEDLINE/PubMed, Web of Science or DOAJ, checked on the register',
      'Submission and acceptance dates with the number of review rounds',
      'Timepoint of the trial primary endpoint compared with the onset claim',
      'Preprint DOI carrying the explicit not peer-reviewed label',
    ],
    legitimate_exceptions: [
      'Acute pharmacodynamics measured in 1 to 4 hours (caffeine, L-theanine and similar acute protocols)',
      'A preprint cited with its explicit not peer-reviewed label, version and date',
    ],
    primary_references: [
      { label: 'PubMed / MEDLINE', url: 'https://pubmed.ncbi.nlm.nih.gov/' },
      { label: 'Directory of Open Access Journals (DOAJ)', url: 'https://doaj.org/' },
      { label: 'Web of Science Master Journal List', url: 'https://mjl.clarivate.com/' },
      { label: 'Committee on Publication Ethics (COPE)', url: 'https://publicationethics.org/' },
    ],
    status: 'published',
    version: '1.0.0',
  },
  {
    id: 'AP-M20',
    pillar: 'P3',
    title: 'Bioavailability Multipliers ("20x–100x Absorption") from In Vitro or Conjugated-AUC Models',
    canonical_url: 'https://actaprobata.org/specs/ap-m20/',
    summary:
      'An absorption multiplier compares two exposures only when analyte, matrix, subject and fasting state are the same; many multipliers compare a formulated product with an unformulated powder or measure conjugated metabolites.',
    verification_signals: [
      'Analyte: parent free fraction by LC-MS/MS without hydrolysis, metabolites reported separately',
      'Human crossover design with washout and Cmax, Tmax, AUC0-24h',
      'Comparator: a named standardised extract at the same dose',
      'Multiplier definition: which AUC, which dose, which analyte',
    ],
    legitimate_exceptions: [
      'Human crossover pharmacokinetic study measuring parent free analyte and metabolites separately against a standardised comparator',
      'A dissolution or animal study reported as preclinical evidence for what it measures',
    ],
    primary_references: [
      { label: 'ANSES', url: 'https://www.anses.fr/' },
      { label: 'EMA scientific guidelines', url: 'https://www.ema.europa.eu/en/human-regulatory-overview/research-development/scientific-guidelines' },
      { label: 'PubMed', url: 'https://pubmed.ncbi.nlm.nih.gov/' },
    ],
    status: 'published',
    version: '1.0.0',
  },
  {
    id: 'AP-M21',
    pillar: 'P3',
    title: 'Pre-Analytical Biases in Single-Blood-Draw "Personalized" Supplement Algorithms',
    canonical_url: 'https://actaprobata.org/specs/ap-m21/',
    summary:
      'A single blood draw measures a concentration at an instant and often not the compartment that matters: serum magnesium is below 1% of body stores, zinc varies with circadian rhythm and inflammation, and B12 includes inactive haptocorrin.',
    verification_signals: [
      'Analyte named with its assay method, not a panel label',
      'Sampling conditions: fasting state, time of day, time since last dose',
      'Context markers alongside (CRP with zinc, HoloTC and MMA with B12)',
      'Dose recommendation compared with the EFSA tolerable upper intake level',
    ],
    legitimate_exceptions: [
      'Targeted medical biology interpreted by a physician: ferritin with CRP, 25(OH)D, HoloTC and MMA',
      'A repeated fasting sample with the sampling time documented, used to track one marker over time',
    ],
    primary_references: [
      { label: 'NIH Office of Dietary Supplements — fact sheets', url: 'https://ods.od.nih.gov/factsheets/list-all/' },
      { label: 'PubMed', url: 'https://pubmed.ncbi.nlm.nih.gov/' },
      { label: 'EFSA tolerable upper intake levels', url: 'https://www.efsa.europa.eu/en/topics/topic/tolerable-upper-intake-levels' },
    ],
    status: 'published',
    version: '1.0.0',
  },
  {
    id: 'AP-M22',
    pillar: 'P3',
    title: 'Epigenetic Biological-Age Clocks & Unvalidated Surrogate Endpoints ("-12 Years")',
    canonical_url: 'https://actaprobata.org/specs/ap-m22/',
    summary:
      'A DNA methylation clock reports a statistical estimate of biological age with replicate noise of 2 to 5 or more years, and it is not a qualified surrogate endpoint for human longevity claims.',
    verification_signals: [
      'Clock name, generation, array or sequencing platform and pipeline',
      'Replicate variability or assay standard deviation reported',
      'Delta reported with a confidence interval and a comparison arm',
      'Claim wording read against Regulation (EC) No 1924/2006',
    ],
    legitimate_exceptions: [
      'Longitudinal academic research using clocks as exploratory biomarkers, with confidence intervals and no individual clinical promise',
      'A clock reported as an exploratory secondary endpoint in a controlled research protocol',
    ],
    primary_references: [
      { label: 'Regulation (EC) No 1924/2006', url: 'https://eur-lex.europa.eu/eli/reg/1924/2006/oj' },
      { label: 'EMA scientific guidelines', url: 'https://www.ema.europa.eu/en/human-regulatory-overview/research-development/scientific-guidelines' },
      { label: 'US Food and Drug Administration', url: 'https://www.fda.gov/' },
      { label: 'PubMed', url: 'https://pubmed.ncbi.nlm.nih.gov/' },
    ],
    status: 'published',
    version: '1.0.0',
  },
  {
    id: 'AP-M23',
    pillar: 'P3',
    title: 'Intravenous NAD+ Pharmacokinetics & Direct-to-Consumer DNA/Microbiome Upsells',
    canonical_url: 'https://actaprobata.org/specs/ap-m23/',
    summary:
      'Infused NAD+ is hydrolysed in the extracellular compartment before cellular entry, and consumer genetic or microbiome tests lack validated thresholds for personalised supplement dosing.',
    verification_signals: [
      'IV protocol: infusion rate, monitoring and the cited human comparative study',
      'Genetic test: variants covered and mapping to CPIC or DPWG guidance',
      'Microbiome test: 16S or shotgun, samples per person, variability reported',
      'Link between test result and dose, compared with EFSA upper intake levels',
    ],
    legitimate_exceptions: [
      'Clinical medical genetics and CPIC/DPWG pharmacogenetics inside a clinical framework',
      'Microbiome research under a controlled protocol with repeated sampling and pre-specified endpoints',
    ],
    primary_references: [
      { label: 'Clinical Pharmacogenetics Implementation Consortium (CPIC)', url: 'https://cpicpgx.org/' },
      { label: 'Royal Dutch Pharmacists Association (KNMP)', url: 'https://www.knmp.nl/' },
      { label: 'PubMed', url: 'https://pubmed.ncbi.nlm.nih.gov/' },
    ],
    status: 'published',
    version: '1.0.0',
  },
  {
    id: 'AP-M24',
    pillar: 'P3',
    title: 'Ghost Advisory Boards, Specialty Mismatch & Paid Practitioner Endorsements',
    canonical_url: 'https://actaprobata.org/specs/ap-m24/',
    summary:
      'An advisory board is verifiable through publications on the formula, specialty match and compensation disclosure; Regulation (EC) 1924/2006 Article 12(c) excludes references to individual doctors from health claims.',
    verification_signals: [
      'Bibliographic search of member name with the product or claimed mechanism',
      'Listed qualification and specialty compared with the attributed function',
      'Same names across competing brands',
      'Compensation and equity disclosure on the page or in terms',
    ],
    legitimate_exceptions: [
      'A scientific advisory board whose members publish verifiable work, disclose compensation and equity, and do not convert advice into a commercial medical recommendation in the EU',
      'A disclosed paid testimonial that makes no health claim and reports no individual medical recommendation',
    ],
    primary_references: [
      { label: 'Regulation (EC) No 1924/2006, Article 12(c)', url: 'https://eur-lex.europa.eu/eli/reg/1924/2006/oj' },
      { label: '16 CFR Part 255 — FTC Endorsement Guides', url: 'https://www.ecfr.gov/current/title-16/chapter-I/subchapter-B/part-255' },
      { label: 'FTC Endorsement Guides Q&A', url: 'https://www.ftc.gov/business-guidance/resources/ftcs-endorsement-guides-what-people-are-asking' },
      { label: 'PubMed', url: 'https://pubmed.ncbi.nlm.nih.gov/' },
    ],
    status: 'published',
    version: '1.0.0',
  },
  {
    id: 'AP-M25',
    pillar: 'P4',
    title: 'Unverified "Dry Liposomal" Powders Without Vesicle Characterization (TEM/DLS/EE%)',
    canonical_url: 'https://actaprobata.org/specs/ap-m25/',
    summary:
      'Phospholipids mixed dry with an active do not form vesicles; a liposomal claim is verifiable only with a Z-average diameter, a PDI below 0.30, a zeta potential, a bilayer image by cryo-TEM and an encapsulation efficiency measured against the free fraction.',
    verification_signals: [
      'Hydrodynamic diameter (Z-average, nm) and polydispersity index (PDI below 0.30) by dynamic light scattering after reconstitution in the stated medium',
      'Zeta potential (mV) with the dispersion medium, pH and ionic strength',
      'Bilayer morphology by cryo-TEM or negative-stain TEM with a scale bar',
      'Encapsulation efficiency (EE%) separating the free fraction from the encapsulated fraction by ultrafiltration or dialysis',
      'Cryoprotectant named (trehalose, sucrose) with its share of the dried powder',
    ],
    legitimate_exceptions: [
      'Proliposomes: dry powders of phospholipids and cryoprotectants that self-assemble into vesicles, verified by DLS and cryo-TEM after hydration in simulated gastric and intestinal fluid',
      'Phytosomes and documented lipid dispersions characterised by a human pharmacokinetic crossover against the unformulated form',
    ],
    primary_references: [
      { label: 'FDA guidance — Liposome Drug Products', url: 'https://www.fda.gov/media/70837/download' },
      { label: 'ISO 22412:2017 — Dynamic light scattering (DLS)', url: 'https://www.iso.org/standard/65410.html' },
      { label: 'European Pharmacopoeia (EDQM)', url: 'https://www.edqm.eu/en/european-pharmacopoeia' },
      { label: 'PubMed', url: 'https://pubmed.ncbi.nlm.nih.gov/' },
    ],
    status: 'published',
    version: '1.0.0',
  },
  {
    id: 'AP-M26',
    pillar: 'P4',
    title: 'Sublingual Molecular-Weight Barrier (>500 Da) & Gummy Thermal/Water-Activity Degradation',
    canonical_url: 'https://actaprobata.org/specs/ap-m26/',
    summary:
      'Passive diffusion across the sublingual mucosa requires a small molecule below 500 Da, a log P of 1 to 3 and a residence time of 1 to 3 minutes, while a gummy cooked at 95 to 115 °C at a water activity of 0.50 to 0.70 degrades thermolabile actives and caps the mass per piece.',
    verification_signals: [
      'Molar mass and log P of the declared active against the 500 Da and log P 1 to 3 window',
      'Declared dose compared with the sublingual dose used in a published human pharmacokinetic study',
      'Process temperatures stated for the matrix (95 to 115 °C cooking, 70 to 85 °C depositing)',
      'Water activity (0.50 to 0.70) and end-of-shelf-life assay of the thermolabile active',
      'Active mass per gummy against the pectin or gelatine matrix mass',
    ],
    legitimate_exceptions: [
      'Sublingual formats for small molecules below 500 Da at high unit dose (vitamin B12, melatonin) with a human pharmacokinetic reference',
      'Chewable or gummy formats for thermostable actives at low dose (vitamin D3, zinc) with an end-of-dated-period assay proving the label titre',
    ],
    primary_references: [
      { label: 'EMA scientific guidelines', url: 'https://www.ema.europa.eu/en/human-regulatory-overview/research-development/scientific-guidelines' },
      { label: 'European Pharmacopoeia (EDQM)', url: 'https://www.edqm.eu/en/european-pharmacopoeia' },
      { label: 'PubMed', url: 'https://pubmed.ncbi.nlm.nih.gov/' },
    ],
    status: 'published',
    version: '1.0.0',
  },
  {
    id: 'AP-M27',
    pillar: 'P4',
    title: 'Fasted Malabsorption of Poorly Water-Soluble Lipophilic Actives (BCS Class II/IV & INFOGEST)',
    canonical_url: 'https://actaprobata.org/specs/ap-m27/',
    summary:
      'Highly lipophilic actives (log P above 5) are practically insoluble in fasted intestinal fluid; micellar solubilisation depends on the postprandial bile salts, phospholipids and pancreatic lipase reproduced in FeSSIF and is measured in the INFOGEST 2.0 static digestion protocol.',
    verification_signals: [
      'log P and aqueous solubility in fasted-state simulated intestinal fluid at pH 6.5',
      'Micellar bioaccessibility measured in FaSSIF and FeSSIF and reported as two separate figures',
      'Posology instruction: taken with or without a meal containing lipids',
      'Presence of a self-emulsifying lipid system with an INFOGEST fasted bioaccessibility value',
      'Human pharmacokinetic crossover in the fasted state where a fasted claim is made',
    ],
    legitimate_exceptions: [
      'Self-emulsifying and self-microemulsifying systems (SEDDS, SMEDDS) and lipo-micellar solid dispersions showing fasted micellar bioaccessibility by INFOGEST and ideally a fasted human pharmacokinetic crossover',
      'Conventional formulas whose label states a posology taken with a meal containing lipids',
    ],
    primary_references: [
      { label: 'Brodkorb et al. 2019 — INFOGEST 2.0, Nature Protocols 14:991–1014', url: 'https://doi.org/10.1038/s41596-019-0128-8' },
      { label: 'European Pharmacopoeia (EDQM)', url: 'https://www.edqm.eu/en/european-pharmacopoeia' },
      { label: 'PubMed', url: 'https://pubmed.ncbi.nlm.nih.gov/' },
    ],
    status: 'published',
    version: '1.0.0',
  },
  {
    id: 'AP-M28',
    pillar: 'P4',
    title: 'Solid-State Chemical Incompatibilities (Micro-pH, Hygroscopicity, Redox & Maillard)',
    canonical_url: 'https://actaprobata.org/specs/ap-m28/',
    summary:
      'A dry blend is not chemically inert: an acidic or alkaline micro-environment hydrolyses labile precursors, hygroscopic salts raise water activity, reducing sugars react with amines by Maillard and free minerals catalyse oxidation of ascorbic acid and polyphenols.',
    verification_signals: [
      'Micro-pH of the blend measured on a suspension and the salt forms that set it',
      'Water activity and loss on drying of the finished powder, and the hygroscopicity of each salt',
      'Ascorbic acid, NAD+ precursors, methylcobalamin, 5-MTHF or B vitamins declared in the same capsule',
      'Reducing sugar in the formula or the excipient list together with an amine or an amino acid',
      'Stability protocol from T0 to M+12 or M+24 with the assay of both members of the pair',
    ],
    legitimate_exceptions: [
      'Documented barrier strategies: low-moisture HPMC capsules (loss on drying 1.5 to 2.5%), micro-encapsulation, buffered neutral forms (calcium ascorbate), chelated minerals, a 4A desiccant and stability data from T0 to M+12',
      'Two actives with a documented incompatibility packed in separate blisters or sachets rather than in one capsule',
    ],
    primary_references: [
      { label: 'ICH Q1A(R2) — Stability Testing of New Drug Substances and Products', url: 'https://database.ich.org/sites/default/files/Q1A%28R2%29%20Guideline.pdf' },
      { label: 'ICH Q3C residual solvents', url: 'https://www.ich.org/page/quality-guidelines' },
      { label: 'European Pharmacopoeia (EDQM)', url: 'https://www.edqm.eu/en/european-pharmacopoeia' },
    ],
    status: 'published',
    version: '1.0.0',
  },
  {
    id: 'AP-M29',
    pillar: 'P4',
    title: 'Probiotic Viability Claims ("CFU at Time of Manufacture") & Missing Strain Designations',
    canonical_url: 'https://actaprobata.org/specs/ap-m29/',
    summary:
      'Viable counts of probiotic bacteria decline logarithmically with water activity, temperature and oxygen; a count stated at time of manufacture can fall below the studied dose before expiry, and a genus and species without a strain designation does not identify the strain the evidence tested.',
    verification_signals: [
      'Count basis printed on the label: at time of manufacture against guaranteed through the expiry date',
      'Three-part taxonomy designation (genus, species, strain) and the strain-specific clinical reference',
      'Counting method: plate count CFU against flow cytometry AFU under ISO 19344 | IDF 232',
      'Storage condition on the pack and the declared loss over the shelf life',
      'Reference standard cited: USP <64>, FAO/WHO and ISAPP guidance',
    ],
    legitimate_exceptions: [
      'Technological overage at manufacture where it exists to guarantee the labelled count at the end of the shelf life, supported by stability data',
      'Inactivated postbiotics labelled explicitly in inactivated cells (TFU or non-viable cell count) and not as live probiotics',
    ],
    primary_references: [
      { label: 'USP <64> Probiotic Tests', url: 'https://doi.usp.org/USPNF/USPNF_M11076_03_01.html' },
      { label: 'ISO 19344 | IDF 232 — Lactic acid bacteria by flow cytometry', url: 'https://www.iso.org/standard/64658.html' },
      { label: 'International Scientific Association for Probiotics and Prebiotics (ISAPP)', url: 'https://isappscience.org/' },
      { label: 'FAO / WHO', url: 'https://www.fao.org/' },
    ],
    status: 'published',
    version: '1.0.0',
  },
  {
    id: 'AP-M30',
    pillar: 'P4',
    title: 'Unreported Lipid Oxidation in Omega-3 & Marine Oils (PV, p-AV & TOTOX)',
    canonical_url: 'https://actaprobata.org/specs/ap-m30/',
    summary:
      'TOTOX equals twice the peroxide value plus the p-anisidine value; the GOED Voluntary Monograph sets maxima of 5.0 meq/kg for PV, 20.0 for p-AV and 26.0 for TOTOX, and the p-anisidine test is analytically invalid on flavoured and naturally pigmented oils.',
    verification_signals: [
      'Peroxide value in meq O2/kg with the method named (AOCS Cd 8b-90, Ph. Eur. 2.5.5)',
      'p-Anisidine value with the method named (AOCS Cd 18-90, Ph. Eur. 2.5.36) on the same sample and timepoint',
      'TOTOX computed as 2 x PV + p-AV and compared with the maxima separately',
      'Flavour or pigment declared on the label (lemon, orange, rosemary, krill, salmon, astaxanthin)',
      'Batch and analysis date on the certificate against the dated period',
    ],
    legitimate_exceptions: [
      'Flavoured or naturally pigmented oils: oxidation controlled on the base oil before flavouring or colouring, or by PV with headspace volatile analysis by gas chromatography',
      'An oil whose European Pharmacopoeia monograph sets a different limit, where the report cites the monograph it applies',
    ],
    primary_references: [
      { label: 'GOED Voluntary Monograph', url: 'https://goedomega3.com/goed-monograph' },
      { label: 'GOED Technical Guidance Documents', url: 'https://goedomega3.com/storage/app/media/technical%20reports/Technical%20Guidance%20Documents/TGD%202026%2007%2016.pdf' },
      { label: 'European Pharmacopoeia (EDQM)', url: 'https://www.edqm.eu/en/european-pharmacopoeia' },
      { label: 'AOCS official methods', url: 'https://www.aocs.org/' },
    ],
    status: 'published',
    version: '1.0.0',
  },
  {
    id: 'AP-M31',
    pillar: 'P4',
    title: 'High-WVTR Packaging, Multi-Layer "Kraft" Greenwashing & 40 °C Supply-Chain Thermal Abuse',
    canonical_url: 'https://actaprobata.org/specs/ap-m31/',
    summary:
      'Water vapour transmission rate at 38 °C and 90% RH separates an aluminium or glass barrier (WVTR near zero) from a bare PLA film (10 to 100 g/m2/day), and a multilayer kraft laminate is not recyclable in the paper stream under Regulation (EU) 2025/40.',
    verification_signals: [
      'Material of the primary container and its WVTR in g/m2/day at 38 °C and 90% RH with the test standard',
      'Layer structure of a laminated sachet and its recyclability under the PPWR design-for-recycling criteria',
      'Desiccant present and its capacity against WVTR times surface area times shelf life',
      'Climatic zone of the label storage condition under ICH Q1A(R2) (25 °C / 60% RH Zone II, 30 °C / 75% RH Zone IVb, accelerated 40 °C / 75% RH)',
      'Recycled content, mono-material construction and separable label or closure',
    ],
    legitimate_exceptions: [
      'Recyclable mono-material high barrier: amber glass or a mono-aluminium tube or cartridge with a separable label, reconciling WVTR near zero with the 2030 PPWR thresholds',
      'A multilayer laminate that names its barrier layer, reports its WVTR and states the take-back or energy-recovery route it relies on instead of claiming paper recyclability',
    ],
    primary_references: [
      { label: 'Regulation (EU) 2025/40 — Packaging and Packaging Waste Regulation', url: 'https://eur-lex.europa.eu/eli/reg/2025/40/oj' },
      { label: 'ICH Q1A(R2) — Stability Testing of New Drug Substances and Products', url: 'https://database.ich.org/sites/default/files/Q1A%28R2%29%20Guideline.pdf' },
      { label: 'European Pharmacopoeia (EDQM)', url: 'https://www.edqm.eu/en/european-pharmacopoeia' },
    ],
    status: 'published',
    version: '1.0.0',
  },
  {
    id: 'AP-M32',
    pillar: 'P4',
    title: 'UV Photodegradation in Clear Containers & Missing Real-Time Stability (T0 vs. M+12/M+24)',
    canonical_url: 'https://actaprobata.org/specs/ap-m32/',
    summary:
      'ICH Q1B requires a cumulative exposure of at least 1.2 million lux hours of visible light and at least 200 Wh/m2 of near-UV energy; a single release assay at T0 does not show that a photolabile active stays within specification at 12 or 24 months.',
    verification_signals: [
      'Container colour and light transmission, and whether an opaque secondary carton is supplied',
      'ICH Q1B exposure values in lux hours and Wh/m2 with the dark control result',
      'Stability protocol with timepoints (T0, M+3, M+6, M+12, M+24), temperature and relative humidity under ICH Q1A(R2)',
      'Photolabile actives declared: riboflavin, retinol, vitamin D3, 5-MTHF, carotenoids, ubiquinol, MK-7',
      'Isomer ratio measured after light exposure (all-trans MK-7 against cis forms)',
    ],
    legitimate_exceptions: [
      'A clear container protected by an opaque secondary carton kept until use, with ICH Q1B data on the packaged form',
      'Inorganic mineral powders shown photostable under ICH Q1B conditions with a real-time stability file',
    ],
    primary_references: [
      { label: 'ICH Q1B — Photostability Testing of New Drug Substances and Products', url: 'https://ich.org/guidelines/q1b/' },
      { label: 'ICH Q1A(R2) — Stability Testing of New Drug Substances and Products', url: 'https://database.ich.org/sites/default/files/Q1A%28R2%29%20Guideline.pdf' },
      { label: 'European Pharmacopoeia (EDQM)', url: 'https://www.edqm.eu/en/european-pharmacopoeia' },
    ],
    status: 'published',
    version: '1.0.0',
  },
  {
    id: 'AP-M33',
    pillar: 'P5',
    title: 'Cross-Border Regulatory Arbitrage (Unauthorized EU Novel Foods & US Claims Served to EU Buyers)',
    canonical_url: 'https://actaprobata.org/specs/ap-m33/',
    summary:
      'Regulation (EU) 2015/2283 and the Union list of Implementing Regulation (EU) 2017/2470 fix which novel foods may be sold in the Union; a .com storefront serving EU residents is judged on the law of the destination.',
    verification_signals: [
      'Novel food status of each ingredient checked in the Union list of Implementing Regulation (EU) 2017/2470',
      'Authorised maximum level per day and the conditions of use printed next to the ingredient',
      'Five-year data protection window and the submission date (Article 26), for example beta-NMN under (EU) 2026/2732',
      'Shipping destination and currency: a .com storefront selling into the Union carries the Union rule',
      'Claim wording served to the Union buyer checked against Regulation (EC) No 1924/2006',
    ],
    legitimate_exceptions: [
      'Legitimate regulatory localisation: distinct storefronts, formulas, doses and claim sets per market, each conforming to the law of the market it serves',
      'An ingredient with a traditional food history outside the Union assessed as a notification to a national competent authority, with the published letter',
    ],
    primary_references: [
      { label: 'Regulation (EU) 2015/2283 on novel foods', url: 'https://eur-lex.europa.eu/eli/reg/2015/2283/oj' },
      { label: 'Implementing Regulation (EU) 2017/2470 — Union list', url: 'https://eur-lex.europa.eu/eli/reg_impl/2017/2470/oj' },
      { label: 'Commission Implementing Regulation (EU) 2026/2732', url: 'https://eur-lex.europa.eu/eli/reg_impl/2026/2732/oj' },
      { label: 'EU novel food limits dossier (xix.maison)', url: 'https://xix.maison/en/dossiers/eu-novel-food-limits' },
    ],
    status: 'published',
    version: '1.0.0',
  },
  {
    id: 'AP-M34',
    pillar: 'P5',
    title: '"FDA-Registered Facility" Illusions, Warehouse GMP Claims & Self-Notification Loopholes (DSHEA NDI / Japan FFC)',
    canonical_url: 'https://actaprobata.org/specs/ap-m34/',
    summary:
      'A facility registration number is an administrative entry under 21 CFR Part 1 Subpart H, not a product approval; cGMP under 21 CFR Part 111, an NDIN under 21 U.S.C. 350b and the Japanese FFC notification are four different instruments.',
    verification_signals: [
      'Registration number presented as FDA approval: registration is mandatory and implies no evaluation of the product',
      'Scope of the GMP certificate: manufacturing facility under 21 CFR Part 111 against a warehouse or distribution certificate',
      'US new dietary ingredient: NDIN acknowledgement available or absent, against a self-affirmed GRAS statement for conventional food',
      'Japan: notification number under the Foods with Function Claims system, distinct from an approved FOSHU product',
      'Name and address of the manufacturing site on the certificate matching the site named in the registration',
    ],
    legitimate_exceptions: [
      'Independent third-party cGMP audits (NSF/ANSI 455-2, USP, FSSC 22000) tied to the actual manufacturing site, with a validity date',
      'A publicly verifiable NDIN acknowledgement or a FOSHU approval cited with its reference number',
    ],
    primary_references: [
      { label: '21 CFR Part 1, Subpart H — facility registration', url: 'https://www.ecfr.gov/current/title-21/chapter-I/subchapter-A/part-1/subpart-H' },
      { label: '21 CFR Part 111 — cGMP for dietary supplements', url: 'https://www.ecfr.gov/current/title-21/chapter-I/subchapter-B/part-111' },
      { label: '21 U.S.C. 350b — new dietary ingredient notification', url: 'https://www.ecfr.gov/current/title-21/chapter-I/subchapter-B/part-190' },
      { label: 'Japan Consumer Affairs Agency — Foods with Function Claims', url: 'https://www.caa.go.jp/policies/policy/food_labeling/foods_with_function_claims/index.html' },
    ],
    status: 'published',
    version: '1.0.0',
  },
  {
    id: 'AP-M35',
    pillar: 'P5',
    title: 'Silent Multi-Bottle Upper-Limit (UL) Accumulation & the "% NRV" Paradox',
    canonical_url: 'https://actaprobata.org/specs/ap-m35/',
    summary:
      'The EU NRV is a labelling reference, the EFSA UL a toxicological ceiling for all sources, and national limits statutory maxima or recommendations; a percentage of NRV cannot be read as a safety margin.',
    verification_signals: [
      'Cumulative daily intake across every product of a stack, nutrient by nutrient',
      'Percentage of EU NRV printed on the label compared with the EFSA tolerated upper intake level',
      'National limit of the jurisdiction of sale and its legal status: binding maximum or recommendation',
      'Dose per serving multiplied by the number of servings taken per day',
      'Vitamins and minerals declared in several products at once (multivitamin, B complex, immunity, magnesium)',
    ],
    legitimate_exceptions: [
      'A stack kept below the EFSA UL is consistent with the toxicological ceiling, though it says nothing about adequacy',
      'A national recommendation exceeded where it is non-binding is recorded as a reading, not as a breach',
    ],
    primary_references: [
      { label: 'Directive 2002/46/EC — food supplements', url: 'https://eur-lex.europa.eu/eli/dir/2002/46/oj' },
      { label: 'Regulation (EU) No 1169/2011 — NRV Annex XIII', url: 'https://eur-lex.europa.eu/eli/reg/2011/1169/oj' },
      { label: 'EFSA tolerable upper intake levels', url: 'https://www.efsa.europa.eu/en/topics/topic/tolerable-upper-intake-levels' },
      { label: 'EU vitamin and mineral limit checker (xix.maison)', url: 'https://xix.maison/en/tools/eu-vitamin-mineral-limit-checker' },
    ],
    status: 'published',
    version: '1.0.0',
  },
  {
    id: 'AP-M36',
    pillar: 'P5',
    title: 'The "Zero Side Effects" Fallacy, CYP450/P-gp Interactions & Restricted Botanicals (EU Annex III)',
    canonical_url: 'https://actaprobata.org/specs/ap-m36/',
    summary:
      'Regulation (EC) No 1925/2006 Article 8 allows the Union to restrict or prohibit a substance added to food; Annex III Part A, Part B and Part C record the prohibitions, the restrictions and the substances under scrutiny.',
    verification_signals: [
      'Substance listed in Annex III Part A (prohibited), Part B (restricted with conditions) or Part C (under scrutiny)',
      'Monacolins from red yeast rice: prohibited by Commission Regulation (EU) 2026/2677, applicable 29 December 2026',
      'Green tea catechins: EGCG below 800 mg per day with the mandatory warnings of Regulation (EU) 2022/2340',
      'Hydroxyanthracene derivatives: Regulation (EU) 2021/468 and the litigation that followed',
      'Documented interaction class: vitamin K with vitamin K antagonists, serotonergic actives with SSRIs, divalent cations with levothyroxine',
    ],
    legitimate_exceptions: [
      'Explicit contraindication and interaction warnings printed on the label, with the concomitant medication named',
      'Deliberate exclusion of actives under a national alert or an Annex III restriction',
    ],
    primary_references: [
      { label: 'Regulation (EC) No 1925/2006, Article 8 and Annex III', url: 'https://eur-lex.europa.eu/eli/reg/1925/2006/oj' },
      { label: 'Commission Regulation (EU) 2026/2677 — monacolins', url: 'https://eur-lex.europa.eu/eli/reg/2026/2677/oj' },
      { label: 'Commission Regulation (EU) 2022/2340 — green tea catechins', url: 'https://eur-lex.europa.eu/eli/reg/2022/2340/oj' },
      { label: 'ANSES — nutrivigilance', url: 'https://www.anses.fr/en' },
    ],
    status: 'published',
    version: '1.0.0',
  },
  {
    id: 'AP-M37',
    pillar: 'P5',
    title: 'Unauthorized Medical Claims, "On-Hold" Botanical Claims & Split-Post Influencer Laundering',
    canonical_url: 'https://actaprobata.org/specs/ap-m37/',
    summary:
      'Regulation (EC) No 1924/2006 Article 10 permits a health claim only if it is authorised in the Union list; a claim that attributes the prevention or treatment of a disease to a food is a medicinal claim under Directive 2001/83/EC.',
    verification_signals: [
      'Claim wording compared with the authorised Union list and its conditions of use',
      'Disease term in the claim (prevention, treatment, cure) read against Regulation (EU) No 1169/2011 Article 7(3)',
      'Botanical claim cited without a Union authorisation: on-hold status since 2010 to 2012 and national practice',
      'Wording of testimonials, review quotes and paid posts placed on the same page or linked from it',
      'United Kingdom: claim checked in the GB NHC Register and against the CAP Code section 15',
    ],
    legitimate_exceptions: [
      'Authorised claims under Article 13(1) or 14 used with the quantitative condition, for example 15% of the NRV',
      'Structure and function statements under 21 CFR 101.93 confined to a United States storefront and to its disclaimer',
    ],
    primary_references: [
      { label: 'Regulation (EC) No 1924/2006, Article 10', url: 'https://eur-lex.europa.eu/eli/reg/1924/2006/oj' },
      { label: 'Regulation (EU) No 1169/2011, Article 7', url: 'https://eur-lex.europa.eu/eli/reg/2011/1169/oj' },
      { label: 'Directive 2001/83/EC — medicinal products', url: 'https://eur-lex.europa.eu/eli/dir/2001/83/oj' },
      { label: 'CAP Code — non-broadcast, section 15', url: 'https://www.asa.org.uk/codes-and-rulings/advertising-codes/non-broadcast-code.html' },
    ],
    status: 'published',
    version: '1.0.0',
  },
  {
    id: 'AP-M38',
    pillar: 'P6',
    title: 'Manufactured Authority: Unpatented "™" Complexes, Origin Halos & the "Pharmacy Halo"',
    canonical_url: 'https://actaprobata.org/specs/ap-m38/',
    summary:
      'A trademark on a blend name is a sign of origin, not a technical protection; a geographic halo and a pharmacy shelf are distribution facts, not evidence of an authorised claim or of a clinical dossier.',
    verification_signals: [
      'Name followed by a trademark sign against a patent number in a register (EPO, USPTO, WIPO)',
      'Ingredient origin stated on the front of the pack compared with the origin of the primary ingredient',
      'Implementing Regulation (EU) 2018/775 declaration where the primary ingredient comes from elsewhere',
      'Swissness criteria: 80% of the weight of the raw materials available in Switzerland and a substantial processing step there',
      'Product sold only through a pharmacy or parapharmacy channel, with no marketing authorisation number',
    ],
    legitimate_exceptions: [
      'A patented ingredient under licence, cited with verifiable patent numbers and the licensor name',
      'Domestic manufacturing disclosed under Implementing Regulation (EU) 2018/775 or the Swiss rules on origin',
    ],
    primary_references: [
      { label: 'Implementing Regulation (EU) 2018/775 — origin of primary ingredient', url: 'https://eur-lex.europa.eu/eli/reg_impl/2018/775/oj' },
      { label: 'Federal Act on the Protection of Trade Marks and Indications of Source (Swissness)', url: 'https://www.fedlex.admin.ch/eli/cc/1993/274_274_274/de' },
      { label: 'European Patent Register (EPO)', url: 'https://www.epo.org/' },
      { label: 'WIPO PATENTSCOPE', url: 'https://patentscope.wipo.int/' },
    ],
    status: 'published',
    version: '1.0.0',
  },
  {
    id: 'AP-M39',
    pillar: 'P6',
    title: 'Pay-to-Play Media Badges ("As Seen In"), Licensed Awards & Undisclosed Affiliate Rankings',
    canonical_url: 'https://actaprobata.org/specs/ap-m39/',
    summary:
      'A press badge, a trophy and a ranking are three commercial products; Directive 2005/29/EC Annex I point 11 prohibits a paid editorial placement presented as editorial content.',
    verification_signals: [
      'Press logo displayed without a link to the article that mentions the product',
      'Award described as an annual programme with an entry fee or a licence agreement',
      'Ranking site whose links carry affiliate parameters and whose methodology is not published',
      'Disclosure of the material connection carried at the point where the endorsement is read',
      'Journalistic or broadcast coverage read against paid placement in the same outlet',
    ],
    legitimate_exceptions: [
      'Independent editorial coverage that no payment contributed to, with the article accessible',
      'A comparison disclosing its affiliate model and its objective criteria before the ranking',
      'Independent testing bodies with no affiliate revenue',
    ],
    primary_references: [
      { label: 'Directive 2005/29/EC, Annex I point 11', url: 'https://eur-lex.europa.eu/eli/dir/2005/29/oj' },
      { label: '16 CFR Part 255 — FTC Endorsement Guides', url: 'https://www.ecfr.gov/current/title-16/chapter-I/subchapter-B/part-255' },
      { label: 'CAP Code — non-broadcast, section 2', url: 'https://www.asa.org.uk/codes-and-rulings/advertising-codes/non-broadcast-code.html' },
    ],
    status: 'published',
    version: '1.0.0',
  },
  {
    id: 'AP-M40',
    pillar: 'P6',
    title: 'Review Ecosystem Distortion (Day-7 Solicitation, Incentivized Reviews, AI Generation & Selective Suppression)',
    canonical_url: 'https://actaprobata.org/specs/ap-m40/',
    summary:
      'A review solicited on day seven measures delivery and expectation, not the physiological effect of an active that requires four to twelve weeks; Directive (EU) 2019/2161 and 16 CFR Part 465 regulate verification, fabrication and suppression.',
    verification_signals: [
      'Delay between purchase and the review request, compared with the duration of the trial cited for the active',
      'Incentive offered in exchange for a review, and its disclosure',
      'Verification statement: how the seller confirms that the review comes from a buyer',
      'Distribution of ratings and absence of low ratings relative to the volume sold',
      'Wording typical of a generated review and the absence of the verification process required by law',
    ],
    legitimate_exceptions: [
      'Solicitation after a complete cycle of at least 60 to 90 days, tied to a verified purchase',
      'Publication of every non-abusive review, with free samples disclosed',
    ],
    primary_references: [
      { label: 'Directive (EU) 2019/2161 — Omnibus, Annex I points 23b and 23c', url: 'https://eur-lex.europa.eu/eli/dir/2019/2161/oj' },
      { label: '16 CFR Part 465 — Rule on the Use of Consumer Reviews and Testimonials', url: 'https://www.ecfr.gov/current/title-16/chapter-I/subchapter-D/part-465' },
      { label: 'Federal Trade Commission', url: 'https://www.ftc.gov/' },
    ],
    status: 'published',
    version: '1.0.0',
  },
  {
    id: 'AP-M41',
    pillar: 'P6',
    title: 'Subscription Lock-In Dark Patterns, Asymmetric Cancellation & True 90-Day Clinical-Dose Cost',
    canonical_url: 'https://actaprobata.org/specs/ap-m41/',
    summary:
      'An engagement hidden behind a monthly headline price, a pre-ticked box and a cancellation path that requires a telephone call are distinct practices; Directive 2011/83/EU and national laws on three-click termination address the last.',
    verification_signals: [
      'Total price of the cycle alongside the monthly figure, and the number of cycles committed',
      'Pre-ticked box or default enrolment to the subscription',
      'Symmetry of the path: the number of steps to subscribe against the number of steps to cancel or pause',
      'Cost per day computed on a half dose that sits below the clinical dose',
      'Termination rules of the jurisdiction of sale: three-click termination, cancellation button, subscription contract rules',
    ],
    legitimate_exceptions: [
      'A multi-month supply cycle presented transparently: total cycle price, billing periodicity and a one-click pause or termination stated before payment',
      'A 90-day cycle aligned with a biological observation window or with a freshness constraint, disclosed as such',
    ],
    primary_references: [
      { label: 'Directive 2011/83/EU — consumer rights', url: 'https://eur-lex.europa.eu/eli/dir/2011/83/oj' },
      { label: 'Code de la consommation, article L215-1-1 (termination in three clicks)', url: 'https://legifrance.gouv.fr/codes/article_lc/LEGIARTI000046190107' },
      { label: 'BGB, section 312k — cancellation button', url: 'https://www.gesetze-im-internet.de/bgb/__312k.html' },
      { label: 'Digital Markets, Competition and Consumers Act 2024', url: 'https://www.legislation.gov.uk/ukpga/2024/13/contents' },
    ],
    status: 'published',
    version: '1.0.0',
  },
  {
    id: 'AP-M42',
    pillar: 'P6',
    title: 'Narrative Pricing, Reference-Price Inflation (Omnibus 30-Day Rule), Permanent Discounts & Covert Shrinkflation',
    canonical_url: 'https://actaprobata.org/specs/ap-m42/',
    summary:
      'Directive 98/6/EC Article 6a requires any announced price reduction to state the lowest price practised in the preceding thirty days at least, which makes a permanent struck-through reference price a measurable breach.',
    verification_signals: [
      'Announced reduction compared with the lowest price of the previous thirty days',
      'Permanent influencer code that sets the real selling price while a reference price stays struck through',
      'Countdown or stock counter reset on page reload',
      'Number of capsules, mass per capsule or active form changed without a visible notice',
      'Price per gram of active across the declared serving size, tracked across catalogue versions',
    ],
    legitimate_exceptions: [
      'Numbered-batch limits verifiable in the order system',
      'A seasonal promotion measured against the actual thirty-day prior price',
      'A reformulation recorded in a public version history with the date and the previous composition',
    ],
    primary_references: [
      { label: 'Directive 98/6/EC, Article 6a — price reduction notice', url: 'https://eur-lex.europa.eu/eli/dir/1998/6/oj' },
      { label: 'Directive (EU) 2019/2161 — Omnibus', url: 'https://eur-lex.europa.eu/eli/dir/2019/2161/oj' },
      { label: 'Directive 2005/29/EC — unfair commercial practices', url: 'https://eur-lex.europa.eu/eli/dir/2005/29/oj' },
    ],
    status: 'published',
    version: '1.0.0',
  },
];

/** Declarative map of the 42 canonical identifiers: published specifications and scheduled ones. */
export function buildTaxonomyMap() {
  const published = new Map(SPECIFICATIONS.map((spec) => [spec.id, spec]));
  const entries = [];
  for (const pillar of PILLARS) {
    for (const id of pillar.published) {
      const spec = published.get(id);
      entries.push({
        id,
        pillar: pillar.id,
        status: 'published',
        title: spec ? spec.title : null,
        url: spec ? spec.canonical_url : null,
      });
    }
    for (const id of pillar.scheduled) {
      entries.push({ id, pillar: pillar.id, status: 'scheduled', title: null, url: null });
    }
  }
  return entries.sort((a, b) => a.id.localeCompare(b.id));
}

export const OPENCOA_STANDARD = {
  name: 'OpenCOA',
  version: '1.0.0',
  release_archived: '1.0.0',
  validator_patch: '1.0.1',
  next_minor: '1.1.0',
  versioning_note:
    'OpenCOA v1.0.0 is the archived release (DOI 10.5281/zenodo.25690121). The v1.0.1 patch updates the validator and the rules without changing a conforming document: left-censored results encoded as null with qualifier <LOQ, exposure E = LOQ x serving, accreditation scope fields. v1.1.0 is the next minor release and will add the Ed25519 signature and the .well-known/opencoa.json discovery document.',
  version_history: [
    {
      version: '1.0.0',
      status: 'Archived release',
      date: '2026-12-27',
      doi: '10.5281/zenodo.25690121',
      note: 'Specification, JSON Schema Draft 2020-12, generic example and validator; Zenodo record 25690121.',
    },
    {
      version: '1.0.1',
      status: 'Retro-compatible validator and rule patch',
      date: '2026-12-27',
      doi: null,
      note: 'Nine validation rules; <LOQ encoded as null with qualifier; E = LOQ x serving against the AP-M05 benchmarks; accreditation scope fields. No field name or type of a conforming document changes.',
    },
    {
      version: '1.1.0',
      status: 'Next minor release (planned)',
      date: null,
      doi: null,
      note: 'Ed25519 signature of the schema and the .well-known/opencoa.json discovery document.',
    },
  ],
  canonical_url: 'https://actaprobata.org/standards/opencoa/',
  charter_url: 'https://actaprobata.org/charter/',
  schema_url: 'https://actaprobata.org/schemas/opencoa-v1.0.schema.json',
  example_url: 'https://actaprobata.org/schemas/opencoa-v1.0.example.json',
  schema_dialect: 'https://json-schema.org/draft/2020-12/schema',
  license: LICENSE_URL,
  doi: '10.5281/zenodo.25690121',
  concept_doi: '10.5281/zenodo.25690120',
  zenodo_url: 'https://zenodo.org/records/25690121',
  repository_url: 'https://github.com/Acta-Probata/opencoa',
  validation_rule_count: 10,
  validation_rule_statement:
    'Ten deterministic rules: one JSON syntax check (validateOpenCoaText) and nine document checks in validateOpenCoa (required, scope, assay, loq, censored, exposure, accreditation, sha256, cas_rn). The censored and exposure rules were added by the v1.0.1 patch; the v1.0.0 release had six document checks.',
  validation_rules: [
    {
      id: 'syntax',
      label: 'JSON syntax',
      status_on_failure: 'FAIL',
      description: 'The document must parse as JSON.',
    },
    {
      id: 'required',
      label: 'Required fields present and ISO dates parseable',
      status_on_failure: 'FAIL',
      description: 'schema_version, product.batch_number and laboratory.iso_17025_certificate_number are mandatory; a declared date (issued_at, product.manufacture_date, product.expiry_date, laboratory.analysis_date) must be a valid ISO 8601 calendar date.',
    },
    {
      id: 'scope',
      label: 'Scope covers the finished product',
      status_on_failure: 'WARN',
      description: 'scope finished_product covers the assembled lot; raw_material leaves the finished lot unverified.',
    },
    {
      id: 'assay',
      label: 'At least one measured assay',
      status_on_failure: 'WARN',
      description: 'At least one assays entry must declare by_input_only false with a method.',
    },
    {
      id: 'loq',
      label: 'LOQ declared for the four metals',
      status_on_failure: 'WARN',
      description: 'LOQ values are required for lead, cadmium, mercury and arsenic. The generic heuristic (below_loq at or above 0.5 mg/kg) applies only when the daily serving mass is absent.',
    },
    {
      id: 'censored',
      label: 'Left-censored results encoded as null with a qualifier',
      status_on_failure: 'WARN',
      description: "A result below the limit of quantification is encoded as value null with qualifier '<LOQ' and below_loq true; encoding it as numeric zero is flagged because '< LOQ' does not prove zero concentration.",
    },
    {
      id: 'exposure',
      label: 'Daily exposure at the LOQ against the AP-M05 benchmarks',
      status_on_failure: 'WARN',
      description: 'With a daily serving mass in grams, the maximum non-excluded exposure E = LOQ (mg/kg) x serving (g/day) is computed in µg/day and compared with the AP-M05 benchmarks: 0.5 µg/day Prop 65 lead MADL, 5 µg/day USP <2232> lead and cadmium, 15 µg/day inorganic arsenic.',
    },
    {
      id: 'accreditation',
      label: 'Accreditation scope covers the matrix and the method',
      status_on_failure: 'WARN',
      description: "An ISO/IEC 17025 certificate number alone does not prove that the declared matrix and method fall inside the laboratory's accreditation scope; matrix_method_in_scope and accreditation_scope_url are the declared fields.",
    },
    {
      id: 'sha256',
      label: 'SHA-256 format',
      status_on_failure: 'FAIL',
      description: 'When provided, source_integrity.pdf_sha256 must be 64 hexadecimal characters.',
    },
    {
      id: 'cas_rn',
      label: 'CAS RN controls (check digit, duplicate CAS across analytes)',
      status_on_failure: 'FAIL',
      description: 'Every CAS RN must pass the modulo 10 check digit and must not be shared by two distinct analytes.',
    },
  ],
};

export const REGISTRY_SCHEMA = {
  schema_version: '1.2.0',
  status: 'wave_1_open_no_entries',
  name: 'Documented Brands — Documentary Disclosure Profile',
  description:
    'Documentary disclosure profile of the Acta Probata registry: twelve binary fields in three families never merged into one score, each state carrying a dated proof. Verifies published documentary disclosures; does not certify product quality, efficacy, or clinical safety.',
  disclosure_statement: DISCLOSURE_STATEMENT,
  methodology_url: 'https://actaprobata.org/charter/',
  registry_url: 'https://actaprobata.org/registry/',
  pre_publication_notice_days: PROTOCOL.notice_days,
  license: LICENSE_URL,
  updated_at: UPDATED_AT,
  grid_version: REGISTRY_VERSION,
  families: GRID_FAMILIES,
  grid: GRID_FIELDS,
  field_states: FIELD_STATES,
  protocol: PROTOCOL,
  discovery: DISCOVERY,
  entry_schema: {
    brand_slug: { type: 'string', description: 'Stable lowercase identifier of the commercial actor.' },
    jurisdiction: { type: 'string', description: 'ISO 3166-1 alpha-2 country code or EU.' },
    opencoa_conformance: {
      type: 'string',
      enum: ['PASS', 'WARN', 'FAIL', 'not_assessed'],
      description: 'Result of the OpenCOA v1.0 validation on the published certificate.',
    },
    iso_17025_verified: { type: 'boolean', description: 'Certificate number and scope checked against the accrediting body.' },
    assay_verified: { type: 'boolean', description: 'At least one measured assay on the finished lot (AP-M04).' },
    loq_adequate: { type: 'boolean', description: 'Every metal LOQ supports the exposure limit for the declared serving (AP-M05).' },
    citations_audited: { type: 'boolean', description: 'Cited studies classified by design, dose and chemical form (AP-M06).' },
    last_verified_at: { type: 'string', format: 'date-time', description: 'Date of the last verification.' },
    evidence_urls: { type: 'array', items: { type: 'string', format: 'uri' }, description: 'Primary evidence URLs.' },
    right_of_reply_log: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          date: { type: 'string', format: 'date' },
          statement_url: { type: 'string', format: 'uri' },
          summary: { type: 'string' },
        },
      },
      description: 'Chronological record of notices sent and replies received.',
    },
  },
  entries: [],
  brands: [],
};
