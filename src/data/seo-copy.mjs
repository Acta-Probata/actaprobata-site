// Editorial SEO copy table (Wave 0). Every string is written by hand: no blind truncation.
// seoTitle: <= 62 characters, including the "(AP-Mxx) | Acta Probata" suffix for specifications.
// seoDescription: 125-158 characters, a complete grammatical sentence ending with a full stop.

export const SEO_SPECS = {
  'AP-M01': {
    title: 'Opaque Proprietary Blends (AP-M01) | Acta Probata',
    description: 'AP-M01 bounds the k-th ingredient of a proprietary blend at W/k for a blend of weight W and N descending ingredients, and leaves no positive lower bound.',
  },
  'AP-M02': {
    title: 'Capsule Fill-Volume Physics (AP-M02) | Acta Probata',
    description: 'AP-M02 multiplies capsule volume by tapped density to cap the powder mass per capsule and compares the declared dose with the dose used in human trials.',
  },
  'AP-M03': {
    title: 'Buffered & Oxide-Spiked Minerals (AP-M03) | Acta Probata',
    description: 'AP-M03 defines the maximum theoretical elemental share of a named chelate and the arithmetic that flags a claimed elemental amount above that share.',
  },
  'AP-M04': {
    title: 'Assay Omission and By-Input COAs (AP-M04) | Acta Probata',
    description: 'AP-M04 separates a finished-lot assay, a contaminant-only report and a by-input confirmation into three evidence classes with different identifiers.',
  },
  'AP-M05': {
    title: 'Insensitive Contaminant LOQ (AP-M05) | Acta Probata',
    description: 'AP-M05 converts a limit of quantification into a maximum daily intake, concentration in mg/kg times the serving in g/day, against an exposure benchmark.',
  },
  'AP-M06': {
    title: 'Citation Laundering on Borrowed Claims (AP-M06) | Acta Probata',
    description: 'AP-M06 classifies a citation by design, dose and chemical form: a dose ratio below one shows a borrowed claim that the finished product does not test.',
  },
  'AP-M07': {
    title: 'Unstandardized Extract Ratios (AP-M07) | Acta Probata',
    description: 'AP-M07 reads a 10:1 or 20:1 extract ratio as a starting-material to extract mass ratio, not a marker content, which needs a standardised assay.',
  },
  'AP-M08': {
    title: 'Salt Weight vs. Elemental Mineral (AP-M08) | Acta Probata',
    description: 'AP-M08 derives the elemental share of a mineral salt from its formula, molar mass and hydration state, and flags an elemental claim above that ceiling.',
  },
  'AP-M09': {
    title: 'Borrowed Ingredient Science (AP-M09) | Acta Probata',
    description: 'AP-M09 flags a patent-holder trial cited for an uncharacterised generic extract, or a dose of 20 to 50 percent of the studied material, as borrowed science.',
  },
  'AP-M10': {
    title: 'Natural and Organic Purity Fallacy (AP-M10) | Acta Probata',
    description: 'AP-M10 shows that botanical origin does not establish purity: plants bioaccumulate metals, extraction leaves residues, and organic is a farming claim.',
  },
  'AP-M11': {
    title: 'Supplier COAs Sold as Batch Testing (AP-M11) | Acta Probata',
    description: 'AP-M11 shows that a supplier certificate covers an input lot and says nothing about blend homogeneity, per-capsule potency or cross-contamination.',
  },
  'AP-M12': {
    title: 'UV-Vis Spectrophotometry Inflation (AP-M12) | Acta Probata',
    description: 'AP-M12 explains how non-separative UV-Vis readings sum co-absorbing chromophores, inflate apparent purity, and require HPLC or LC-MS/MS confirmation.',
  },
  'AP-M13': {
    title: 'Speciation, MOAH and Expired COAs (AP-M13) | Acta Probata',
    description: 'AP-M13 treats a total metal result, an absent mineral oil result and a certificate older than eighteen months as three ways to leave compliance unprovable.',
  },
  'AP-M14': {
    title: 'White-Label Catalogs Sold as R&D (AP-M14) | Acta Probata',
    description: 'AP-M14 compares an identical catalogue formula sold under several brands at the same milligram amounts: a supply arrangement, not proprietary research.',
  },
  'AP-M15': {
    title: 'Dry-Labbing and Unaccredited Labs (AP-M15) | Acta Probata',
    description: 'AP-M15 requires a verifiable certificate number, an accessible accreditation scope and an unredacted published PDF before a laboratory report can be audited.',
  },
  'AP-M16': {
    title: 'Botanical Adulteration and Spent Marc (AP-M16) | Acta Probata',
    description: 'AP-M16 detects a substituted plant part and re-extracted spent marc with chromatographic fingerprints, where DNA barcoding fails on purified extracts.',
  },
  'AP-M17': {
    title: 'Amino Spiking & Mushroom Starch (AP-M17) | Acta Probata',
    description: 'AP-M17 explains how Kjeldahl and Dumas nitrogen count added amino acids as protein and how fungal beta-glucan assays separate mycelium from grain starch.',
  },
  'AP-M18': {
    title: 'Consumer Surveys as Clinical Studies (AP-M18) | Acta Probata',
    description: 'AP-M18 separates an uncontrolled consumer survey, self-reported perception without a comparator arm or blinding, from a pre-specified clinical endpoint.',
  },
  'AP-M19': {
    title: 'Predatory Journals and Preprints (AP-M19) | Acta Probata',
    description: 'AP-M19 verifies peer-review status at the journal level, treats a preprint as an unvalidated result and compares onset claims with the measurement window.',
  },
  'AP-M20': {
    title: 'Inflated Bioavailability Multipliers (AP-M20) | Acta Probata',
    description: 'AP-M20 accepts an absorption multiplier only when analyte, matrix, subject and fasting state match, which many 20x to 100x claims do not satisfy.',
  },
  'AP-M21': {
    title: 'Single Blood Draw Algorithms (AP-M21) | Acta Probata',
    description: 'AP-M21 explains that a single blood draw measures one compartment at one instant, as serum magnesium holds below one percent of body stores.',
  },
  'AP-M22': {
    title: 'Epigenetic Clocks as Endpoints (AP-M22) | Acta Probata',
    description: 'AP-M22 treats a DNA methylation clock as a statistical estimate with replicate noise of two to five years, not a qualified surrogate endpoint.',
  },
  'AP-M23': {
    title: 'NAD+ Infusion and DNA Upsells (AP-M23) | Acta Probata',
    description: 'AP-M23 notes that infused NAD+ is hydrolysed before cellular entry and that consumer genetic and microbiome tests lack validated decision thresholds.',
  },
  'AP-M24': {
    title: 'Ghost Advisory Boards and Endorsements (AP-M24) | Acta Probata',
    description: 'AP-M24 verifies an advisory board through publications on the formula, specialty match and compensation disclosure under Regulation (EC) No 1924/2006.',
  },
  'AP-M25': {
    title: 'Dry Liposomal Powders Without Vesicles (AP-M25) | Acta Probata',
    description: 'AP-M25 requires a Z-average diameter, a PDI below 0.30, a zeta potential and an encapsulation efficiency before a liposomal claim can be verified.',
  },
  'AP-M26': {
    title: 'Sublingual Limit and Gummy Stability (AP-M26) | Acta Probata',
    description: 'AP-M26 sets the 500 Da molecular-weight limit for sublingual diffusion and the thermal and water-activity limits of gelatin and pectin gummies.',
  },
  'AP-M27': {
    title: 'Fasted Malabsorption of Lipophilics (AP-M27) | Acta Probata',
    description: 'AP-M27 explains that actives with log P above five are practically insoluble in fasted intestinal fluid and need the postprandial mixed micelle.',
  },
  'AP-M28': {
    title: 'Solid-State Incompatibilities (AP-M28) | Acta Probata',
    description: 'AP-M28 reviews micro-pH hydrolysis, hygroscopic water activity, redox reactions and Maillard browning inside a dry blend that is assumed to be inert.',
  },
  'AP-M29': {
    title: 'Probiotic Viability at Manufacture (AP-M29) | Acta Probata',
    description: 'AP-M29 explains how viable counts decline logarithmically with water activity, temperature and oxygen, so a count at manufacture is not a shelf-life count.',
  },
  'AP-M30': {
    title: 'Unreported Omega-3 Lipid Oxidation (AP-M30) | Acta Probata',
    description: 'AP-M30 computes TOTOX as twice the peroxide value plus the p-anisidine value and compares the oil with the GOED Voluntary Monograph limits.',
  },
  'AP-M31': {
    title: 'Barrier Packaging and Thermal Abuse (AP-M31) | Acta Probata',
    description: 'AP-M31 separates an aluminium or glass barrier from a bare PLA film on water vapour transmission rate, and adds the forty-degree supply-chain excursion.',
  },
  'AP-M32': {
    title: 'UV Photodegradation in Clear Glass (AP-M32) | Acta Probata',
    description: 'AP-M32 cites the ICH Q1B light exposure of 1.2 million lux hours and 200 Wh/m2, and asks for real-time stability data rather than a single release assay.',
  },
  'AP-M33': {
    title: 'Novel Food Regulatory Arbitrage (AP-M33) | Acta Probata',
    description: 'AP-M33 checks a cross-border storefront against Regulation (EU) 2015/2283 and the Union list of Implementing Regulation (EU) 2017/2470.',
  },
  'AP-M34': {
    title: 'FDA Facility Registration Illusions (AP-M34) | Acta Probata',
    description: 'AP-M34 separates a facility registration number under 21 CFR Part 1 from a product approval, from Part 111 cGMP and from a new ingredient notification.',
  },
  'AP-M35': {
    title: 'Silent Upper-Limit Accumulation (AP-M35) | Acta Probata',
    description: 'AP-M35 distinguishes the EU NRV labelling reference from the EFSA upper level and from national statutory maxima when several products are taken together.',
  },
  'AP-M36': {
    title: 'Zero Side Effects and CYP Interactions (AP-M36) | Acta Probata',
    description: 'AP-M36 reads Annex III Parts A, B and C of Regulation (EC) No 1925/2006, CYP450 and P-glycoprotein interactions, and the limits of a zero side effect claim.',
  },
  'AP-M37': {
    title: 'Unauthorized Medical Claims (AP-M37) | Acta Probata',
    description: 'AP-M37 applies Article 10 of Regulation (EC) No 1924/2006 to a claim outside the Union list, an on-hold botanical claim and a split-post influence edit.',
  },
  'AP-M38': {
    title: 'Manufactured Authority and Trademarks (AP-M38) | Acta Probata',
    description: 'AP-M38 distinguishes a trademark on a blend name, a geographic origin halo and a pharmacy shelf from any technical protection or clinical evidence.',
  },
  'AP-M39': {
    title: 'Pay-to-Play Media Badges and Awards (AP-M39) | Acta Probata',
    description: 'AP-M39 reads a press badge, a licensed award and an affiliate ranking against Annex I point 11 of Directive 2005/29/EC on undisclosed paid placement.',
  },
  'AP-M40': {
    title: 'Review Ecosystem Distortion (AP-M40) | Acta Probata',
    description: 'AP-M40 dates a review against the physiological onset window and flags day-seven solicitation, incentivised reviews and selective suppression together.',
  },
  'AP-M41': {
    title: 'Subscription Lock-In and Dose Cost (AP-M41) | Acta Probata',
    description: 'AP-M41 separates a monthly headline price, a pre-ticked renewal box and a telephone-only cancellation path, and prices the ninety-day clinical dose.',
  },
  'AP-M42': {
    title: 'Reference Prices and Shrinkflation (AP-M42) | Acta Probata',
    description: 'AP-M42 applies Article 6a of Directive 98/6/EC to an announced reduction, which must quote the lowest price practised in the preceding thirty days.',
  },
};

export const SEO_PILLARS = {
  dosing: {
    title: 'P1 · Dosing and Stoichiometry Pillar | Acta Probata',
    description: 'Pillar P1 covers blend bounds, capsule fill volume, salt stoichiometry, extract standardisation and the gap between a declared and a possible dose.',
  },
  'coa-analytics': {
    title: 'P2 · Analytical and Supply-Chain Pillar | Acta Probata',
    description: 'Pillar P2 covers certificates of analysis, limits of quantification, contaminant speciation, MOAH levels and unaccredited or outdated laboratory reports.',
  },
  'clinical-evidence': {
    title: 'P3 · Clinical Evidence and Authority Pillar | Acta Probata',
    description: 'Pillar P3 covers citation laundering, borrowed ingredient science, uncontrolled surveys, preprints and the endpoints that a supplement trial must pre-specify.',
  },
  'formulation-physics': {
    title: 'P4 · Formulation and Packaging Physics | Acta Probata',
    description: 'Pillar P4 covers solid-state incompatibilities, water activity, barrier packaging, light exposure and the stability data a shelf-life claim requires.',
  },
  regulatory: {
    title: 'P5 · Regulatory and Claims Pillar | Acta Probata',
    description: 'Pillar P5 covers novel food authorisations, Article 10 health claims, Annex III restrictions, national limits and the evidence a claim needs in the Union.',
  },
  'commercial-patterns': {
    title: 'P6 · Commercial and Authority Patterns | Acta Probata',
    description: 'Pillar P6 covers white-label catalogues, trademarks sold as protection, paid media badges, review solicitation, subscription lock-in and reference prices.',
  },
};

export const SEO_TOOLS = {
  'coa-check': {
    title: 'Supplement COA PDF Checker: ISO 17025 and LOQ | Acta Probata',
    description: 'Free client-side PDF COA inspector: SHA-256 hash, edit traces, ISO/IEC 17025 checks, assay methods, and heavy-metal LOQ verification. Files stay local.',
  },
  scan: {
    title: 'Label Scanner: Stoichiometry and Capsule Fit | Acta Probata',
    description: 'Free client-side supplement label scanner: proprietary blend bounds, mineral salt stoichiometry and hard-capsule fill-volume physics, with no upload.',
  },
  audit: {
    title: 'Stack Auditor: Cumulative Intake and UL Check | Acta Probata',
    description: 'Free client-side stack auditor: cumulative micronutrient totals across up to twelve products against EU NRV, EFSA upper levels and national limits.',
  },
  'evidence-check': {
    title: 'Citation Auditor: Europe PMC and CrossRef | Acta Probata',
    description: 'Free client-side citation auditor: checks each reference against Europe PMC and CrossRef, flags retractions, predatory venues and borrowed ingredient claims.',
  },
  'stability-calc': {
    title: 'Stability Calculator: Shelf-Life Screening | Acta Probata',
    description: 'Free client-side stability screening calculator: estimates degradation from Arrhenius kinetics and water activity, and compares accelerated and real-time data.',
  },
};

export const SEO_TABLES = {
  index: {
    title: 'Forensic Reference Tables: Salts, ULs & COA | Acta Probata',
    description: 'Four master forensic tables built from the canonical JSON core: 68 mineral salts, 31 upper limits, certificate thresholds and EU regulatory traps.',
  },
  'mineral-stoichiometry': {
    title: 'Mineral Salt Stoichiometry Table: 68 Salts | Acta Probata',
    description: 'All 68 mineral salts with formula, molar mass, maximum elemental share, hydration state, PubChem identifier and aliases, computed from atomic weights.',
  },
  'eu-vs-us-upper-limits': {
    title: 'EU vs US Upper Limits: 31 Nutrients | Acta Probata',
    description: 'EFSA tolerable upper levels and safe levels, US NAM upper limits, ANSES and BfR values for 31 nutrients, with the NIH DSLD share of labels above each limit.',
  },
  'coa-thresholds': {
    title: 'COA Thresholds: Heavy Metals, MOAH, Microbiology | Acta Probata',
    description: 'Certificate of analysis thresholds: EU 2023/915, USP 2232 and Prop 65 for four heavy metals, MOAH limits, By Input levels and Ph. Eur. 5.1.4 microbiology.',
  },
  'eu-regulatory-traps': {
    title: 'EU Regulatory Traps: Annex III and Novel Food | Acta Probata',
    description: 'Annex III restrictions, the tri-state novel food screen and an aggregate of 2 067 rejected health claims, with the regulation cited for every entry.',
  },
};

export const SEO_STANDARDS = {
  'evidence-gate': {
    title: 'Open Evidence Readiness Protocol E0-E3 | Acta Probata',
    description: 'Documentary evidence gate in four states: E0 verifiable anomaly, E1 insufficient evidence, E2 partial documentation, E3 verified label and certificate.',
  },
};
