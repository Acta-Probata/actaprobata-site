/**
 * Lexical audit: zero tolerance for the banned editorial vocabulary and for exclamation marks
 * in published prose. Run with `npm run audit:lexical`; exit code 1 on any hit.
 */
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, extname, relative } from 'node:path';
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

// The doctrine quotation in the Charter is reproduced verbatim and is the single allowed exception
// for the word 'fraudulent'; it is not part of the banned list above.
const TARGETS = ['src', 'public', 'DOCTRINE.md', 'README.md'];
const TEXT_EXT = new Set(['.astro', '.md', '.json', '.txt', '.css', '.svg']);
const PROSE_EXT = new Set(['.astro', '.md', '.txt']);

function walk(target, files) {
  const full = join(ROOT, target);
  if (!existsSync(full)) return;
  const info = statSync(full);
  if (info.isFile()) {
    if (TEXT_EXT.has(extname(full))) files.push(full);
    return;
  }
  for (const entry of readdirSync(full)) {
    walk(join(target, entry), files);
  }
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function stripCodeBlocks(text) {
  return text
    .replace(/<!doctype[^>]*>/gi, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<pre[\s\S]*?<\/pre>/gi, '')
    .replace(/```[\s\S]*?```/g, '');
}

const files = [];
for (const target of TARGETS) walk(target, files);

const violations = [];

for (const file of files) {
  const text = readFileSync(file, 'utf8');
  const rel = relative(ROOT, file);

  for (const term of BANNED_TERMS) {
    const pattern = new RegExp(`\\b${escapeRegExp(term)}\\b`, 'i');
    const lines = text.split('\n');
    lines.forEach((line, index) => {
      if (pattern.test(line)) {
        violations.push(`${rel}:${index + 1} banned term "${term}"`);
      }
    });
  }

  if (PROSE_EXT.has(extname(file))) {
    const prose = stripCodeBlocks(text);
    prose.split('\n').forEach((line, index) => {
      if (line.includes('!')) {
        violations.push(`${rel}:${index + 1} exclamation mark in prose`);
      }
    });
  }
}

if (violations.length > 0) {
  console.error(`Lexical audit failed (${violations.length} finding(s)):`);
  for (const violation of violations) console.error(`- ${violation}`);
  process.exit(1);
}

console.log(`Lexical audit passed: ${files.length} files, 0 banned terms, 0 exclamation marks in prose.`);
