// Public brand registry: the twelve-field documentary grid, the contradictory protocol and the discovery
// convention. Shared by /registry, /registry/<slug>, /api/v1/registry.json and /api/v1/brands/<slug>.json.
// Nothing here is a score or an opinion: each field is a binary documentary state with a dated proof.

export const REGISTRY_VERSION = '1.1.0';
export const UPDATED_AT = '2026-12-27';
export const SITE = 'https://actaprobata.org';

export const FIELD_STATES = ['VERIFIED', 'NOT_DISCLOSED', 'NOT_APPLICABLE'];

export const GRID_FIELDS = [
  {
    key: 'finished_product_iso17025_coa',
    label: 'Finished-product certificate under ISO/IEC 17025',
    question: 'Is a certificate of analysis of the finished lot published, issued by a laboratory accredited to ISO/IEC 17025?',
    ap_codes: ['AP-M04', 'AP-M11'],
    proof: 'certificate number, scope and accrediting body',
  },
  {
    key: 'batch_linked_public_access',
    label: 'Batch-linked public access',
    question: 'Can a buyer link a purchased lot number to that lot certificate, without an account or a request?',
    ap_codes: ['AP-M16', 'AP-M17'],
    proof: 'lot number printed on the pack and the public certificate URL for the same lot',
  },
  {
    key: 'opencoa_well_known_manifest',
    label: 'OpenCOA discovery manifest',
    question: 'Does the brand publish a /.well-known/opencoa.json manifest listing its certificates with a sha256?',
    ap_codes: ['AP-M16'],
    proof: 'manifest URL and schema version',
  },
  {
    key: 'zero_proprietary_blends',
    label: 'No proprietary blend',
    question: 'Is every active ingredient declared with its own quantity, with no proprietary blend total?',
    ap_codes: ['AP-M01'],
    proof: 'complete label panel for the lot',
  },
  {
    key: 'mineral_salt_stoichiometry_disclosed',
    label: 'Mineral salt and elemental mass disclosed',
    question: 'Does each mineral line give the salt form and the elemental mass, so the stoichiometry can be recomputed?',
    ap_codes: ['AP-M03', 'AP-M08'],
    proof: 'label line showing both masses, or the salt name and the elemental share',
  },
  {
    key: 'capsule_fill_physics_consistent',
    label: 'Capsule fill physics consistent',
    question: 'Is the summed mass per capsule compatible with the declared capsule size and a plausible fill density?',
    ap_codes: ['AP-M02'],
    proof: 'label panel plus capsule size',
  },
  {
    key: 'heavy_metals_loq_verifiable',
    label: 'Heavy-metal limit of quantification verifiable',
    question: 'Does the certificate state a limit of quantification per heavy metal, low enough to be meaningful against the reference limits?',
    ap_codes: ['AP-M05'],
    proof: 'certificate section with method and LOQ',
  },
  {
    key: 'standardized_extract_assay_disclosed',
    label: 'Standardised extract assay disclosed',
    question: 'For each botanical extract, is the marker compound and its percentage or mass disclosed, with an assay method?',
    ap_codes: ['AP-M07', 'AP-M12'],
    proof: 'label line with marker percentage and the assay method on the certificate',
  },
  {
    key: 'ingredient_vs_finished_evidence_separated',
    label: 'Ingredient evidence separated from finished-product evidence',
    question: 'Are studies run on the ingredient kept distinct from studies run on the finished formula?',
    ap_codes: ['AP-M06', 'AP-M09'],
    proof: 'citation list with the material tested in each study',
  },
  {
    key: 'eu_novel_food_and_annex_iii_alignment',
    label: 'EU novel food and Annex III alignment',
    question: 'Are the botanicals and substances listed as authorised novel foods or absent from the restricted Annex III list?',
    ap_codes: ['AP-M33', 'AP-M36'],
    proof: 'ingredient list mapped to the Union list and Annex III',
  },
  {
    key: 'packaging_barrier_and_stability_basis',
    label: 'Packaging barrier and stability basis',
    question: 'Is the packaging barrier documented, with a stability basis (real-time data, temperature and humidity conditions)?',
    ap_codes: ['AP-M31', 'AP-M32'],
    proof: 'packaging specification and stability protocol summary',
  },
  {
    key: 'transparent_subscription_and_90d_cost',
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
  steps: [
    'Notice: any contradictory audit is notified in writing to the brand, seven working days before publication, with the twelve-field grid, the proof collected and the exact source URL of each item.',
    'Right of reply: the brand may send a factual reply, or the missing document, within those seven working days. The reply is integrated within 48 working hours, through a GitHub pull request or editorial@actaprobata.org.',
    'Publication: the entry states the twelve binary states with a dated proof for each. A field is VERIFIED, NOT_DISCLOSED or NOT_APPLICABLE; there is no score, no star, no adjective.',
    'Ordering: entries are listed alphabetically by brand slug. No paid placement, no ranking, no preferential position exists.',
    'Self-audit badge: an entry published by a brand linked to the funding organisation of Acta Probata carries the badge [Funder · Self-Audit], published only after the Lot #001 is itself published, and follows the same grid and the same protocol as any other entry.',
  ],
  invitation:
    'Wave 1 « Transparent / Green Tier » is open to any brand that publishes its certificates today. A brand that exposes a valid /.well-known/opencoa.json manifest, with finished-product ISO/IEC 17025 certificates linked to lots, may request its audit at editorial@actaprobata.org; the twelve-field grid then applies as published here.',
};

export const DISCOVERY = {
  version: '1.1-draft',
  path: '/.well-known/opencoa.json',
  schema_url: `${SITE}/schemas/opencoa-discovery-v1.1.schema.json`,
  example_url: `${SITE}/schemas/opencoa-discovery-v1.1.example.json`,
};
