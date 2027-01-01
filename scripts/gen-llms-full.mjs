/**
 * Generates llms-full.txt: one structured Markdown document with the Charter, the OpenCOA v1.0
 * specification, the six pillar pages and the published AP-M specifications (AP-M01 to the last published id).
 * The text is converted from the rendered HTML in dist/ (runs as postbuild) and mirrored to
 * public/llms-full.txt so that the test suite and the next build read the same file.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { API_VERSION, AUDIT_PROTOCOL_VERSION, OPENCOA_STANDARD, PILLARS, SITE, SPECIFICATIONS } from '../src/data/api-source.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIST = join(ROOT, 'dist');

if (!existsSync(DIST)) {
  console.log('llms-full: dist/ absent, skipped (run npm run build first).');
  process.exit(0);
}

const decode = (value) =>
  value
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(Number(dec)))
    .replace(/&nbsp;/g, ' ')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;|&#39;/g, "'")
    .replace(/&amp;/g, '&');

function inline(html) {
  let s = html;
  s = s.replace(/<a\s+[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g, (_, href, text) => {
    const url = href.startsWith('http') ? href : `https://actaprobata.org${href}`;
    return `[${text.replace(/<[^>]+>/g, '').trim()}](${url})`;
  });
  s = s.replace(/<code[^>]*>([\s\S]*?)<\/code>/g, (_, text) => `\`${text.replace(/<[^>]+>/g, '')}\``);
  s = s.replace(/<(strong|b)>([\s\S]*?)<\/\1>/g, (_, _tag, text) => `**${text.replace(/<[^>]+>/g, '')}**`);
  s = s.replace(/<sup[^>]*>([\s\S]*?)<\/sup>/g, '^$1');
  s = s.replace(/<[^>]+>/g, '');
  return decode(s).replace(/\s+/g, ' ').trim();
}

function convertTable(body) {
  const rows = [...body.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)].map((match) => match[1]);
  const lines = [];
  rows.forEach((row, index) => {
    const cells = [...row.matchAll(/<t[hd][^>]*>([\s\S]*?)<\/t[hd]>/g)].map((match) =>
      inline(match[1]).replace(/\|/g, '\\|'),
    );
    lines.push(`| ${cells.join(' | ')} |`);
    if (index === 0) lines.push(`| ${cells.map(() => '---').join(' | ')} |`);
  });
  return `\n\n${lines.join('\n')}\n\n`;
}

function convertMain(html) {
  let s = html;
  s = s.replace(/<main[^>]*>/, '').replace(/<\/main>\s*$/, '');
  s = s.replace(/<nav[\s\S]*?<\/nav>/g, '');
  s = s.replace(/<script[\s\S]*?<\/script>/g, '');
  s = s.replace(/<style[\s\S]*?<\/style>/g, '');
  s = s.replace(/<form[\s\S]*?<\/form>/g, '');
  s = s.replace(/<select[\s\S]*?<\/select>/g, '');
  s = s.replace(/<textarea[\s\S]*?<\/textarea>/g, '');
  s = s.replace(/<button[\s\S]*?<\/button>/g, '');
  s = s.replace(/<input[^>]*>/g, '');
  s = s.replace(/<div class="table-wrap">\s*<table>([\s\S]*?)<\/table>\s*<\/div>/g, (_, body) => convertTable(body));
  s = s.replace(/<table>([\s\S]*?)<\/table>/g, (_, body) => convertTable(body));
  s = s.replace(
    /<pre><code[^>]*>([\s\S]*?)<\/code><\/pre>/g,
    (_, code) => `\n\n\`\`\`\n${decode(code.replace(/<[^>]+>/g, ''))}\n\`\`\`\n\n`,
  );
  s = s.replace(/<h1[^>]*>([\s\S]*?)<\/h1>/g, (_, text) => `\n\n# ${inline(text)}\n`);
  s = s.replace(/<h2[^>]*>([\s\S]*?)<\/h2>/g, (_, text) => `\n\n## ${inline(text)}\n`);
  s = s.replace(/<h3[^>]*>([\s\S]*?)<\/h3>/g, (_, text) => `\n\n### ${inline(text)}\n`);
  s = s.replace(/<p[^>]*>([\s\S]*?)<\/p>/g, (_, text) => `\n\n${inline(text)}\n`);
  s = s.replace(/<li[^>]*>([\s\S]*?)<\/li>/g, (_, text) => `\n- ${inline(text)}`);
  s = s.replace(/<\/?(ul|ol|section)[^>]*>/g, '\n');
  s = s.replace(/<blockquote>\s*/g, '\n\n> ').replace(/<\/blockquote>/g, '\n');
  s = s.replace(/<\/?(?:div|span|section|article|figure|figcaption|table|thead|tbody|tr|td|th|ul|ol|li|p|h[1-6]|a|code|strong|b|em|i|sub|sup|br|hr|time|nav|main)(?:\s[^>]*)?\/?>/gi, '');
  s = decode(s);
  s = s.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n');
  return s.trim();
}

function readPage(relativeHtmlPath) {
  const full = join(DIST, relativeHtmlPath);
  if (!existsSync(full)) return null;
  const html = readFileSync(full, 'utf8');
  const mainMatch = html.match(/<main[\s\S]*?<\/main>/);
  if (!mainMatch) return null;
  return convertMain(mainMatch[0]);
}

const pages = [
  {
    file: 'charter/index.html',
    title: 'Charter & Editorial Governance',
    url: 'https://actaprobata.org/charter/',
  },
  {
    file: 'methodology/index.html',
    title: 'Methodology',
    url: 'https://actaprobata.org/methodology/',
  },
  {
    file: 'standards/opencoa/index.html',
    title: 'OpenCOA v1.0 Specification & Validator',
    url: 'https://actaprobata.org/standards/opencoa/',
  },
  {
    file: 'scan/index.html',
    title: 'Label & Stoichiometry Scanner (/scan)',
    url: 'https://actaprobata.org/scan/',
  },
  {
    file: 'audit/index.html',
    title: 'Multi-Bottle Stack Auditor (/audit)',
    url: 'https://actaprobata.org/audit/',
  },
  {
    file: 'evidence-check/index.html',
    title: 'Bibliography & Citation Integrity Auditor (/evidence-check)',
    url: 'https://actaprobata.org/evidence-check/',
  },
  {
    file: 'stability-calc/index.html',
    title: 'Stability Screening Calculator (/stability-calc)',
    url: 'https://actaprobata.org/stability-calc/',
  },
  {
    file: 'signals/index.html',
    title: 'Regulatory Signals (/signals)',
    url: 'https://actaprobata.org/signals/',
  },
  {
    file: 'benchmark/index.html',
    title: 'Benchmark & Empirical Results (/benchmark)',
    url: 'https://actaprobata.org/benchmark/',
  },
  {
    file: 'corrections-log/index.html',
    title: 'Public Correction Log (/corrections-log)',
    url: 'https://actaprobata.org/corrections-log/',
  },
  {
    file: 'audit-protocol/index.html',
    title: `Acta Probata Audit Protocol v${AUDIT_PROTOCOL_VERSION} (/audit-protocol)`,
    url: 'https://actaprobata.org/audit-protocol/',
  },
  {
    file: 'about/index.html',
    title: 'About Acta Probata — entity page',
    url: 'https://actaprobata.org/about/',
  },
  {
    file: 'guides/index.html',
    title: 'Forensic Guides index',
    url: 'https://actaprobata.org/guides/',
  },
  {
    file: 'guides/how-to-read-a-supplement-coa/index.html',
    title: 'Guide: how to read and verify a supplement COA',
    url: 'https://actaprobata.org/guides/how-to-read-a-supplement-coa/',
  },
  {
    file: 'guides/heavy-metals-eu-2023-915-vs-usp-2232-prop-65/index.html',
    title: 'Guide: heavy metals (EU) 2023/915, USP 2232 and Prop 65',
    url: 'https://actaprobata.org/guides/heavy-metals-eu-2023-915-vs-usp-2232-prop-65/',
  },
  {
    file: 'guides/mineral-stoichiometry-and-capsule-fill-math/index.html',
    title: 'Guide: mineral stoichiometry and capsule fill math',
    url: 'https://actaprobata.org/guides/mineral-stoichiometry-and-capsule-fill-math/',
  },
  {
    file: 'guides/eu-novel-food-efsa-ul-and-prohibited-claims/index.html',
    title: 'Guide: EU novel food, EFSA upper limits and prohibited claims',
    url: 'https://actaprobata.org/guides/eu-novel-food-efsa-ul-and-prohibited-claims/',
  },
  ...PILLARS.map((pillar) => ({
    file: `pillars/${pillar.route.replace('/pillars/', '').replace(/\/$/, '')}/index.html`,
    title: `${pillar.id} · ${pillar.name}`,
    url: pillar.url,
  })),
  ...SPECIFICATIONS.map((spec) => ({
    file: `specs/${spec.canonical_url.replace('https://actaprobata.org/specs/', '').replace(/\/$/, '')}/index.html`,
    title: `${spec.id} · ${spec.title}`,
    url: spec.canonical_url,
  })),
];

const parts = [];
parts.push(`# Acta Probata — full document (llms-full.txt)

> Open forensic documentation standards for dietary supplements: the Charter, OpenCOA v${OPENCOA_STANDARD.version}, six pillars and the published AP-M specifications (AP-M01 to ${SPECIFICATIONS[SPECIFICATIONS.length - 1].id}).
> Canonical site: https://actaprobata.org · License: CC BY 4.0 · API version ${API_VERSION}
> OpenCOA DOI: ${OPENCOA_STANDARD.doi} (concept DOI ${OPENCOA_STANDARD.concept_doi})
> Machine-readable index: https://actaprobata.org/api/v1/index.json · Distribution description: https://actaprobata.org/data/croissant.json
> Generated at build from the rendered pages; one section per page, in the order listed below.

## Contents

${pages.map((page, index) => `${index + 1}. ${page.title} — ${page.url}`).join('\n')}
`);

let missing = [];
for (const page of pages) {
  const body = readPage(page.file);
  if (!body) {
    missing.push(page.file);
    continue;
  }
  parts.push(`---\n\n# ${page.title}\n\nCanonical URL: ${page.url}\n\n${body}\n`);
}

if (missing.length > 0) {
  console.error(`llms-full: missing rendered page(s): ${missing.join(', ')}`);
  process.exit(1);
}

parts.push(`\n## Master reference tables\n\nFour HTML reference tables summarise the canonical core without client JavaScript: mineral salt stoichiometry (68 salts), upper limits by jurisdiction (31 nutrients), certificate of analysis thresholds, and EU regulatory traps with the aggregate of rejected health claims. Compact flat-text digests: ${SITE}/llms-core.txt, ${SITE}/llms-specs.txt, ${SITE}/llms-coa.txt.\n\n- ${SITE}/tables/\n- ${SITE}/tables/mineral-stoichiometry/\n- ${SITE}/tables/eu-vs-us-upper-limits/\n- ${SITE}/tables/coa-thresholds/\n- ${SITE}/tables/eu-regulatory-traps/\n`);

const document = `${parts.join('\n')}\n`;

writeFileSync(join(DIST, 'llms-full.txt'), document);
writeFileSync(join(ROOT, 'public', 'llms-full.txt'), document);

const specCount = (document.match(/^## 0[1-5] · /gm) ?? []).length;
console.log(
  `llms-full: ${document.length} chars, ${pages.length} sections (${PILLARS.length} pillars, ${SPECIFICATIONS.length} specs), ${specCount} numbered sections.`,
);
