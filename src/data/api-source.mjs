/**
 * Single source of truth for the AP-M taxonomy (6 pillars, 42 canonical identifiers,
 * 17 published specifications), published through /api/v1/taxonomy.json and kept aligned
 * with /taxonomy, /pillars/* and /specs/ap-m01 .. ap-m17.
 */

export const LICENSE_URL = 'https://creativecommons.org/licenses/by/4.0/';
export const SITE = 'https://actaprobata.org';
export const API_VERSION = '1.0.0';
export const UPDATED_AT = '2026-12-27';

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
    published: [],
    scheduled: idRange(25, 32),
  },
  {
    id: 'P5',
    name: 'Regulatory & Cross-Border Safety',
    url: 'https://actaprobata.org/pillars/regulatory/',
    route: '/pillars/regulatory/',
    scope: 'Jurisdictional labelling adaptation, novel food status and cross-border safety of ingredients and claims.',
    published: [],
    scheduled: idRange(33, 37),
  },
  {
    id: 'P6',
    name: 'Commercial & Authority Patterns',
    url: 'https://actaprobata.org/pillars/commercial-patterns/',
    route: '/pillars/commercial-patterns/',
    scope: 'Commitment, cancellation and authority-signalling practices around recurring supply and expert endorsement.',
    published: [],
    scheduled: idRange(38, 42),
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
  validation_rules: [
    {
      id: 'syntax',
      label: 'JSON syntax',
      status_on_failure: 'FAIL',
      description: 'The document must parse as JSON.',
    },
    {
      id: 'required',
      label: 'Required fields present',
      status_on_failure: 'FAIL',
      description: 'schema_version, product.batch_number and laboratory.iso_17025_certificate_number are mandatory.',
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
      description: 'LOQ values are required for lead, cadmium, mercury and arsenic; a below_loq entry at or above 0.5 mg/kg is flagged.',
    },
    {
      id: 'sha256',
      label: 'SHA-256 format',
      status_on_failure: 'FAIL',
      description: 'When provided, source_integrity.pdf_sha256 must be 64 hexadecimal characters.',
    },
  ],
};

export const REGISTRY_SCHEMA = {
  schema_version: '1.0.0',
  status: 'pre_launch_schema_only',
  name: 'Public Evidence Ledger',
  description:
    'Public data schema of the future Acta Probata registry. Published ahead of any entry so that any later audit applies a public specification that existed beforehand.',
  methodology_url: 'https://actaprobata.org/charter/',
  pre_publication_notice_days: 7,
  license: LICENSE_URL,
  updated_at: UPDATED_AT,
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
};
