import signalsData from '../../data/signals.json';

const SITE = 'https://actaprobata.org';
const escapeXml = (value) =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');

const CATEGORY_LABELS = {
  undeclared_api: 'undeclared active substance',
  heavy_metals: 'heavy metals',
  microbiological: 'microbiological',
  unauthorized_novel_food: 'unauthorized novel food or plant',
  allergen_labeling: 'allergen or label accuracy',
  other: 'other',
};

export function GET() {
  const signals = [...(signalsData.signals ?? [])].sort((a, b) => (a.official_record.published_date < b.official_record.published_date ? 1 : -1));
  const updated = signalsData.generated_at ?? new Date().toISOString();
  const entries = signals
    .map((signal) => {
      const record = signal.official_record;
      const heuristic = signal.automated_classification;
      const stamp = `${record.published_date}T00:00:00Z`;
      const title = `${signal.id} · ${record.jurisdiction} · ${record.source_ref} · heuristic: ${CATEGORY_LABELS[heuristic.category] ?? heuristic.category}`;
      const link = `${SITE}/signals/#${signal.id}`;
      return [
        '  <entry>',
        `    <id>tag:actaprobata.org,${record.published_date.slice(0, 4)}:signal:${escapeXml(signal.id)}</id>`,
        `    <title>${escapeXml(title)}</title>`,
        `    <updated>${stamp}</updated>`,
        `    <published>${stamp}</published>`,
        `    <link rel="alternate" type="text/html" href="${escapeXml(link)}"/>`,
        `    <link rel="related" href="${escapeXml(record.source_url)}"/>`,
        `    <summary>${escapeXml(`${record.source} ${record.source_ref} (${record.jurisdiction}): ${record.official_motif}`)}</summary>`,
        `    <category term="${escapeXml(record.jurisdiction)}"/>`,
        `    <category term="heuristic:${escapeXml(heuristic.category)}"/>`,
        ...heuristic.candidate_ap_codes.map((code) => `    <category term="candidate:${escapeXml(code)}"/>`),
        '  </entry>',
      ].join('\n');
    })
    .join('\n');

  const xml = `<?xml version="1.0" encoding="utf-8"?>
<feed xmlns="http://www.w3.org/2005/Atom" xml:lang="en">
  <id>tag:actaprobata.org,2026:signals</id>
  <title>Acta Probata regulatory signals</title>
  <subtitle>Government recall notices on dietary supplements, normalised as immutable AP-SIG records. Official motifs quoted verbatim.</subtitle>
  <updated>${escapeXml(updated)}</updated>
  <link rel="self" type="application/atom+xml" href="${SITE}/signals/feed.xml"/>
  <link rel="alternate" type="text/html" href="${SITE}/signals/"/>
  <author>
    <name>Acta Probata</name>
    <uri>${SITE}/</uri>
    <email>editorial@actaprobata.org</email>
  </author>
  <rights>CC BY 4.0 — the underlying notices belong to their issuing authority.</rights>
  <generator uri="${SITE}/" version="1.0">Acta Probata Signals</generator>
${entries}
</feed>
`;
  return new Response(xml, { headers: { 'Content-Type': 'application/atom+xml; charset=utf-8' } });
}
