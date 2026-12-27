/**
 * Minimal, dependency-free PDF writer used for the synthetic demo documents of /coa-check
 * and for the automated tests. Produces uncompressed PDF 1.4 files with an Info dictionary
 * (Title, Author, Creator, Producer, CreationDate, ModDate) and a text layer per page.
 */

/** Escape a string for a PDF literal string. */
function escapePdfText(value) {
  return String(value).replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
}

/** Convert an ISO date (YYYY-MM-DD or YYYY-MM-DDTHH:MM:SS) to a PDF date string. */
export function toPdfDate(iso) {
  if (!iso) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2}))?)?/.exec(String(iso));
  if (!m) return null;
  const [, y, mo, d, h = '00', mi = '00', s = '00'] = m;
  return `D:${y}${mo}${d}${h}${mi}${s}Z`;
}

/** Encode a string as latin1 bytes (isomorphic: browser and Node). */
function latin1Bytes(text) {
  const out = new Uint8Array(text.length);
  for (let i = 0; i < text.length; i += 1) out[i] = text.charCodeAt(i) & 0xff;
  return out;
}

function wrapLines(lines, maxChars = 96) {
  const out = [];
  for (const raw of lines) {
    const text = String(raw);
    if (text.length <= maxChars) {
      out.push(text);
      continue;
    }
    const words = text.split(/\s+/);
    let current = '';
    for (const word of words) {
      if ((current + ' ' + word).trim().length > maxChars) {
        if (current) out.push(current);
        current = word;
      } else {
        current = (current + ' ' + word).trim();
      }
    }
    if (current) out.push(current);
  }
  return out;
}

function contentStreamForLines(lines) {
  if (!lines.length) {
    // A page with no text operators: geometry only (equivalent to a scanned image page).
    return '0.5 w 40 40 m 555 40 l S\n';
  }
  const ops = ['BT', '/F1 11 Tf', '14 TL', '50 800 Td'];
  for (const line of lines) {
    ops.push(`(${escapePdfText(line)}) Tj T*`);
  }
  ops.push('ET');
  return ops.join('\n') + '\n';
}

/**
 * Build a minimal PDF.
 * @param {object} spec
 * @param {Record<string, string>} [spec.info]  Title, Author, Creator, Producer, CreationDate, ModDate (ISO dates)
 * @param {string[]} [spec.lines]               Text lines placed on the first page
 * @param {string[][]} [spec.pages]             Optional explicit pages of text lines (overrides lines)
 * @param {string[]} [spec.extraPages]          Additional pages appended as given (array of text-line arrays)
 */
export function buildSyntheticPdf(spec) {
  const info = spec.info ?? {};
  const pageLines = [];

  if (Array.isArray(spec.pages) && spec.pages.length > 0) {
    for (const page of spec.pages) pageLines.push(page);
  } else {
    pageLines.push(spec.lines ?? []);
  }
  if (Array.isArray(spec.extraPages)) {
    for (const page of spec.extraPages) pageLines.push(page);
  }

  const objects = [];
  const addObject = (body) => {
    objects.push(body);
    return objects.length; // 1-based object number
  };

  const catalogId = addObject('<< /Type /Catalog /Pages 2 0 R >>');
  const pagesId = addObject('PLACEHOLDER'); // filled after the pages exist
  const fontId = addObject('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');

  const pageIds = [];
  for (const page of pageLines) {
    const content = contentStreamForLines(wrapLines(page));
    const contentId = addObject(
      `<< /Length ${latin1Bytes(content).length} >>\nstream\n${content}endstream`,
    );
    const pageId = addObject(
      `<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 ${fontId} 0 R >> >> /Contents ${contentId} 0 R >>`,
    );
    pageIds.push(pageId);
  }

  objects[pagesId - 1] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageIds.length} >>`;

  const infoEntries = [
    ['Title', info.Title],
    ['Author', info.Author],
    ['Creator', info.Creator],
    ['Producer', info.Producer],
    ['CreationDate', toPdfDate(info.CreationDate)],
    ['ModDate', toPdfDate(info.ModDate)],
  ].filter(([, value]) => value !== undefined && value !== null && value !== '');

  let infoId = null;
  if (infoEntries.length > 0) {
    const body = infoEntries.map(([key, value]) => `/${key} (${escapePdfText(value)})`).join(' ');
    infoId = addObject(`<< ${body} >>`);
  }

  const chunks = [];
  let offset = 0;
  const push = (text) => {
    const buffer = latin1Bytes(text);
    chunks.push(buffer);
    offset += buffer.length;
  };

  push('%PDF-1.4\n%\u00e2\u00e3\u00cf\u00d3\n');
  const offsets = [0];
  objects.forEach((body, index) => {
    offsets.push(offset);
    push(`${index + 1} 0 obj\n${body}\nendobj\n`);
  });

  const xrefOffset = offset;
  const size = objects.length + 1;
  let xref = `xref\n0 ${size}\n0000000000 65535 f \n`;
  for (let i = 1; i < size; i += 1) {
    xref += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  push(xref);
  push(`trailer\n<< /Size ${size} /Root ${catalogId} 0 R${infoId ? ` /Info ${infoId} 0 R` : ''} >>\nstartxref\n${xrefOffset}\n%%EOF\n`);

  const out = new Uint8Array(offset);
  let cursor = 0;
  for (const chunk of chunks) {
    out.set(chunk, cursor);
    cursor += chunk.length;
  }
  return out;
}

/** Synthetic compliant COA fixture (generic names only). */
export function compliantSyntheticPdf() {
  return buildSyntheticPdf({
    info: {
      Title: 'Certificate of Analysis - Example Formula (batch EX-2026-0001)',
      Author: 'Example Analytical Laboratory',
      Creator: 'Acta Probata synthetic test harness',
      Producer: 'Acta Probata synthetic test harness',
      CreationDate: '2026-12-01T09:00:00Z',
      ModDate: '2026-12-01T09:00:00Z',
    },
    lines: [
      'CERTIFICATE OF ANALYSIS',
      'Document: EXLAB-2026-0412   Analysis date: 2026-12-01',
      'Product: Example Formula   Brand: Example Brand',
      'Batch / Lot: EX-2026-0001   Manufacture date: 2026-11-02',
      'Laboratory: Example Analytical Laboratory, Ireland',
      'Accreditation: ISO/IEC 17025:2017 - certificate 1-2345 (COFRAC, ILAC-MRA signatory)',
      'Assay: Vitamin C (L-ascorbic acid) by HPLC-UV - measured 78.4 mg/serving against a claim of 80 mg/serving',
      'Assay: Magnesium by ICP-OES - measured 97.2 mg/serving against a claim of 100 mg/serving',
      'Heavy metals by ICP-MS (EN 15763):',
      'Lead (Pb) < 0.01 mg/kg   Cadmium (Cd) < 0.01 mg/kg',
      'Mercury (Hg) < 0.005 mg/kg   Arsenic (As) < 0.02 mg/kg - LOQ 0.01 mg/kg',
      'Microbiology (Ph. Eur. 2.6.12 / 2.6.13): TAMC 100 cfu/g, TYMC 10 cfu/g,',
      'E. coli absent in 1 g, Salmonella absent in 10 g, Staphylococcus aureus absent in 1 g',
      'Report issued by Example Analytical Laboratory under ISO/IEC 17025 accreditation.',
    ],
  });
}

/** Synthetic flagged COA fixture: edited export, by-input only, insensitive LOQ. */
export function flaggedSyntheticPdf() {
  return buildSyntheticPdf({
    info: {
      Title: 'Certificate of Analysis - Example Raw Ingredient (batch EX-RM-2026-0002)',
      Author: 'Example Brand',
      Creator: 'Canva',
      Producer: 'Canva',
      CreationDate: '2026-08-01T10:00:00Z',
      ModDate: '2026-11-29T10:00:00Z',
    },
    lines: [
      'CERTIFICATE OF ANALYSIS',
      'Product: Example Raw Ingredient   Brand: Example Brand',
      'Batch / Lot: EX-RM-2026-0002   Analysis date: 2026-11-20',
      'Assay: Example dry extract, 500 mg/serving - Confirmed by Input',
      'Contaminants: Lead < 0.5 ppm   Cadmium < 0.5 ppm   Mercury < 0.5 ppm   Arsenic < 0.5 ppm',
      'Microbiology: E. coli absent in 1 g, Salmonella absent in 10 g',
    ],
  });
}

/** Synthetic PDF with no text layer (geometry only): represents a scanned document. */
export function imageOnlySyntheticPdf() {
  return buildSyntheticPdf({
    info: {
      Title: 'Scanned certificate',
      Author: 'Example Brand',
      Creator: 'Scanner 1.0',
      Producer: 'Scanner 1.0',
      CreationDate: '2026-12-01T09:00:00Z',
      ModDate: '2026-12-01T09:00:00Z',
    },
    lines: [],
  });
}
