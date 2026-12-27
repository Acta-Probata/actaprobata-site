/**
 * Single source of truth for the AP-M taxonomy, published through /api/v1/taxonomy.json
 * and kept aligned with /taxonomy and /specs/ap-m01 .. ap-m06.
 * The short summaries also feed public/data/ap-taxonomy-v1.0.json.
 */

export const LICENSE_URL = 'https://creativecommons.org/licenses/by/4.0/';
export const SITE = 'https://actaprobata.org';
export const API_VERSION = '1.0.0';
export const UPDATED_AT = '2026-12-27';

export const PILLARS = [
  {
    id: 'P1',
    name: 'Dosing & Stoichiometry',
    scope: 'Mass balance of declared amounts, capsule fill volume, elemental share of named compounds.',
    specifications: ['AP-M01', 'AP-M02', 'AP-M03'],
  },
  {
    id: 'P2',
    name: 'Analytical & COA Integrity',
    scope: 'What a certificate of analysis measures, and the limit of quantification behind a result.',
    specifications: ['AP-M04', 'AP-M05'],
  },
  {
    id: 'P3',
    name: 'Clinical Citation Integrity',
    scope: 'Design, dose and chemical form of the studies cited in support of a formula.',
    specifications: ['AP-M06'],
  },
  {
    id: 'P4',
    name: 'Formulation & Packaging Physics',
    scope: 'WVTR, OTR, photostability and the PPWR framework.',
    specifications: [],
  },
  {
    id: 'P5',
    name: 'Regulatory & Cross-Border Claims',
    scope: 'Jurisdictional labelling adaptation against unauthorised claims and ingredients.',
    specifications: [],
  },
  {
    id: 'P6',
    name: 'Commercial & Subscription Patterns',
    scope: 'Commitment and cancellation practices around recurring supply.',
    specifications: [],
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
];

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
