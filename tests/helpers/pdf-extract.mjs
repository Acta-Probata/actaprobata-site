/**
 * Node-side PDF text/metadata extraction used by the automated tests only.
 * The browser page uses pdfjs-dist directly with the bundled worker.
 */
import { createHash } from 'node:crypto';
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs';

export async function extractPdf(bytes) {
  const doc = await pdfjs.getDocument({ data: new Uint8Array(bytes), useSystemFonts: true, disableFontFace: true }).promise;
  const meta = await doc.getMetadata();
  let text = '';
  for (let pageNumber = 1; pageNumber <= doc.numPages; pageNumber += 1) {
    const page = await doc.getPage(pageNumber);
    const content = await page.getTextContent();
    text += content.items.map((item) => `${item.str}${item.hasEOL ? '\n' : ' '}`).join('');
  }
  return { metadata: meta.info ?? {}, text, pageCount: doc.numPages };
}

export function sha256Hex(bytes) {
  return createHash('sha256').update(bytes).digest('hex');
}
