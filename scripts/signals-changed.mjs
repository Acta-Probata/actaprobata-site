#!/usr/bin/env node
// Exit status for the weekly workflow: 0 when the committed signals.json and the working copy carry
// the same signals and the same counts (only a timestamp changed), 1 when a signal, a count, a source
// status or an editorial review really changed. Used to keep the cron commit quiet between real updates.

import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const relative = 'src/data/signals.json';

const signature = (value) =>
  JSON.stringify({
    counts: value?.counts,
    sources: value?.sources,
    signals: value?.signals,
  });

let committed = null;
try {
  const raw = execFileSync('git', ['-C', ROOT, 'show', `HEAD:${relative}`], { encoding: 'utf8' });
  committed = JSON.parse(raw);
} catch {
  committed = null;
}

let working = null;
try {
  working = JSON.parse(readFileSync(join(ROOT, relative), 'utf8'));
} catch {
  working = null;
}

if (committed === null || working === null) {
  console.log('signals-changed: no committed baseline, treat as changed');
  process.exit(1);
}

if (signature(committed) === signature(working)) {
  console.log('signals-changed: no change in signals, counts or source status');
  process.exit(0);
}

console.log('signals-changed: signals, counts or source status changed');
process.exit(1);
