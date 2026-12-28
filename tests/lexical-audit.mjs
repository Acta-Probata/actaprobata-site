/**
 * Lexical audit: zero tolerance for the banned editorial vocabulary, for competitor brand names
 * and for exclamation marks in published prose. Scans actaprobata-site and, when present, the
 * OpenCOA standard repository (/root/opencoa). Run with `npm run audit:lexical`.
 */
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, extname, relative, isAbsolute } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));

// Canonical banned list. Single words are matched on word boundaries, phrases as substrings.
export const BANNED_TERMS = [
  'scam',
  'fake',
  'fraud',
  'shady',
  'snake oil',
  'busted',
  'garbage',
  'trash',
  'con',
  'exposed',
  'ripoff',
  'shocking',
  'dirty secret',
  'watch out',
  'red flag alert',
];

// Competitor brand names that must never appear (case-sensitive whole words).
export const COMPETITOR_BRANDS = [
  'Thorne',
  'NOW Foods',
  'Nature Made',
  'Centrum',
  'Optimum Nutrition',
  'Garden of Life',
  'Pure Encapsulations',
  'Solgar',
  'Swisse',
  'Vitabiotics',
  'Myprotein',
  'Arkopharma',
  'Nutri&Co',
  'D-LAB',
  'Alvityl',
  'Granions',
  'Biocyte',
];

// The doctrine quotation in the Charter is reproduced verbatim and is the single allowed exception
// for the word 'fraudulent'; it is not part of the banned list above.
const TARGETS = ['src', 'public', 'DOCTRINE.md', 'README.md', 'tests'];
const TEXT_EXT = new Set(['.astro', '.md', '.json', '.txt', '.css', '.svg', '.mjs']);
const PROSE_EXT = new Set(['.astro', '.md', '.txt']);

// Primary-source quotations are not editorial prose: the verbatim text of the EU register of
// health claims and of the consolidated regulations is kept unedited in the core tables.
const VERBATIM_SOURCES = ['/public/api/v1/core/', '/src/data/core/', '/data/imports/'];

function walk(target, files) {
  const full = isAbsolute(target) ? target : join(ROOT, target);
  if (VERBATIM_SOURCES.some((marker) => full.includes(marker))) return;
  if (!existsSync(full)) return;
  const info = statSync(full);
  if (info.isFile()) {
    if (TEXT_EXT.has(extname(full))) files.push({ file: full, label: isAbsolute(target) ? full : relative(ROOT, full) });
    return;
  }
  for (const entry of readdirSync(full)) {
    walk(join(full, entry), files);
  }
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function stripCodeBlocks(text) {
  return text
    .replace(/<!doctype[^>]*>/gi, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<pre[\s\S]*?<\/pre>/gi, '')
    .replace(/```[\s\S]*?```/g, '');
}

const files = [];
for (const target of TARGETS) walk(target, files);

// Second repository: the OpenCOA standard package (optional outside the VPS).
const OPENCOA_REPO = process.env.OPENCOA_REPO || '/root/opencoa';
if (existsSync(OPENCOA_REPO)) walk(OPENCOA_REPO, files);

const violations = [];
const skipExclamation = (label) => label.includes('tests/') || label.includes('lexical-audit');

for (const { file, label } of files) {
  const text = readFileSync(file, 'utf8');

  for (const term of BANNED_TERMS) {
    if (label.includes('lexical-audit')) break;
    const pattern = new RegExp(`\\b${escapeRegExp(term)}\\b`, 'i');
    const lines = text.split('\n');
    lines.forEach((line, index) => {
      if (pattern.test(line)) {
        violations.push(`${label}:${index + 1} banned term "${term}"`);
      }
    });
  }

  // Brand list is skipped inside this audit file itself (it holds the list).
  if (!skipExclamation(label)) {
    for (const brand of COMPETITOR_BRANDS) {
      const pattern = new RegExp(`(?<![A-Za-z0-9])${escapeRegExp(brand)}(?![A-Za-z0-9])`);
      text.split('\n').forEach((line, index) => {
        if (pattern.test(line)) {
          violations.push(`${label}:${index + 1} competitor brand "${brand}"`);
        }
      });
    }
  }

  if (PROSE_EXT.has(extname(file)) && !label.includes('tests/') && !/\/ocr\/LICENSE/.test(label)) {
    const prose = stripCodeBlocks(text);
    prose.split('\n').forEach((line, index) => {
      if (line.includes('!')) {
        violations.push(`${label}:${index + 1} exclamation mark in prose`);
      }
    });
  }
}

if (violations.length > 0) {
  console.error(`Lexical audit failed (${violations.length} finding(s)):`);
  for (const violation of violations) console.error(`- ${violation}`);
  process.exit(1);
}

console.log(
  `Lexical audit passed: ${files.length} files, 0 banned terms, 0 competitor brand names, 0 exclamation marks in prose.`,
);
