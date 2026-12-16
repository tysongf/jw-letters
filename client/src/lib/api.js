// Static data, no server logic. Files live in public/data/v1 and are produced by `npm run build:data`.
// The manifest is always revalidated; everything else is cached by its content hash (?v=).
const BASE = `${import.meta.env.BASE_URL}data/v1/`;
let manifestP;
let countriesP;

async function fetchJson(url, init) {
  const res = await fetch(url, { credentials: 'omit', referrerPolicy: 'no-referrer', ...init });
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  return res.json();
}
const manifest = () => (manifestP ??= fetchJson(`${BASE}manifest.json`, { cache: 'no-cache' }));
async function get(path) {
  const { dataVersion } = await manifest();
  return fetchJson(`${BASE}${path}?v=${dataVersion}`);
}
const countries = () => (countriesP ??= get('countries.json'));

export const api = {
  countries,
  regions: async (cc) => (await countries()).find((c) => c.code === cc)?.regions ?? [],
  reps: (cc, region) => get(`reps/${encodeURIComponent(cc)}/${encodeURIComponent(region)}.json`),
  content: () => get('content.json'),
};
