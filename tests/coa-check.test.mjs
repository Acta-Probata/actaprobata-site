import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzeCoa, parsePdfDate, toCoaMarkdownReport } from '../src/lib/coa-check.mjs';
import {
  compliantSyntheticPdf,
  flaggedSyntheticPdf,
  imageOnlySyntheticPdf,
  buildSyntheticPdf,
  toPdfDate,
} from '../src/lib/synthetic-pdf.mjs';
import { extractPdf, sha256Hex } from './helpers/pdf-extract.mjs';

const NOW = new Date('2026-12-27T12:00:00Z');

async function analyze(bytes, now = NOW) {
  const extracted = await extractPdf(bytes);
  return analyzeCoa({
    metadata: extracted.metadata,
    text: extracted.text,
    pageCount: extracted.pageCount,
    sizeBytes: bytes.length,
    sha256: sha256Hex(bytes),
    now,
  });
}

test('synthetic PDF writer produces a readable PDF with metadata and text', async () => {
  const bytes = compliantSyntheticPdf();
  assert.equal(String.fromCharCode(...bytes.slice(0, 5)), '%PDF-');
  const extracted = await extractPdf(bytes);
  assert.equal(extracted.pageCount, 1);
  assert.match(extracted.metadata.Creator ?? '', /Acta Probata synthetic test harness/);
  assert.match(extracted.text, /ISO\/IEC 17025/);
  assert.match(toPdfDate('2026-12-01T09:00:00Z'), /^D:20261201090000Z$/);
  assert.equal(parsePdfDate('D:20261201090000Z')?.toISOString(), '2026-12-01T09:00:00.000Z');
});

test('compliant synthetic COA: every check passes, no WARN and no MISSING', async () => {
  const result = await analyze(compliantSyntheticPdf());
  assert.equal(result.summary.WARN, 0);
  assert.equal(result.summary.MISSING, 0);
  const byId = Object.fromEntries(result.checks.map((check) => [check.id, check]));
  assert.equal(byId.sha256.status, 'PASS');
  assert.equal(byId.text_layer.status, 'PASS');
  assert.equal(byId.metadata_edit.status, 'PASS');
  assert.equal(byId.iso_17025.status, 'PASS');
  assert.equal(byId.assay_method.status, 'PASS');
  assert.equal(byId.metals_loq.status, 'PASS');
  assert.equal(byId.batch.status, 'PASS');
  assert.equal(byId.report_age.status, 'PASS');
  assert.equal(byId.microbiology.status, 'PASS');
  assert.match(result.meta.sha256, /^[a-f0-9]{64}$/);
});

test('flagged synthetic COA: edit trace, by-input, high LOQ, missing ISO 17025', async () => {
  const result = await analyze(flaggedSyntheticPdf());
  const byId = Object.fromEntries(result.checks.map((check) => [check.id, check]));
  assert.equal(byId.metadata_edit.status, 'WARN');
  assert.match(byId.metadata_edit.detail, /Canva/);
  assert.match(byId.metadata_edit.detail, /redactions are explicitly disclosed/);
  assert.equal(byId.iso_17025.status, 'MISSING');
  assert.equal(byId.assay_method.status, 'WARN');
  assert.match(byId.assay_method.detail, /By-input qualifier/);
  assert.equal(byId.metals_loq.status, 'WARN');
  assert.match(byId.metals_loq.detail, /0\.5 mg\/kg/);
  assert.equal(byId.batch.status, 'PASS');
  assert.ok(result.summary.WARN >= 3);
  assert.ok(result.summary.MISSING >= 1);
});

test('image-only PDF: text layer WARN and keyword checks skipped', async () => {
  const result = await analyze(imageOnlySyntheticPdf());
  const byId = Object.fromEntries(result.checks.map((check) => [check.id, check]));
  assert.equal(byId.text_layer.status, 'WARN');
  assert.match(byId.text_layer.detail, /Image-only PDF detected — no embedded text layer; automated keyword checks skipped/);
  assert.equal(byId.iso_17025.status, 'INFO');
  assert.equal(byId.iso_17025.detail, 'Skipped: no embedded text layer in this PDF.');
  assert.equal(byId.metals_loq.status, 'INFO');
  assert.equal(byId.metadata_edit.status, 'PASS');
});

test('report older than 18 months is flagged as WARN', async () => {
  const result = await analyze(compliantSyntheticPdf(), new Date('2028-09-01T00:00:00Z'));
  const reportAge = result.checks.find((check) => check.id === 'report_age');
  assert.equal(reportAge.status, 'WARN');
  assert.match(reportAge.detail, /older than 18 months/);
});

test('modification more than 24 hours after creation without editing tool is a WARN', async () => {
  const bytes = buildSyntheticPdf({
    info: {
      Title: 'Certificate of Analysis',
      Creator: 'Generic PDF writer',
      Producer: 'Generic PDF writer',
      CreationDate: '2026-10-01T09:00:00Z',
      ModDate: '2026-10-10T09:00:00Z',
    },
    lines: [
      'Certificate of Analysis',
      'Analysis date: 2026-10-02   Batch: EX-2026-0100',
      'Accreditation: ISO/IEC 17025 certificate 9-8765 (UKAS)',
      'Assay: Vitamin C by HPLC-UV, 100 mg/serving',
      'ICP-MS — Lead < 0.01 mg/kg, Cadmium < 0.01 mg/kg, Mercury < 0.005 mg/kg, Arsenic < 0.02 mg/kg, LOQ 0.01 mg/kg',
      'Microbiology: TAMC 50 cfu/g, TYMC 10 cfu/g, E. coli absent, Salmonella absent, Eur. Ph. 2.6.12',
    ],
  });
  const result = await analyze(bytes, new Date('2026-11-01T00:00:00Z'));
  const edit = result.checks.find((check) => check.id === 'metadata_edit');
  assert.equal(edit.status, 'WARN');
  assert.match(edit.detail, /post-creation modification/);
});

test('Markdown report contains SHA-256, statuses and the tool URL', async () => {
  const result = await analyze(compliantSyntheticPdf());
  const markdown = toCoaMarkdownReport(result, 'sample.pdf');
  assert.match(markdown, new RegExp(result.meta.sha256));
  assert.match(markdown, /Summary: \d+ PASS/);
  assert.match(markdown, /https:\/\/actaprobata\.org\/coa-check\//);
  assert.match(markdown, /sample\.pdf/);
});

test('left-censored encoding: a metal reported as numeric zero with a below-limit qualifier is flagged', async () => {
  const bytes = buildSyntheticPdf({
    info: {
      Title: 'Certificate of Analysis',
      Creator: 'Generic PDF writer',
      Producer: 'Generic PDF writer',
      CreationDate: '2026-10-01T09:00:00Z',
      ModDate: '2026-10-01T09:00:00Z',
    },
    lines: [
      'Certificate of Analysis',
      'Analysis date: 2026-10-02   Batch: EX-2026-0101',
      'Accreditation: ISO/IEC 17025 certificate 9-8765 (UKAS)',
      'Assay: Vitamin C by HPLC-UV, 100 mg/serving',
      'ICP-MS — Lead: 0 mg/kg (below LOQ), Cadmium: 0 mg/kg (below LOQ), LOQ 0.01 mg/kg',
      'Microbiology: TAMC 50 cfu/g, TYMC 10 cfu/g, E. coli absent, Salmonella absent, Eur. Ph. 2.6.12',
    ],
  });
  const result = await analyze(bytes, new Date('2026-11-01T00:00:00Z'));
  const censored = result.checks.find((check) => check.id === 'metals_censored');
  assert.equal(censored.status, 'WARN');
  assert.match(censored.detail, /does not prove zero concentration/);
});

test('left-censored encoding: a compliant < LOQ report passes the censored-encoding check', async () => {
  const result = await analyze(compliantSyntheticPdf());
  const censored = result.checks.find((check) => check.id === 'metals_censored');
  assert.equal(censored.status, 'PASS');
});
