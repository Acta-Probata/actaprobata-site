// Build-time SEO pass on dist/: descriptive <caption> on every data table, scope on header cells.
// Runs after `astro build`; idempotent; touches only the generated HTML.
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const DIST = join(process.cwd(), 'dist');
const strip = (s) => s.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (name === 'index.html') out.push(p);
  }
  return out;
}

let captioned = 0;
let scoped = 0;
let tables = 0;
for (const file of walk(DIST)) {
  const html = readFileSync(file, 'utf8');
  if (!html.includes('<table')) continue;
  let out = '';
  let cursor = 0;
  for (const match of html.matchAll(/<table[^>]*>[\s\S]*?<\/table>/g)) {
    tables += 1;
    out += html.slice(cursor, match.index);
    let table = match[0];
    const before = html.slice(0, match.index);
    const heads = [...before.matchAll(/<h[23][^>]*>([\s\S]*?)<\/h[23]>/g)];
    const label = heads.length > 0 ? strip(heads[heads.length - 1][1]).slice(0, 120) : 'Data table';
    if (!/<caption/i.test(table)) {
      table = table.replace(/^(<table[^>]*>)/, `$1\n        <caption>${label.replace(/[<>]/g, '')}</caption>`);
      captioned += 1;
    }
    table = table.replace(/<th(?=[\s>])(?![^>]*scope=)([^>]*)>/g, '<th scope="col"$1>');
    // first header cell of a body row is a row header
    table = table.replace(/<tr([^>]*)>\s*<th scope="col"([^>]*)>/g, '<tr$1>\n            <th scope="row"$2>');
    scoped += 1;
    out += table;
    cursor = match.index + match[0].length;
  }
  out += html.slice(cursor);
  writeFileSync(file, out, 'utf8');
}
console.log(JSON.stringify({ tables, captioned, scoped }));
