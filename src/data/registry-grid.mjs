// Public brand registry: the twelve-field documentary grid in three families that are never merged
// into one score, the contradictory protocol J-7 and the discovery convention. Shared by /registry,
// /registry/<slug>, /api/v1/registry.json and /api/v1/brands/<slug>.json.
//
// What the registry is: a verification of published documentary disclosures. What it is not: a
// certification of product quality, efficacy or clinical safety. Nothing here is a score or an opinion:
// each field is a binary documentary state with a dated proof.

export const REGISTRY_VERSION = '1.2.0';
export const UPDATED_AT = '2026-12-27';
export const SITE = 'https://actaprobata.org';

export const FIELD_STATES = ['VERIFIED', 'NOT_DISCLOSED', 'NOT_APPLICABLE'];

export const DISCLOSURE_STATEMENT =
  'Acta Probata verifies published documentary disclosures. It does not certify product quality, efficacy, or clinical safety.';

export const GRID_FAMILIES = [
  {
    key: 'analytical_evidence',
    label: 'Analytical Evidence',
    fields: 4,
    note: 'What a laboratory measured on the finished lot, and how verifiable that measurement is. ISO/IEC 17025 attests the competence of the laboratory for its accredited scope; it is never a certification of the product.',
  },
  {
    key: 'label_regulatory',
    label: 'Label & Regulatory Documentation',
    fields: 6,
    note: 'What the label, the discovery manifest and the regulatory mapping disclose. A proprietary blend is a documentary transparency limitation: it is not automatically a non-compliance, and it is not a hazard statement.',
  },
  {
    key: 'commercial_access',
    label: 'Commercial & Access Disclosures',
    fields: 2,
    note: 'How claim provenance, commercial terms and access are disclosed. This family is kept apart from the analytical family and is never merged with it into a single figure.',
  },
];

export const GRID_FIELDS = [
  {
    key: 'finished_product_coa_from_iso17025_lab',
    family: 'analytical_evidence',
    label: 'Finished-product COA from an ISO/IEC 17025 laboratory',
    question:
      'Is a certificate of analysis of the finished lot published, issued by a laboratory accredited to ISO/IEC 17025 for the methods concerned? ISO/IEC 17025 attests the competence of the laboratory for its accredited scope; it is never a certification of the product.',
    ap_codes: ['AP-M04', 'AP-M11'],
    proof: 'certificate number, accredited scope and accrediting body',
  },
  {
    key: 'batch_linked_public_access',
    family: 'analytical_evidence',
    label: 'Batch-linked public access',
    question: 'Can a buyer link a purchased lot number to that lot certificate, without an account or a request?',
    ap_codes: ['AP-M16', 'AP-M17'],
    proof: 'lot number printed on the pack and the public certificate URL for the same lot',
  },
  {
    key: 'heavy_metals_loq_verifiable',
    family: 'analytical_evidence',
    label: 'Heavy-metal limit of quantification verifiable',
    question:
      'Does the certificate state a limit of quantification per heavy metal, low enough to be meaningful against the reference limits, with the method named?',
    ap_codes: ['AP-M05'],
    proof: 'certificate section with method and limit of quantification',
  },
  {
    key: 'standardized_extract_assay_disclosed',
    family: 'analytical_evidence',
    label: 'Standardised extract assay disclosed',
    question: 'For each botanical extract, is the marker compound and its percentage or mass disclosed, with the assay method?',
    ap_codes: ['AP-M07', 'AP-M12'],
    proof: 'label line with marker percentage and the assay method on the certificate',
  },
  {
    key: 'opencoa_well_known_manifest',
    family: 'label_regulatory',
    label: 'OpenCOA discovery manifest',
    question: 'Does the brand publish a /.well-known/opencoa.json manifest listing its certificates with a sha256?',
    ap_codes: ['AP-M16'],
    proof: 'manifest URL and schema version',
  },
  {
    key: 'full_quantitative_ingredient_disclosure',
    family: 'label_regulatory',
    label: 'Full quantitative ingredient disclosure',
    question:
      'Is every active ingredient declared with its own quantity, with no proprietary blend total? A proprietary blend is a documentary transparency limitation; it is not automatically a non-compliance and it is not a hazard statement.',
    ap_codes: ['AP-M01'],
    proof: 'complete label panel for the lot',
  },
  {
    key: 'mineral_salt_stoichiometry_disclosed',
    family: 'label_regulatory',
    label: 'Mineral salt and elemental mass disclosed',
    question: 'Does each mineral line give the salt form and the elemental mass, so that the stoichiometry can be recomputed?',
    ap_codes: ['AP-M03', 'AP-M08'],
    proof: 'label line showing both masses, or the salt name and the elemental share',
  },
  {
    key: 'capsule_fill_physics_consistent',
    family: 'label_regulatory',
    label: 'Capsule fill physics consistent',
    question: 'Is the summed mass per capsule compatible with the declared capsule size and a plausible fill density?',
    ap_codes: ['AP-M02'],
    proof: 'label panel plus capsule size',
  },
  {
    key: 'eu_novel_food_and_annex_iii_alignment',
    family: 'label_regulatory',
    label: 'EU novel food and Annex III alignment',
    question: 'Are the botanicals and substances listed as authorised novel foods, or absent from the restricted Annex III list?',
    ap_codes: ['AP-M33', 'AP-M36'],
    proof: 'ingredient list mapped to the Union list and Annex III',
  },
  {
    key: 'packaging_barrier_and_stability_basis',
    family: 'label_regulatory',
    label: 'Packaging barrier and stability basis',
    question: 'Is the packaging barrier documented, with a stability basis (real-time data, temperature and humidity conditions)?',
    ap_codes: ['AP-M31', 'AP-M32'],
    proof: 'packaging specification and stability protocol summary',
  },
  {
    key: 'ingredient_vs_finished_evidence_separated',
    family: 'commercial_access',
    label: 'Ingredient evidence separated from finished-product evidence',
    question: 'Are studies run on the ingredient kept distinct from studies run on the finished formula, with the material tested stated?',
    ap_codes: ['AP-M06', 'AP-M09'],
    proof: 'citation list with the material tested in each study',
  },
  {
    key: 'transparent_subscription_and_90d_cost',
    family: 'commercial_access',
    label: 'Transparent subscription and 90-day cost',
    question: 'Is the 90-day cost at the clinically tested dose stated, with cancellation terms, without pre-ticked options?',
    ap_codes: ['AP-M41', 'AP-M42'],
    proof: 'public price page at the reference date',
  },
];

export const PROTOCOL = {
  notice_days: 7,
  reply_integration_hours: 48,
  channel: 'GitHub pull request or editorial@actaprobata.org',
  order: 'alphabetical by brand slug, with no ranking and no score',
  no_reply_statement: 'No response received within 7 business days',
  steps: [
    'Notice: the seven working days notice applies to planned contradictory audits. The brand is notified in writing with the twelve-field grid, the proof collected and the exact source URL of each item.',
    'Right of reply: the brand may send a factual reply, or the missing document, at any time. A reply is integrated within 48 working hours, through a GitHub pull request or editorial@actaprobata.org. The right of reply remains open permanently, before and after publication.',
    'No reply: when no reply is received within the seven working days, the entry records it neutrally as « No response received within 7 business days ». The absence of a reply does not block the publication of verified public facts.',
    'Official alerts: a recall or a safety notice published by a health authority is reported without delay, in its own section /signals, with no notice period.',
    'Publication: the entry states the twelve binary states, in their three families, with a dated proof for each. A field is VERIFIED, NOT_DISCLOSED or NOT_APPLICABLE; there is no score, no star, no adjective, and the three families are never aggregated into a single figure.',
    'Ordering: entries are listed alphabetically by brand slug. No paid placement, no ranking, no preferential position exists.',
    'Self-audit badge: an entry published by a brand linked to the funding organisation of Acta Probata carries the badge [Funder · Self-Audit], published only after the Lot #001 is itself published, and follows the same grid and the same protocol as any other entry.',
  ],
  invitation:
    'Wave 1 « Documented Brands » is open to any brand that publishes its certificates today. A brand that exposes a valid /.well-known/opencoa.json manifest, with finished-product ISO/IEC 17025 certificates linked to lots, may request its documentary review at editorial@actaprobata.org; the twelve-field grid, in its three families, then applies as published here.',
};

export const DISCOVERY = {
  version: '1.1-draft',
  path: '/.well-known/opencoa.json',
  schema_url: `${SITE}/schemas/opencoa-discovery-v1.1.schema.json`,
  example_url: `${SITE}/schemas/opencoa-discovery-v1.1.example.json`,
};
