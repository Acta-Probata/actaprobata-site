/**
 * Deterministic analysis engine for /coa-check (PDF certificate inspector).
 * Pure functions: no network, no DOM, no pdf.js dependency. Receives the extracted
 * metadata + text layer and returns neutral statuses only: PASS, INFO, WARN, MISSING.
 */

const EDITING_TOOLS = [
  'Adobe Photoshop',
  'Adobe Illustrator',
  'Illustrator',
  'Canva',
  'InDesign',
  'Figma',
  'Smallpdf',
  'iLovePDF',
  'Sejda',
  'PDFescape',
  'Preview',
  'Microsoft Word',
  'Google Docs',
];

const ACCREDITATION_BODIES = [
  'COFRAC',
  'DAkkS',
  'UKAS',
  'ANAB',
  'A2LA',
  'IAS',
  'ACCREDIA',
  'ENAC',
  'RvA',
  'SAS',
  'SCC',
  'BELAC',
  'ILAC-MRA',
];

const METALS = [
  { key: 'lead', label: 'Lead (Pb)', pattern: /\blead\b|\bPb\b/i },
  { key: 'cadmium', label: 'Cadmium (Cd)', pattern: /\bcadmium\b|\bCd\b/i },
  { key: 'mercury', label: 'Mercury (Hg)', pattern: /\bmercury\b|\bHg\b/i },
  { key: 'arsenic', label: 'Arsenic (As)', pattern: /\barsenic\b|\bAs\b/i },
];

const MICROBIOLOGY = [
  { label: 'TAMC', pattern: /TAMC|total aerobic microbial|total plate count/i },
  { label: 'TYMC', pattern: /TYMC|total yeast|yeast|mold/i },
  { label: 'E. coli', pattern: /E\.?\s?coli/i },
  { label: 'Salmonella', pattern: /salmonella/i },
  { label: 'Staphylococcus', pattern: /staphylococcus/i },
  { label: 'Pharmacopoeial reference', pattern: /Eur\.?\s?Ph\.?|European Pharmacopoeia|USP\s*<2021>|USP\s*2021/i },
];

/** Parse a PDF date string such as D:20261201090000Z (and ISO 8601) into a UTC Date, or null. */
export function parsePdfDate(value) {
  if (!value || typeof value !== 'string') return null;
  const pdf = /^D:(\d{4})(\d{2})?(\d{2})?(\d{2})?(\d{2})?(\d{2})?/.exec(value.trim());
  if (pdf) {
    const [, y, mo = '01', d = '01', h = '00', mi = '00', s = '00'] = pdf;
    const date = new Date(Date.UTC(Number(y), Number(mo) - 1, Number(d), Number(h), Number(mi), Number(s)));
    return Number.isNaN(date.getTime()) ? null : date;
  }
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function monthsBetween(from, to) {
  return (to.getTime() - from.getTime()) / (1000 * 60 * 60 * 24 * 30.4375);
}

function pushCheck(checks, check) {
  checks.push(check);
}

/**
 * Analyse an extracted PDF certificate.
 * @param {object} input
 * @param {Record<string, unknown>} [input.metadata]  PDF Info dictionary (Creator, Producer, CreationDate, ModDate, ...)
 * @param {string} [input.text]                        Concatenated text layer of all pages
 * @param {number} [input.pageCount]
 * @param {number} [input.sizeBytes]
 * @param {string} [input.sha256]                      Lowercase hex SHA-256 of the file
 * @param {number|Date} [input.now]                    Reference instant for report-age arithmetic
 */
export function analyzeCoa(input) {
  const metadata = input.metadata ?? {};
  const text = String(input.text ?? '');
  const pageCount = Number(input.pageCount ?? 0);
  const sizeBytes = Number(input.sizeBytes ?? 0);
  const sha256 = String(input.sha256 ?? '');
  const now = input.now instanceof Date ? input.now : new Date(input.now ?? Date.now());

  const checks = [];
  const compact = text.replace(/\s+/g, ' ').trim();
  const hasTextLayer = compact.length >= 40;
  const noText = !hasTextLayer;

  // 1 · Cryptographic fingerprint and file integrity
  pushCheck(checks, {
    id: 'sha256',
    family: 'Integrity',
    label: 'SHA-256 fingerprint',
    status: sha256 ? 'PASS' : 'INFO',
    detail: sha256
      ? `SHA-256 computed locally: ${sha256}`
      : 'SHA-256 could not be computed for this file.',
  });

  pushCheck(checks, {
    id: 'text_layer',
    family: 'Integrity',
    label: 'Embedded text layer',
    status: hasTextLayer ? 'PASS' : 'WARN',
    detail: hasTextLayer
      ? `Text layer extracted: ${compact.length} characters over ${pageCount} page(s).`
      : 'Image-only PDF detected — no embedded text layer; automated keyword checks skipped.',
  });

  const skipped = (id, family, label) => ({
    id,
    family,
    label,
    status: 'INFO',
    detail: 'Skipped: no embedded text layer in this PDF.',
  });

  // 2 · PDF metadata and post-issuance editing trace
  const creator = String(metadata.Creator ?? '');
  const producer = String(metadata.Producer ?? '');
  const toolHits = EDITING_TOOLS.filter((tool) => {
    const needle = tool.toLowerCase();
    return creator.toLowerCase().includes(needle) || producer.toLowerCase().includes(needle);
  });
  const creation = parsePdfDate(String(metadata.CreationDate ?? ''));
  const modification = parsePdfDate(String(metadata.ModDate ?? ''));
  const deltaHours = creation && modification ? (modification.getTime() - creation.getTime()) / 3600000 : null;
  const deltaDays = deltaHours === null ? null : Math.round((deltaHours / 24) * 10) / 10;

  if (toolHits.length > 0) {
    const toolList = [...new Set(toolHits)].join(', ');
    pushCheck(checks, {
      id: 'metadata_edit',
      family: 'Metadata',
      label: 'Post-issuance editing trace',
      status: 'WARN',
      detail:
        `Document metadata indicates post-creation modification or export via ${toolList}. ` +
        'Legitimate brands sometimes open laboratory PDFs to redact contract manufacturer identities; ' +
        'verify whether redactions are explicitly disclosed and confirm the report reference directly with the laboratory.',
      extra: deltaDays === null ? 'Timestamp delta not computable.' : `ModDate - CreationDate = ${deltaDays} day(s).`,
    });
  } else if (deltaHours !== null && deltaHours > 24) {
    pushCheck(checks, {
      id: 'metadata_edit',
      family: 'Metadata',
      label: 'Post-issuance editing trace',
      status: 'WARN',
      detail:
        `Document metadata indicates post-creation modification: ModDate is ${deltaDays} day(s) after CreationDate. ` +
        'Legitimate brands sometimes open laboratory PDFs to redact contract manufacturer identities; ' +
        'verify whether redactions are explicitly disclosed and confirm the report reference directly with the laboratory.',
    });
  } else if (deltaHours === null) {
    pushCheck(checks, {
      id: 'metadata_edit',
      family: 'Metadata',
      label: 'Post-issuance editing trace',
      status: 'INFO',
      detail: 'CreationDate or ModDate not present in the metadata: timestamp delta not computable; no editing tool detected.',
    });
  } else {
    pushCheck(checks, {
      id: 'metadata_edit',
      family: 'Metadata',
      label: 'Post-issuance editing trace',
      status: 'PASS',
      detail: `No editing tool detected in Creator/Producer; ModDate - CreationDate = ${Math.round(deltaHours * 10) / 10} h.`,
    });
  }

  // 3 · ISO/IEC 17025 accreditation signals
  if (noText) {
    pushCheck(checks, skipped('iso_17025', 'Accreditation', 'ISO/IEC 17025 accreditation signals'));
  } else {
    const isoMention = /17025/.test(compact);
    const body = ACCREDITATION_BODIES.find((name) => new RegExp(`\\b${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(compact));
    const certMatch =
      /\bcertificate\s*(?:no\.?|number|#)?\s*[:\-]?\s*([A-Za-z0-9][A-Za-z0-9\-\/\.]{2,})/i.exec(compact) ||
      /\b(?:cert\.?|accr\.?)\s*(?:no\.?|number|#)\s*[:\-]?\s*([A-Za-z0-9][A-Za-z0-9\-\/\.]{2,})/i.exec(compact) ||
      /\b\d{1,2}-\d{3,5}\b/.exec(compact);
    if (!isoMention) {
      pushCheck(checks, {
        id: 'iso_17025',
        family: 'Accreditation',
        label: 'ISO/IEC 17025 accreditation signals',
        status: 'MISSING',
        detail: 'No ISO/IEC 17025 reference detected in the text layer.',
      });
    } else if (body || certMatch) {
      pushCheck(checks, {
        id: 'iso_17025',
        family: 'Accreditation',
        label: 'ISO/IEC 17025 accreditation signals',
        status: 'PASS',
        detail:
          `ISO/IEC 17025 reference with ${body ? `accreditation body ${body}` : 'accreditation signal'}` +
          `${certMatch ? ` and identifier ${certMatch[1] ?? certMatch[0]}` : ''}.`,
      });
    } else {
      pushCheck(checks, {
        id: 'iso_17025',
        family: 'Accreditation',
        label: 'ISO/IEC 17025 accreditation signals',
        status: 'WARN',
        detail: 'ISO/IEC 17025 is mentioned in the text but no accreditation body or certificate number was detected.',
      });
    }
  }

  // 4 · Active assay vs contaminants-only / by-input signals (AP-M04)
  if (noText) {
    pushCheck(checks, skipped('assay_method', 'Assay', 'Active assay vs by-input signals (AP-M04)'));
  } else {
    const methodHits = [
      /\bHPLC\b/i,
      /\bUHPLC\b/i,
      /\bUPLC\b/i,
      /\bLC-MS(?:\/MS)?\b/i,
      /\bGC-MS\b/i,
      /\bICP-OES\b/i,
      /\bNMR\b/i,
      /\bELISA\b/i,
    ]
      .map((pattern) => pattern.exec(compact))
      .filter(Boolean)
      .map((match) => match[0].toUpperCase());
    const byInput = /(confirmed by input|by[\s-]+input|formulated|theoretical)/i.test(compact);
    const assayWord = /\b(assay|potency)\b/i.test(compact);

    if (methodHits.length > 0) {
      const uniq = [...new Set(methodHits)].join(', ');
      pushCheck(checks, {
        id: 'assay_method',
        family: 'Assay',
        label: 'Active assay vs by-input signals (AP-M04)',
        status: 'PASS',
        detail: `Analytical method(s) detected in the text: ${uniq}.${byInput ? ' A by-input qualifier is also present.' : ''}`,
        ref: { label: 'AP-M04', href: '/specs/ap-m04/' },
      });
    } else if (byInput) {
      pushCheck(checks, {
        id: 'assay_method',
        family: 'Assay',
        label: 'Active assay vs by-input signals (AP-M04)',
        status: 'WARN',
        detail:
          'By-input qualifier detected without a measured assay method. A by-input confirmation does not verify the content of chemically defined, assayable molecules; it can be admissible on complex botanical matrices when contaminants, microbiology and measurable markers are assayed on the finished lot.',
        ref: { label: 'AP-M04', href: '/specs/ap-m04/' },
      });
    } else if (assayWord) {
      pushCheck(checks, {
        id: 'assay_method',
        family: 'Assay',
        label: 'Active assay vs by-input signals (AP-M04)',
        status: 'INFO',
        detail: 'Assay wording present, but no analytical method name (HPLC, UPLC, LC-MS, GC-MS, ICP-OES, NMR, ELISA) was detected.',
        ref: { label: 'AP-M04', href: '/specs/ap-m04/' },
      });
    } else {
      pushCheck(checks, {
        id: 'assay_method',
        family: 'Assay',
        label: 'Active assay vs by-input signals (AP-M04)',
        status: 'MISSING',
        detail: 'No active assay method and no by-input qualifier detected in the text layer.',
        ref: { label: 'AP-M04', href: '/specs/ap-m04/' },
      });
    }
  }

  // 5 · Heavy metals and LOQ sensitivity (AP-M05)
  if (noText) {
    pushCheck(checks, skipped('metals_loq', 'Metals', 'Heavy metals and LOQ sensitivity (AP-M05)'));
  } else {
    const foundMetals = METALS.filter((metal) => metal.pattern.test(compact));
    const icpms = /\bICP-MS\b/i.test(compact);
    const values = [];
    for (const match of compact.matchAll(/<\s*(\d+(?:[.,]\d+)?)\s*(?:ppm|mg\s*\/\s*kg)/gi)) {
      values.push(Number(match[1].replace(',', '.')));
    }
    for (const match of compact.matchAll(
      /(?:LOQ|LOD|RL|reporting limit|limit of quantification|limit of detection)[^.;\n]{0,40}?(\d+(?:[.,]\d+)?)\s*(?:ppm|mg\s*\/\s*kg)/gi,
    )) {
      values.push(Number(match[1].replace(',', '.')));
    }
    const numeric = [...new Set(values)].filter((value) => Number.isFinite(value));
    const high = numeric.filter((value) => value >= 0.5);

    if (foundMetals.length === 0) {
      pushCheck(checks, {
        id: 'metals_loq',
        family: 'Metals',
        label: 'Heavy metals and LOQ sensitivity (AP-M05)',
        status: 'MISSING',
        detail: 'None of the four elemental contaminants (Pb, Cd, Hg, As) was detected in the text layer.',
        ref: { label: 'AP-M05', href: '/specs/ap-m05/' },
      });
    } else if (high.length > 0) {
      pushCheck(checks, {
        id: 'metals_loq',
        family: 'Metals',
        label: 'Heavy metals and LOQ sensitivity (AP-M05)',
        status: 'WARN',
        detail:
          `A detection limit at or above 0.5 mg/kg (ppm) was detected for ${foundMetals.map((metal) => metal.label).join(', ')} ` +
          `(values: ${high.join(', ')} mg/kg). A 0.5 mg/kg LOQ on a 12 g/day serving can imply up to 6 µg/day, above the ` +
          'USP <2232> permitted daily exposure for lead (5 µg/day). A high LOQ can make compliance unprovable depending on the serving size.',
        ref: { label: 'AP-M05', href: '/specs/ap-m05/' },
      });
    } else if (numeric.length > 0) {
      pushCheck(checks, {
        id: 'metals_loq',
        family: 'Metals',
        label: 'Heavy metals and LOQ sensitivity (AP-M05)',
        status: 'PASS',
        detail:
          `Metals reported with a limit of quantification below 0.5 mg/kg (lowest value ${Math.min(...numeric)} mg/kg)` +
          `${icpms ? '; ICP-MS method stated' : ''}.`,
        ref: { label: 'AP-M05', href: '/specs/ap-m05/' },
      });
    } else {
      pushCheck(checks, {
        id: 'metals_loq',
        family: 'Metals',
        label: 'Heavy metals and LOQ sensitivity (AP-M05)',
        status: 'INFO',
        detail: 'Metals are reported without a quantified LOQ/LOD expression in the text layer.',
        ref: { label: 'AP-M05', href: '/specs/ap-m05/' },
      });
    }
  }

  // 5b · Left-censored metal results encoded as numeric zero (v1.0.1)
  if (noText) {
    pushCheck(checks, skipped('metals_censored', 'Metals', 'Left-censored metal encoding (< LOQ)'));
  } else {
    const zeroEncoded = [];
    for (const match of compact.matchAll(/0(?:[.,]0+)?\s*(?:ppm|mg\s*\/\s*kg)/gi)) {
      const before = compact.slice(Math.max(0, match.index - 3), match.index);
      if (/[<\d.,]/.test(before.slice(-1))) continue;
      zeroEncoded.push(match[0].trim());
    }
    const belowLimit = /<\s*\d|below (?:the )?(?:limit|loq)|not detected|\bND\b|<\s*LOQ/i.test(compact);
    if (zeroEncoded.length > 0 && belowLimit) {
      pushCheck(checks, {
        id: 'metals_censored',
        family: 'Metals',
        label: 'Left-censored metal encoding (< LOQ)',
        status: 'WARN',
        detail:
          `A metal result is reported as numeric zero (${zeroEncoded.join(', ')}) while the document also carries a below-limit qualifier. ` +
          "A left-censored result (< LOQ) should be encoded as null with qualifier '<LOQ' rather than numeric zero, because '< LOQ' does not prove zero concentration.",
        ref: { label: 'AP-M05', href: '/specs/ap-m05/' },
      });
    } else {
      pushCheck(checks, {
        id: 'metals_censored',
        family: 'Metals',
        label: 'Left-censored metal encoding (< LOQ)',
        status: 'PASS',
        detail: 'No metal result is encoded as numeric zero alongside a below-limit qualifier.',
        ref: { label: 'AP-M05', href: '/specs/ap-m05/' },
      });
    }
  }

  // 6 · Batch traceability, report age and microbiology
  if (noText) {
    pushCheck(checks, skipped('batch', 'Traceability', 'Batch / lot traceability'));
    pushCheck(checks, skipped('report_age', 'Traceability', 'Report age'));
    pushCheck(checks, skipped('microbiology', 'Traceability', 'Microbiology markers'));
  } else {
    const batch =
      /\b(?:batch|lot)\b[^\n]{0,14}?(?:[:#]|\bno\.?\b|\bnumber\b)\s*([A-Za-z0-9][A-Za-z0-9\-\/\.]{2,})/i.exec(compact) ||
      /\b(?:batch|lot)\b\s+([A-Z0-9][A-Z0-9\-\/\.]{3,})/.exec(compact);
    pushCheck(checks, {
      id: 'batch',
      family: 'Traceability',
      label: 'Batch / lot traceability',
      status: batch ? 'PASS' : 'MISSING',
      detail: batch
        ? `Batch or lot identifier detected: ${batch[1]}.`
        : 'No batch or lot identifier detected in the text layer.',
    });

    const explicitDate =
      /(?:analysis|report|test|issue)\s*date[^\n]{0,12}?(\d{4}-\d{2}-\d{2})/i.exec(compact) ||
      /\b(20\d{2}-\d{2}-\d{2})\b/.exec(compact);
    const reportDate = explicitDate ? parsePdfDate(explicitDate[1]) : creation;
    if (!reportDate) {
      pushCheck(checks, {
        id: 'report_age',
        family: 'Traceability',
        label: 'Report age',
        status: 'INFO',
        detail: 'No analysis date detected in the text layer or the metadata.',
      });
    } else {
      const age = monthsBetween(reportDate, now);
      const ageRounded = Math.max(0, Math.round(age * 10) / 10);
      pushCheck(checks, {
        id: 'report_age',
        family: 'Traceability',
        label: 'Report age',
        status: age > 18 ? 'WARN' : 'PASS',
        detail:
          age > 18
            ? `Report or analysis date ${reportDate.toISOString().slice(0, 10)} is ${Math.round(age)} months old (older than 18 months); confirm the document covers the current lot.`
            : `Report or analysis date ${reportDate.toISOString().slice(0, 10)} is ${ageRounded} month(s) old.`,
      });
    }

    const micro = MICROBIOLOGY.filter((marker) => marker.pattern.test(compact)).map((marker) => marker.label);
    pushCheck(checks, {
      id: 'microbiology',
      family: 'Traceability',
      label: 'Microbiology markers',
      status: micro.length >= 2 ? 'PASS' : micro.length === 1 ? 'INFO' : 'MISSING',
      detail:
        micro.length > 0
          ? `Microbiological markers detected: ${micro.join(', ')}.`
          : 'No microbiological marker detected in the text layer.',
    });
  }

  const summary = { PASS: 0, INFO: 0, WARN: 0, MISSING: 0 };
  for (const check of checks) summary[check.status] = (summary[check.status] ?? 0) + 1;

  return {
    checks,
    summary,
    meta: {
      sha256,
      sizeBytes,
      pageCount,
      title: metadata.Title ?? null,
      author: metadata.Author ?? null,
      creator: metadata.Creator ?? null,
      producer: metadata.Producer ?? null,
      creationDate: metadata.CreationDate ?? null,
      modDate: metadata.ModDate ?? null,
      textLength: compact.length,
    },
    generatedAt: now.toISOString(),
  };
}

/** Build the user-facing summary used by the Markdown export. */
export function toCoaMarkdownReport(result, sourceName = 'document.pdf') {
  const rows = result.checks.map((check) => `| ${check.id} | ${check.label} | ${check.status} | ${check.detail.replace(/\|/g, '/')} |`);
  return [
    '## Acta Probata — COA PDF inspection report',
    '',
    `File: ${sourceName}`,
    `SHA-256: ${result.meta.sha256 || 'not computed'}`,
    `Pages: ${result.meta.pageCount} · Size: ${result.meta.sizeBytes} bytes`,
    `Creator: ${result.meta.creator ?? 'not set'} · Producer: ${result.meta.producer ?? 'not set'}`,
    `CreationDate: ${result.meta.creationDate ?? 'not set'} · ModDate: ${result.meta.modDate ?? 'not set'}`,
    '',
    `Summary: ${result.summary.PASS} PASS · ${result.summary.INFO} INFO · ${result.summary.WARN} WARN · ${result.summary.MISSING} MISSING`,
    '',
    '| Control | Check | Status | Detail |',
    '| --- | --- | --- | --- |',
    ...rows,
    '',
    'Method: https://actaprobata.org/coa-check/ · Standard: https://actaprobata.org/standards/opencoa/',
    'Statuses are technical observations about the document, not medical advice and not a statement about product safety.',
    '',
  ].join('\n');
}
