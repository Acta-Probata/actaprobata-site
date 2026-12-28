// Writes dist/sitemap.xml as a valid sitemap index that mirrors sitemap-index.xml (the canonical discovery URL).
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const dist = new URL('../dist/', import.meta.url).pathname;
const source = join(dist, 'sitemap-index.xml');
if (!existsSync(source)) {
  console.error('sitemap-index.xml missing');
  process.exit(1);
}
const xml = readFileSync(source, 'utf8');
if (!xml.includes('<sitemapindex') || !xml.includes('https://actaprobata.org/sitemap-0.xml')) {
  console.error('sitemap-index.xml is not a sitemap index pointing at sitemap-0.xml');
  process.exit(1);
}
writeFileSync(join(dist, 'sitemap.xml'), xml);
console.log('sitemap.xml written, bytes', Buffer.byteLength(xml));
