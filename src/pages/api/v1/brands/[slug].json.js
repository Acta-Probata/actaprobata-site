import { GRID_FIELDS, FIELD_STATES, PROTOCOL, DISCOVERY, REGISTRY_VERSION, UPDATED_AT, SITE } from '../../../../data/registry-grid.mjs';

export function getStaticPaths() {
  const glob = import.meta.glob('../../../../data/brands/*.json', { eager: true });
  const paths = [];
  for (const [file, module] of Object.entries(glob)) {
    if (file.endsWith('index.json')) continue;
    const entry = module.default ?? module;
    if (entry && entry.brand_slug) paths.push({ params: { slug: entry.brand_slug }, props: { entry } });
  }
  return paths;
}

export function GET({ props }) {
  const entry = props.entry;
  const fields = {};
  const byFamily = {};
  for (const field of GRID_FIELDS) {
    const value = entry.fields?.[field.key] ?? {};
    const state = FIELD_STATES.includes(value.state) ? value.state : 'NOT_DISCLOSED';
    byFamily[field.family] = byFamily[field.family] ?? { fields: 0, verified: 0 };
    byFamily[field.family].fields += 1;
    if (state === 'VERIFIED') byFamily[field.family].verified += 1;
    fields[field.key] = {
      family: field.family,
      state,
      proof_url: value.proof_url ?? null,
      verified_at: value.verified_at ?? null,
      ap_codes: field.ap_codes,
      question: field.question,
      ...(value.note ? { note: value.note } : {}),
    };
  }
  const payload = {
    schema_version: REGISTRY_VERSION,
    license: 'https://creativecommons.org/licenses/by/4.0/',
    updated_at: UPDATED_AT,
    registry_url: `${SITE}/registry/`,
    entry_page: `${SITE}/registry/${entry.brand_slug}/`,
    brand_slug: entry.brand_slug,
    jurisdiction: entry.jurisdiction ?? null,
    published_at: entry.published_at ?? null,
    right_of_reply: { notice_days: PROTOCOL.notice_days, integration_hours: PROTOCOL.reply_integration_hours, channel: PROTOCOL.channel },
    discovery: DISCOVERY,
    fields_verified_by_family: byFamily,
    fields,
    right_of_reply_log: Array.isArray(entry.right_of_reply_log) ? entry.right_of_reply_log : [],
  };
  return new Response(JSON.stringify(payload, null, 2) + '\n', { headers: { 'Content-Type': 'application/json; charset=utf-8' } });
}
