/**
 * Bibliography and citation integrity auditor — pure module, no DOM.
 * Two inputs: pasted identifiers (DOI, PMID, PubMed or doi.org URL) or pasted citation text.
 * The engine classifies each record into an evidence tier, extracts objective signals and
 * aggregates a portfolio that states the proportions it measured. Statuses: PASS, INFO, WARN.
 * Live lookup (Europe PMC, CrossRef) lives in fetchReference and uses the caller's fetch.
 */

export const MAX_IDENTIFIERS = 20;

export const STATUS_ORDER = { PASS: 0, INFO: 1, WARN: 2 };

export const EVIDENCE_TIERS = [
  {
    id: 'SYSTEMATIC_REVIEW_META',
    label: 'Systematic review or meta-analysis',
    rank: 1,
    definition: 'Pre-specified synthesis of several studies, with a search strategy and pooled estimates.',
    reads: 'Highest synthesis level; the pooled population, dose and form still bound what it supports.',
  },
  {
    id: 'HUMAN_RCT',
    label: 'Human randomised controlled trial',
    rank: 2,
    definition: 'Human participants allocated at random with a comparator arm, blinded or open, placebo or active.',
    reads: 'Supports the ingredient studied at the dose, chemical form and population tested.',
  },
  {
    id: 'HUMAN_NON_RCT',
    label: 'Human non-randomised study',
    rank: 3,
    definition: 'Open-label arm, pilot without placebo, cohort, cross-sectional survey or consumer perception study.',
    reads: 'Describes an observation in humans without a randomised comparator; not controlled efficacy evidence.',
  },
  {
    id: 'PRECLINICAL_ANIMAL',
    label: 'Preclinical animal study',
    rank: 4,
    definition: 'Rodent, porcine, rabbit or zebrafish model; names species and strain in most abstracts.',
    reads: 'Mechanism and safety lead; species dose and metabolism do not translate into human efficacy.',
  },
  {
    id: 'PRECLINICAL_IN_VITRO',
    label: 'Preclinical in vitro',
    rank: 5,
    definition: 'Cell line, cell culture, molecular docking or in silico model, without a living organism.',
    reads: 'Mechanism only; concentration, exposure time and free fraction are not controlled by digestion.',
  },
  {
    id: 'PREPRINT_UNREVIEWED',
    label: 'Preprint or unreviewed record',
    rank: 6,
    definition: 'bioRxiv, medRxiv, SSRN, Research Square or an explicit preprint DOI label.',
    reads: 'No peer review; the record states a result not yet validated by a journal review process.',
  },
  {
    id: 'UNCLASSIFIED',
    label: 'Unclassified',
    rank: 7,
    definition: 'Metadata insufficient to read a design: no abstract, no design term, no population.',
    reads: 'Records a gap in the available metadata; it is not a judgement on the study.',
  },
];

export const TIER_BY_ID = Object.fromEntries(EVIDENCE_TIERS.map((tier) => [tier.id, tier]));

/** Signal table rendered server side under the tool and reused in the markdown export. */
export const SIGNAL_TABLE = [
  {
    code: 'AP-M06',
    signal: 'Preclinical tier',
    status_on_presence: 'INFO per record, WARN on the portfolio',
    reading:
      'Animal and cell-culture models do not establish human clinical efficacy; a list of them is not clinical evidence.',
  },
  {
    code: 'AP-M09',
    signal: 'Ingredient-level randomised evidence',
    status_on_presence: 'INFO',
    reading:
      'A randomised trial on an ingredient supports that ingredient at the exact grade, chemical form and dose studied.',
  },
  {
    code: 'AP-M18',
    signal: 'Human non-randomised design or small pilot',
    status_on_presence: 'INFO',
    reading:
      'Open-label, survey, cohort or pilot designs; sample below 30 reads as a pilot, and an uncontrolled design is not a controlled trial.',
  },
  {
    code: 'AP-M19',
    signal: 'Preprint, retraction or missing peer-review record',
    status_on_presence: 'WARN on preprint or retraction',
    reading:
      'A preprint is not a validated result, and a retracted record is excluded from the evidence base.',
  },
  {
    code: 'AP-M20',
    signal: 'Bioavailability multiplier from an in vitro model',
    status_on_presence: 'INFO',
    reading:
      'An absorption multiplier from a cell monolayer or a conjugated-metabolite assay measures a model, not human exposure.',
  },
  {
    code: 'FUND',
    signal: 'Funding or affiliation disclosed',
    status_on_presence: 'INFO',
    reading: 'Industry funding or author affiliation disclosed — verify independent replication.',
  },
];

// ---------------------------------------------------------------------------
// Identifier extraction
// ---------------------------------------------------------------------------

const DOI_PATTERN = /\b10\.\d{4,9}\/[-._;()/:A-Za-z0-9]+/g;
const PMID_LABEL_PATTERN = /\bPMID[:\s#]*(\d{5,9})\b/gi;
const PUBMED_URL_PATTERN = /pubmed\.ncbi\.nlm\.nih\.gov\/(\d{5,9})/gi;

function trimDoi(value) {
  let doi = value;
  while (doi.length > 0 && ['.', ',', ';', ')', ']', '>', '"', "'"].includes(doi[doi.length - 1])) {
    doi = doi.slice(0, -1);
  }
  return doi;
}

/** Extract DOIs and PMIDs from free text, in order of first appearance, deduplicated, capped at 20. */
export function extractIdentifiers(text) {
  const source = String(text ?? '');
  const found = [];

  const scan = (pattern, type) => {
    pattern.lastIndex = 0;
    let match = pattern.exec(source);
    while (match !== null) {
      found.push({ index: match.index, type, value: type === 'doi' ? trimDoi(match[0]) : match[1] });
      match = pattern.exec(source);
    }
  };

  scan(DOI_PATTERN, 'doi');
  scan(PMID_LABEL_PATTERN, 'pmid');
  scan(PUBMED_URL_PATTERN, 'pmid');

  found.sort((a, b) => a.index - b.index);

  const seen = new Set();
  const unique = [];
  for (const item of found) {
    const key = item.type === 'doi' ? `doi:${item.value.toLowerCase()}` : `pmid:${Number(item.value)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push({
      type: item.type,
      value: item.type === 'doi' ? item.value : String(Number(item.value)),
      label: item.type === 'doi' ? item.value : `PMID:${Number(item.value)}`,
    });
    if (unique.length >= MAX_IDENTIFIERS) break;
  }
  return unique;
}

export function buildEuropePmcQuery(identifier) {
  if (identifier.type === 'pmid') return `EXT_ID:${identifier.value} AND SRC:MED`;
  return `DOI:"${identifier.value.replace(/"/g, '')}"`;
}

export function buildEuropePmcUrl(identifier) {
  return (
    'https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=' +
    encodeURIComponent(buildEuropePmcQuery(identifier)) +
    '&resultType=core&format=json&pageSize=1'
  );
}

export function buildCrossRefUrl(doi) {
  return `https://api.crossref.org/works/${encodeURIComponent(doi)}`;
}

// ---------------------------------------------------------------------------
// Record normalisation
// ---------------------------------------------------------------------------

const pubTypesOf = (value) => {
  if (Array.isArray(value)) return value.filter((item) => typeof item === 'string');
  if (typeof value === 'string' && value.trim()) return [value.trim()];
  return [];
};

const journalOf = (raw) => {
  if (!raw) return '';
  if (typeof raw === 'string') return raw;
  return raw.title ?? raw.name ?? '';
};

/** Normalise a Europe PMC core result into the entry shape used by the classifier. */
export function parseEuropePmcResult(result) {
  if (!result) return null;
  return {
    id: result.pmid ? `PMID:${result.pmid}` : result.doi ? `DOI:${result.doi}` : result.id ?? 'unknown',
    source: 'europepmc',
    title: result.title ?? '',
    abstract: result.abstractText ?? '',
    journal: journalOf(result.journalInfo?.journal) || result.journalTitle || '',
    year: result.pubYear ? Number(result.pubYear) : null,
    authors: result.authorString ?? '',
    doi: result.doi ?? '',
    pmid: result.pmid ?? '',
    pubTypes: pubTypesOf(result.pubTypeList?.pubType),
    isPreprint:
      String(result.source ?? '').toUpperCase() === 'PPR' ||
      /biorxiv|medrxiv|research square|ssrn/i.test(journalOf(result.journalInfo?.journal)),
    isOpenAccess: result.isOpenAccess === 'Y',
    citedByCount: Number.isFinite(result.citedByCount) ? result.citedByCount : null,
    grants: Array.isArray(result.grantsList?.grant) ? result.grantsList.grant.length : 0,
  };
}

/** Normalise a CrossRef work message into the same entry shape. */
export function parseCrossRefWork(message) {
  if (!message) return null;
  const title = Array.isArray(message.title) ? message.title[0] ?? '' : message.title ?? '';
  const container = Array.isArray(message['container-title'])
    ? message['container-title'][0] ?? ''
    : message['container-title'] ?? '';
  const year =
    message.issued?.['date-parts']?.[0]?.[0] ??
    message.published?.['date-parts']?.[0]?.[0] ??
    null;
  return {
    id: message.DOI ? `DOI:${message.DOI}` : 'unknown',
    source: 'crossref',
    title,
    abstract: String(message.abstract ?? '').replace(/<[^>]+>/g, ' '),
    journal: container,
    year: year ? Number(year) : null,
    authors: Array.isArray(message.author)
      ? message.author.map((author) => `${author.family ?? ''} ${author.given ?? ''}`.trim()).join(', ')
      : '',
    doi: message.DOI ?? '',
    pmid: '',
    pubTypes: pubTypesOf(message.type),
    isPreprint: /biorxiv|medrxiv|research square|ssrn/i.test(container),
    isOpenAccess: false,
    citedByCount: Number.isFinite(message['is-referenced-by-count']) ? message['is-referenced-by-count'] : null,
    grants: Array.isArray(message.funder) ? message.funder.length : 0,
  };
}

/** Accepts a raw entry or a structured citation and returns a complete record. */
export function normalizeEntry(raw) {
  const entry = raw ?? {};
  const pubTypes = pubTypesOf(entry.pubTypes);
  const grants = Array.isArray(entry.grants) ? entry.grants.length : Number(entry.grants) || 0;
  return {
    id: entry.id ?? entry.doi ?? entry.pmid ?? 'ref',
    source: entry.source ?? 'offline',
    title: String(entry.title ?? ''),
    abstract: String(entry.abstract ?? ''),
    journal: String(entry.journal ?? ''),
    year: Number.isFinite(entry.year) ? entry.year : null,
    authors: String(entry.authors ?? ''),
    doi: String(entry.doi ?? ''),
    pmid: entry.pmid === undefined || entry.pmid === null ? '' : String(entry.pmid),
    pubTypes,
    isPreprint: Boolean(entry.isPreprint),
    isOpenAccess: Boolean(entry.isOpenAccess),
    citedByCount: Number.isFinite(entry.citedByCount) ? entry.citedByCount : null,
    grants,
  };
}

/** Parse free text into entries: one entry per blank-line block, or a JSON array when the text is JSON. */
export function parseCitationText(text) {
  const source = String(text ?? '').trim();
  if (!source) return [];
  if (source.startsWith('[') || source.startsWith('{')) {
    try {
      const parsed = JSON.parse(source);
      const rows = Array.isArray(parsed) ? parsed : Array.isArray(parsed.entries) ? parsed.entries : [parsed];
      return rows.map((row) => normalizeEntry(row)).slice(0, MAX_IDENTIFIERS);
    } catch {
      // fall through to the plain-text parser
    }
  }
  return source
    .split(/\n\s*\n/)
    .map((block) => block.trim())
    .filter(Boolean)
    .slice(0, MAX_IDENTIFIERS)
    .map((block, index) => {
      const lines = block.split('\n').map((line) => line.trim()).filter(Boolean);
      const first = lines[0] ?? '';
      const rest = lines.slice(1).join(' ');
      const hasTitlePrefix = /^title:\s*/i.test(first);
      const title = hasTitlePrefix ? first.replace(/^title:\s*/i, '') : first;
      return normalizeEntry({
        id: `paste-${index + 1}`,
        title,
        abstract: hasTitlePrefix ? rest : `${first} ${rest}`.trim(),
      });
    });
}

// ---------------------------------------------------------------------------
// Classification
// ---------------------------------------------------------------------------

const PATTERNS = {
  preprint: /\b(biorxiv|medrxiv|ssrn|research square|preprint)\b/i,
  animal:
    /\b(mice|mouse|murine|rats?|rodent|rodents|porcine|pig|pigs|rabbit|rabbits|zebrafish|danio rerio|c57bl|sprague[- ]dawley|wistar|balb\/c)\b/i,
  inVitro:
    /\b(in vitro|cell lines?|hela|caco-2|hepg2|cell culture|molecular docking|in silico|organoids?|ipsc)\b/i,
  meta: /\b(meta-?analys[ie]s|meta analysis|systematic review|pooled analysis)\b/i,
  rct: /\b(randomi[sz]ed (?:clinical )?trial|randomi[sz]ed controlled trial|randomi[sz]ed,? double-?blind|double-?blind|placebo-?controlled|placebo controlled|randomi[sz]ed placebo|randomi[sz]ed,? placebo|randomi[sz]ed,? double blind|randomi[sz]ed,? parallel-group)\b/i,
  placeboDesign: /\b(placebo(?:[- ]controlled)?|double-?blind|single-?blind|sham[- ]controlled)\b/i,
  humanNonRct:
    /\b(open-?label|pilot (?:study|trial)|cohort|observational|cross-?sectional|survey|single-?arm|case series|non-?randomi[sz]ed|uncontrolled|consumer perception|before-?after)\b/i,
  humanPopulation: /\b(participants|subjects|adults|volunteers|patients|women|men|elderly|children|adolescents)\b/i,
  retraction: /\b(retracted|retraction|withdrawn)\b/i,
  industry:
    /\b(funded by|supported by a grant from|industry|manufacturer|manufacturers|sponsor|sponsored by|employee of|employees of|consultant|consulting fees|stock options|equity interest)\b/i,
};

function textOf(entry) {
  return [entry.title, entry.abstract, entry.journal, entry.pubTypes.join(' ')].join(' ').toLowerCase();
}

/**
 * Deterministic tier classification.
 * A preclinical marker in the title always wins, so a rodent trial that says randomised is an animal study.
 * A human design term in an abstract that also mentions animal background work stays human: the design and the
 * human population must both be present for a human tier.
 */
export function classifyTier(input) {
  const entry = normalizeEntry(input);
  const text = textOf(entry);
  const title = entry.title.toLowerCase();
  const preprint = entry.isPreprint || PATTERNS.preprint.test(text);
  const animalTitle = PATTERNS.animal.test(title);
  const invitroTitle = PATTERNS.inVitro.test(title);
  const animalAny = animalTitle || PATTERNS.animal.test(text);
  const invitroAny = invitroTitle || PATTERNS.inVitro.test(text);
  const metaAny = PATTERNS.meta.test(text);
  const rctAny = PATTERNS.rct.test(text);
  const humanAny = PATTERNS.humanPopulation.test(text);

  if (preprint) return 'PREPRINT_UNREVIEWED';
  if (animalTitle) return 'PRECLINICAL_ANIMAL';
  if (invitroTitle) return 'PRECLINICAL_IN_VITRO';
  if (metaAny && (rctAny || humanAny)) return 'SYSTEMATIC_REVIEW_META';
  if (rctAny && humanAny) return 'HUMAN_RCT';
  if (animalAny) return 'PRECLINICAL_ANIMAL';
  if (invitroAny) return 'PRECLINICAL_IN_VITRO';
  if (metaAny) return 'SYSTEMATIC_REVIEW_META';
  if (rctAny) return 'HUMAN_RCT';
  if (PATTERNS.humanNonRct.test(text)) return 'HUMAN_NON_RCT';
  return 'UNCLASSIFIED';
}

export function extractSampleSize(text) {
  const source = String(text ?? '');
  if (!source) return null;
  const labelled = source.match(/\bn\s*=\s*(\d{1,5})\b/i);
  if (labelled) return Number(labelled[1]);
  const described = source.match(
    /\b(\d{1,5})\s+(?:healthy\s+)?(?:adult\s+)?(?:participants|subjects|adults|volunteers|patients|women|men)\b/i,
  );
  if (described) return Number(described[1]);
  return null;
}

export function extractRegistryIds(text) {
  const source = String(text ?? '');
  const patterns = [
    /\bNCT\d{8}\b/g,
    /\bISRCTN\d{5,10}\b/g,
    /\bACTRN\d{10,14}\b/g,
    /\bUMIN\d{9}\b/g,
    /\bCTRI\/\d{4}\/\d{2}\/\d{6}\b/g,
    /\bEUCTR\d{4}-\d{6}-\d{2}\b/g,
  ];
  const found = new Set();
  for (const pattern of patterns) {
    pattern.lastIndex = 0;
    let match = pattern.exec(source);
    while (match !== null) {
      found.add(match[0]);
      match = pattern.exec(source);
    }
  }
  return [...found];
}

/** Audit one record: tier, extracted signals and factual flags. Never accusatory. */
export function auditEntry(input) {
  const entry = normalizeEntry(input);
  const tier = classifyTier(entry);
  const text = textOf(entry);
  const flags = [];
  const signals = {};

  const sampleSize = extractSampleSize(`${entry.title} ${entry.abstract}`);
  if (sampleSize !== null) {
    signals.sampleSize = sampleSize;
    if (sampleSize === 0) {
      flags.push({
        code: 'AP-M18',
        status: 'WARN',
        message: 'Reported sample size n = 0 — verify parsing or source data.',
      });
    } else if (sampleSize < 30) {
      flags.push({
        code: 'AP-M18',
        status: 'INFO',
        message: `Small sample detected (n = ${sampleSize}); read as a pilot-scale study.`,
      });
    }
  }

  const registries = extractRegistryIds(`${entry.title} ${entry.abstract}`);
  if (registries.length > 0) signals.trialRegistries = registries;

  const retracted = entry.pubTypes.some((type) => /retract|withdraw/i.test(type)) || PATTERNS.retraction.test(entry.title);
  if (retracted) {
    signals.retracted = true;
    flags.push({
      code: 'AP-M19',
      status: 'WARN',
      message: 'Publication flagged as retracted or withdrawn; exclude it from the evidence base.',
    });
  }

  if (tier === 'PREPRINT_UNREVIEWED') {
    signals.preprint = true;
    flags.push({
      code: 'AP-M19',
      status: 'WARN',
      message: 'Preprint or unreviewed record; not peer-reviewed.',
    });
  }

  if (tier === 'PRECLINICAL_ANIMAL' || tier === 'PRECLINICAL_IN_VITRO') {
    flags.push({
      code: 'AP-M06',
      status: 'INFO',
      message:
        tier === 'PRECLINICAL_ANIMAL'
          ? 'Animal model; does not establish human clinical efficacy.'
          : 'Cell-culture or in silico model; does not establish human clinical efficacy.',
    });
  }

  if (tier === 'HUMAN_NON_RCT') {
    flags.push({
      code: 'AP-M18',
      status: 'INFO',
      message: 'Human non-randomised design; no randomised comparator arm.',
    });
  }

  if (tier === 'HUMAN_RCT' && !PATTERNS.humanPopulation.test(text) && !PATTERNS.placeboDesign.test(text)) {
    flags.push({
      code: 'AP-M09',
      status: 'INFO',
      message:
        'Randomised design worded without an explicit human population or placebo arm in the screened record — verify the complete protocol (double-blind, placebo arm, human population) before treating it as controlled efficacy evidence.',
    });
  }

  if (/\b(bioavailability|absorption)\b/i.test(text) && /\b(in vitro|caco-2|cell monolayer|conjugated|glucuronide)\b/i.test(text)) {
    flags.push({
      code: 'AP-M20',
      status: 'INFO',
      message: 'Bioavailability or absorption figure measured in an in vitro or conjugated-metabolite model.',
    });
  }

  const industryDisclosed = PATTERNS.industry.test(text);
  if (industryDisclosed) {
    signals.industryFunding = true;
    flags.push({
      code: 'FUND',
      status: 'INFO',
      message: 'Industry funding or author affiliation disclosed — verify independent replication.',
    });
  } else if (entry.grants > 0) {
    signals.fundingDisclosed = true;
    flags.push({
      code: 'FUND',
      status: 'INFO',
      message: 'Funding sources disclosed in the record (grants or sponsor) — verify independent replication.',
    });
  }

  return {
    id: entry.id,
    tier,
    tierLabel: TIER_BY_ID[tier].label,
    title: entry.title,
    journal: entry.journal,
    year: entry.year,
    doi: entry.doi,
    pmid: entry.pmid,
    source: entry.source,
    signals,
    flags,
  };
}

// ---------------------------------------------------------------------------
// Portfolio synthesis (guardrail 2: never an accusation)
// ---------------------------------------------------------------------------

function roundPercentages(values) {
  const total = values.reduce((sum, value) => sum + value, 0);
  if (total === 0) return values.map(() => 0);
  const scaled = values.map((value) => value * 100);
  const floors = scaled.map((value) => Math.floor(value / total));
  let remainder = 100 - floors.reduce((sum, value) => sum + value, 0);
  const order = scaled
    .map((value, index) => ({ index, rest: value % total }))
    .sort((a, b) => b.rest - a.rest || a.index - b.index);
  const result = [...floors];
  for (const item of order) {
    if (remainder <= 0) break;
    result[item.index] += 1;
    remainder -= 1;
  }
  return result;
}

/**
 * Aggregate an audited bibliography. Statuses stay factual: a preclinical-heavy list is a WARN on the
 * list, never a judgement on a product, and a human-RCT list is a PASS with the ingredient boundary
 * restated (guardrail 2).
 */
export function auditBibliography(entries) {
  const rows = (entries ?? []).map((entry) => auditEntry(entry));
  const counts = Object.fromEntries(EVIDENCE_TIERS.map((tier) => [tier.id, 0]));
  for (const row of rows) counts[row.tier] += 1;

  const total = rows.length;
  const humanRctMeta = counts.HUMAN_RCT + counts.SYSTEMATIC_REVIEW_META;
  const humanNonRct = counts.HUMAN_NON_RCT;
  const preclinical = counts.PRECLINICAL_ANIMAL + counts.PRECLINICAL_IN_VITRO;
  const preprintUnclassified = counts.PREPRINT_UNREVIEWED + counts.UNCLASSIFIED;
  const [pctHumanRctMeta, pctHumanNonRct, pctPreclinical, pctPreprintUnclassified] = roundPercentages([
    humanRctMeta,
    humanNonRct,
    preclinical,
    preprintUnclassified,
  ]);

  const humanTotal = humanRctMeta + humanNonRct;
  const retracted = rows.some((row) => row.signals.retracted);
  const notes = [];
  let status = 'INFO';

  if (total === 0) {
    status = 'INFO';
    notes.push('No record analysed.');
  } else if (preclinical / total >= 0.5 || humanTotal === 0) {
    status = 'WARN';
    notes.push('AP-M06: Preclinical-heavy citation list; animal and cell-culture models do not establish human clinical efficacy.');
  } else if (counts.HUMAN_RCT > 0 || counts.SYSTEMATIC_REVIEW_META > 0) {
    status = 'PASS';
    notes.push(
      'AP-M09: human randomised evidence is present; it supports the ingredient studied at the exact grade, chemical form and dose tested.',
    );
    notes.push(
      'AP-M06: an ingredient trial is not a randomised trial of the finished combination; check whether a finished-product trial exists.',
    );
  } else {
    status = 'INFO';
    notes.push('AP-M18: human evidence present without a randomised controlled arm.');
  }

  if (retracted) {
    status = 'WARN';
    notes.push('AP-M19: at least one record is flagged as retracted or withdrawn.');
  }
  if (counts.PREPRINT_UNREVIEWED > 0) {
    notes.push('AP-M19: at least one record is a preprint and not peer-reviewed.');
  }

  return {
    total,
    counts,
    percentages: {
      humanRctMeta: pctHumanRctMeta,
      humanNonRct: pctHumanNonRct,
      preclinical: pctPreclinical,
      preprintUnclassified: pctPreprintUnclassified,
    },
    status,
    notes,
    entries: rows,
  };
}

export function toMarkdownReport(audit) {
  const lines = [];
  lines.push('# Acta Probata — Bibliography Evidence Audit');
  lines.push('');
  lines.push(`Status: ${audit.status} · records: ${audit.total}`);
  lines.push(
    `Portfolio: ${audit.percentages.humanRctMeta}% Human RCT / Meta-Analysis · ${audit.percentages.humanNonRct}% Human Non-RCT · ${audit.percentages.preclinical}% Preclinical (Animal / In Vitro) · ${audit.percentages.preprintUnclassified}% Preprint / Unclassified`,
  );
  lines.push('');
  lines.push('| Record | Tier | Year | Signals | Flags |');
  lines.push('| --- | --- | --- | --- | --- |');
  for (const row of audit.entries) {
    const signals = [];
    if (row.signals.sampleSize !== null && row.signals.sampleSize !== undefined) signals.push(`n=${row.signals.sampleSize}`);
    if (row.signals.trialRegistries?.length) signals.push(row.signals.trialRegistries.join(', '));
    if (row.signals.retracted) signals.push('retracted');
    if (row.signals.preprint) signals.push('preprint');
    if (row.signals.industryFunding) signals.push('industry funding');
    if (row.signals.fundingDisclosed) signals.push('funding disclosed');
    const flags = row.flags.map((flag) => `${flag.code} ${flag.status}`).join('; ');
    const title = (row.title || row.id).replace(/\|/g, '\\|').slice(0, 90);
    lines.push(`| ${title} | ${row.tier} | ${row.year ?? '—'} | ${signals.join('; ') || '—'} | ${flags || '—'} |`);
  }
  lines.push('');
  for (const note of audit.notes) lines.push(`- ${note}`);
  lines.push('');
  lines.push('Generated in the browser by https://actaprobata.org/evidence-check/ — CC BY 4.0.');
  return lines.join('\n');
}

// ---------------------------------------------------------------------------
// Live lookup (Europe PMC first, CrossRef fallback)
// ---------------------------------------------------------------------------

/**
 * Fetch one identifier. Returns { ok, entry, error } and never throws.
 * Europe PMC is queried first; a DOI absent from Europe PMC is requested from CrossRef.
 */
export async function fetchReference(identifier, options = {}) {
  const fetchImpl = options.fetchImpl ?? globalThis.fetch;
  if (typeof fetchImpl !== 'function') {
    return { ok: false, entry: null, error: 'No fetch implementation available in this environment.' };
  }

  try {
    const response = await fetchImpl(buildEuropePmcUrl(identifier), { headers: { Accept: 'application/json' } });
    if (response.status === 429) {
      return { ok: false, entry: null, error: 'Europe PMC rate limit reached (HTTP 429); retry in a moment.' };
    }
    if (!response.ok) {
      return { ok: false, entry: null, error: `Europe PMC answered HTTP ${response.status}.` };
    }
    const payload = await response.json();
    const result = payload?.resultList?.result?.[0];
    if (result) {
      return { ok: true, entry: parseEuropePmcResult(result), error: null };
    }
  } catch {
    return { ok: false, entry: null, error: 'Europe PMC request failed; check the network connection.' };
  }

  if (identifier.type !== 'doi') {
    return { ok: false, entry: null, error: 'Identifier not indexed in Europe PMC.' };
  }

  try {
    const response = await fetchImpl(buildCrossRefUrl(identifier.value), { headers: { Accept: 'application/json' } });
    if (response.status === 404) {
      return { ok: false, entry: null, error: 'DOI not found in CrossRef.' };
    }
    if (response.status === 429) {
      return { ok: false, entry: null, error: 'CrossRef rate limit reached (HTTP 429); retry in a moment.' };
    }
    if (!response.ok) {
      return { ok: false, entry: null, error: `CrossRef answered HTTP ${response.status}.` };
    }
    const payload = await response.json();
    return { ok: true, entry: parseCrossRefWork(payload?.message), error: null };
  } catch {
    return { ok: false, entry: null, error: 'CrossRef request failed; check the network connection.' };
  }
}

// ---------------------------------------------------------------------------
// Synthetic offline demonstration bibliographies (no brand, no real citation)
// ---------------------------------------------------------------------------

export const DEMO_BIBLIOGRAPHIES = [
  {
    id: 'robust',
    button: 'Load robust human RCT bibliography',
    label: 'Robust human RCT bibliography',
    description:
      'Four randomised, double-blind, placebo-controlled human trials, n = 80 to 120, 8 to 12 weeks, registry identifiers present, funding disclosed.',
    entries: [
      {
        id: 'demo-rct-1',
        title:
          'Magnesium bisglycinate supplementation and sleep onset latency in adults with low dietary magnesium: a randomized, double-blind, placebo-controlled trial (NCT04823261)',
        abstract:
          'Randomized, double-blind, placebo-controlled trial in 96 healthy adults aged 30 to 55 years. Participants received 300 mg elemental magnesium as bisglycinate or placebo for 12 weeks. Primary endpoint was sleep onset latency by actigraphy at week 12. The trial was funded by a university research grant; the analytical grade and the 300 mg dose were held constant throughout.',
        journal: 'Example Journal of Clinical Nutrition',
        year: 2021,
        pubTypes: ['Journal Article'],
        grants: 1,
      },
      {
        id: 'demo-rct-2',
        title:
          'Vitamin D3 25 micrograms daily and serum 25-hydroxyvitamin D in healthy adults: a randomized, double-blind, placebo-controlled trial (NCT05118844)',
        abstract:
          'Randomized, double-blind, placebo-controlled trial with 120 participants randomised to 25 micrograms vitamin D3 or placebo for 12 weeks. Serum 25-hydroxyvitamin D was the primary endpoint. Study medication was manufactured by a sponsor; the authors declare travel support from a trade association.',
        journal: 'Example European Journal of Nutrition',
        year: 2020,
        pubTypes: ['Journal Article'],
        grants: 0,
      },
      {
        id: 'demo-rct-3',
        title:
          'EPA and DHA triglycerides at 2 g daily and fasting triglycerides: a randomized, double-blind, placebo-controlled trial (ISRCTN13345678)',
        abstract:
          'Randomized, double-blind, placebo-controlled trial in 108 adults with mildly elevated fasting triglycerides. Participants received 2 g EPA and DHA as triglycerides or placebo for 10 weeks. Plasma phospholipid fatty acid composition was measured at baseline and week 10. Funding: an industry research grant disclosed in the competing interests statement.',
        journal: 'Example Journal of Lipid Research',
        year: 2019,
        pubTypes: ['Journal Article'],
        grants: 1,
      },
      {
        id: 'demo-rct-4',
        title:
          'Riboflavin 10 mg daily and erythrocyte glutathione reductase activity in adults: a randomized, double-blind, placebo-controlled trial (EUCTR2018-001234-56)',
        abstract:
          'Randomized, double-blind, placebo-controlled trial in 80 healthy adult volunteers over 8 weeks. Participants received 10 mg riboflavin or placebo. The primary endpoint was erythrocyte glutathione reductase activation coefficient. The trial was funded by a national research agency and the trial registry record is public.',
        journal: 'Example Journal of Nutrition Science',
        year: 2018,
        pubTypes: ['Journal Article'],
        grants: 1,
      },
    ],
  },
  {
    id: 'laundered',
    button: 'Load citation-laundered bibliography',
    label: 'Citation-laundered bibliography',
    description:
      'Two cell-line studies, two rodent studies, one preprint and one open-label human pilot (n = 14): six citations, no human randomised trial and no trial on the finished product.',
    entries: [
      {
        id: 'demo-laundered-1',
        title: 'Polyphenol extract attenuates oxidative stress in HepG2 cell culture',
        abstract:
          'Caco-2 and HepG2 cell lines were incubated with the extract for 24 hours in vitro. Intracellular reactive oxygen species fell in a concentration-dependent manner. Molecular docking suggested affinity for the Nrf2 pathway.',
        journal: 'Example Journal of Cellular Biochemistry',
        year: 2017,
        pubTypes: ['Journal Article'],
      },
      {
        id: 'demo-laundered-2',
        title: 'Carotenoid extract and mitochondrial membrane potential in HeLa cells in vitro',
        abstract:
          'HeLa cell culture assays were performed in vitro at 5, 10 and 20 micromolar. Molecular docking and in silico screening identified a putative binding site.',
        journal: 'Example Journal of Molecular Nutrition',
        year: 2018,
        pubTypes: ['Journal Article'],
      },
      {
        id: 'demo-laundered-3',
        title: 'Oral extract reduces hepatic lipid accumulation in C57BL/6 mice fed a high-fat diet',
        abstract:
          'Male C57BL/6 mice were randomized to a high-fat diet with extract or vehicle for 8 weeks. Hepatic triglyceride content was lower in the treated group. No human participants were studied.',
        journal: 'Example Journal of Animal Physiology',
        year: 2019,
        pubTypes: ['Journal Article'],
      },
      {
        id: 'demo-laundered-4',
        title: 'NMN supplementation improves glucose tolerance in Sprague-Dawley rats',
        abstract:
          'Male Sprague-Dawley rats received nicotinamide mononucleotide by oral gavage for 4 weeks. The treated group showed lower fasting glucose. Rodent pharmacokinetics were measured at 20 mg/kg.',
        journal: 'Example Journal of Rodent Metabolism',
        year: 2020,
        pubTypes: ['Journal Article'],
      },
      {
        id: 'demo-laundered-5',
        title: 'Nutrient blend and perceived energy: a pilot report',
        abstract:
          'We report an in vitro Caco-2 permeability assay together with a descriptive analysis of a consumer group. Preprint, not yet peer-reviewed.',
        journal: 'bioRxiv',
        year: 2024,
        isPreprint: true,
        pubTypes: ['preprint'],
      },
      {
        id: 'demo-laundered-6',
        title: 'An open-label pilot study of a multi-ingredient formula in 14 adults',
        abstract:
          'Fourteen participants took the formula for 30 days in an open-label pilot without a placebo arm. Self-reported energy was recorded by questionnaire. No randomised comparator, no registry number.',
        journal: 'Example Journal of Lifestyle Medicine',
        year: 2022,
        pubTypes: ['Journal Article'],
      },
    ],
  },
  {
    id: 'mixed',
    button: 'Load mixed ingredient-evidence bibliography',
    label: 'Mixed ingredient-evidence bibliography',
    description:
      'Two human randomised trials on single ingredients and one meta-analysis: ingredient-level evidence exists, and no trial of the finished combination is claimed.',
    entries: [
      {
        id: 'demo-mixed-1',
        title:
          'Creatine monohydrate 3 g daily and muscle creatine content in adults: a randomized, double-blind, placebo-controlled trial (NCT04099871)',
        abstract:
          'Randomized, double-blind, placebo-controlled trial in 90 adults over 8 weeks. Participants received 3 g creatine monohydrate daily or placebo. Muscle creatine content was measured by magnetic resonance spectroscopy. The grade tested was monohydrate; funding from a university grant is disclosed.',
        journal: 'Example Journal of Applied Physiology',
        year: 2019,
        pubTypes: ['Journal Article'],
        grants: 1,
      },
      {
        id: 'demo-mixed-2',
        title:
          'L-theanine 200 mg daily and sleep quality in adults: a randomized, double-blind, placebo-controlled trial (UMIN000034567)',
        abstract:
          'Randomized, double-blind, placebo-controlled trial in 100 adults, 8 weeks, 200 mg L-theanine daily. Sleep quality by actigraphy was the primary endpoint. No industry funding declared.',
        journal: 'Example Journal of Sleep Research',
        year: 2020,
        pubTypes: ['Journal Article'],
      },
      {
        id: 'demo-mixed-3',
        title: 'Nutritional interventions and sleep quality in adults: a systematic review and meta-analysis of randomized trials',
        abstract:
          'Systematic review and meta-analysis of 18 randomized controlled trials in adults. Pooled effect on sleep quality was reported with a confidence interval; heterogeneity was high and doses varied across the included trials.',
        journal: 'Example Journal of Evidence Synthesis',
        year: 2023,
        pubTypes: ['Journal Article'],
      },
    ],
  },
];

/** Controlled live test identifier: Okabe et al. 2022, oral NMN in healthy subjects (PMID 35479740). */
export const LIVE_TEST_IDENTIFIERS = [
  { type: 'pmid', value: '35479740', label: 'PMID:35479740' },
];
