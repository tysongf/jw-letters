#!/usr/bin/env node
// Builds data/reps/US.json
//   Usage: node data/scripts/build-us.mjs [--refresh]
// Sources:
//   - unitedstates/congress-legislators (CC0): current members of Congress, contact form, phone, DC address
//   - Open States people repo bulk CSVs (CC0 / public domain): state legislators (email, phone, address)
//   - whitehouse.gov cabinet page: verified executives (President, Secretary of State)
// Raw downloads are cached in data/.cache/us/ (pass --refresh to re-download).
import { mkdirSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const DATA = join(HERE, '..');
const CACHE = join(DATA, '.cache', 'us');
const OUT = join(DATA, 'reps', 'US.json');
const REFRESH = process.argv.includes('--refresh');
const UA = 'jw-letters-data-builder';
const TODAY = new Date().toISOString().slice(0, 10);
const NOW = new Date().toISOString().replace(/\.\d+Z$/, 'Z');

mkdirSync(CACHE, { recursive: true });

// ---------- polite cached fetch ----------
const lastHit = new Map();
async function cached(url, file) {
  const path = join(CACHE, file);
  if (!REFRESH && existsSync(path)) return readFileSync(path, 'utf8');
  const host = new URL(url).host;
  const wait = (lastHit.get(host) || 0) + 350 - Date.now();
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  let res;
  for (let i = 0; i < 3; i++) {
    res = await fetch(url, { headers: { 'User-Agent': UA } });
    lastHit.set(host, Date.now());
    if (res.ok) break;
    await new Promise((r) => setTimeout(r, 500 * (i + 1)));
  }
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  const text = await res.text();
  writeFileSync(path, text);
  return text;
}

// ---------- minimal RFC 4180 CSV parser ----------
function parseCsv(text) {
  const rows = [];
  let row = [], field = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"') { if (text[i + 1] === '"') { field += '"'; i++; } else q = false; }
      else field += c;
    } else if (c === '"') q = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(field); field = '';
      if (row.length > 1 || row[0] !== '') rows.push(row);
      row = [];
    } else field += c;
  }
  if (field !== '' || row.length) { row.push(field); rows.push(row); }
  const head = rows.shift();
  return rows.map((r) => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ''])));
}

const nn = (s) => { const t = (s ?? '').toString().replace(/\s+/g, ' ').trim(); return t || null; };
const oneLine = (s) => nn((s ?? '').replace(/\s*;\s*/g, ', '));

// ---------- regions ----------
const STATES = {
  AL: 'Alabama', AK: 'Alaska', AZ: 'Arizona', AR: 'Arkansas', CA: 'California', CO: 'Colorado',
  CT: 'Connecticut', DE: 'Delaware', FL: 'Florida', GA: 'Georgia', HI: 'Hawaii', ID: 'Idaho',
  IL: 'Illinois', IN: 'Indiana', IA: 'Iowa', KS: 'Kansas', KY: 'Kentucky', LA: 'Louisiana',
  ME: 'Maine', MD: 'Maryland', MA: 'Massachusetts', MI: 'Michigan', MN: 'Minnesota',
  MS: 'Mississippi', MO: 'Missouri', MT: 'Montana', NE: 'Nebraska', NV: 'Nevada',
  NH: 'New Hampshire', NJ: 'New Jersey', NM: 'New Mexico', NY: 'New York', NC: 'North Carolina',
  ND: 'North Dakota', OH: 'Ohio', OK: 'Oklahoma', OR: 'Oregon', PA: 'Pennsylvania',
  RI: 'Rhode Island', SC: 'South Carolina', SD: 'South Dakota', TN: 'Tennessee', TX: 'Texas',
  UT: 'Utah', VT: 'Vermont', VA: 'Virginia', WA: 'Washington', WV: 'West Virginia',
  WI: 'Wisconsin', WY: 'Wyoming',
};
const TERRITORIES = {
  PR: 'Puerto Rico', GU: 'Guam', VI: 'U.S. Virgin Islands', AS: 'American Samoa',
  MP: 'Northern Mariana Islands',
};
const regions = [
  ...Object.entries(STATES).map(([code, name]) => ({ code, name, kind: 'state' })),
  { code: 'DC', name: 'District of Columbia', kind: 'district' },
  ...Object.entries(TERRITORIES).map(([code, name]) => ({ code, name, kind: 'territory' })),
];
const regionCodes = new Set(regions.map((r) => r.code));

const reps = [];

// ---------- executives (verified on whitehouse.gov as of run date; see notes) ----------
const WH_CABINET = 'https://www.whitehouse.gov/administration/the-cabinet/';
const whText = await cached(WH_CABINET, 'whitehouse-cabinet.html');
const whPlain = whText.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ');
// Fail loudly if the officeholders change so the builder is not silently stale.
if (!/Marco Rubio\s+Secretary of State/.test(whPlain) || !/President Donald J\. Trump/.test(whPlain)) {
  throw new Error('whitehouse.gov cabinet page no longer lists Trump / Rubio as expected: update executives in build-us.mjs');
}
const exec = (o) => ({
  country: 'US', level: 'national', category: 'executive', region: null, regionServed: null,
  gender: null, party: null, district: null, email: null, phone: null, postalAddress: null,
  source: WH_CABINET, retrievedAt: TODAY, ...o,
});
reps.push(exec({
  id: 'US-EXEC-president', body: 'Executive Office of the President', role: 'President of the United States',
  name: 'Donald J. Trump', givenName: 'Donald J.', familyName: 'Trump',
  website: 'https://www.whitehouse.gov/administration/', contactUrl: 'https://www.whitehouse.gov/contact/',
}));
reps.push(exec({
  id: 'US-EXEC-secretary-of-state', body: 'Department of State', role: 'Secretary of State',
  name: 'Marco Rubio', givenName: 'Marco', familyName: 'Rubio',
  website: 'https://www.state.gov/', contactUrl: null,
}));

// ---------- Congress ----------
const CL = 'https://unitedstates.github.io/congress-legislators/';
const legislators = JSON.parse(await cached(CL + 'legislators-current.json', 'legislators-current.json'));
const PARTY = { Democrat: 'Democratic' };
let congressSkipped = 0;
for (const m of legislators) {
  const t = m.terms[m.terms.length - 1];
  const st = t.state;
  if (!regionCodes.has(st)) { congressSkipped++; continue; }
  const sen = t.type === 'sen';
  const name = m.name.official_full || [m.name.first, m.name.last].filter(Boolean).join(' ');
  let role, body, district = null;
  if (sen) { role = 'U.S. Senator'; body = 'U.S. Senate'; }
  else {
    body = 'U.S. House of Representatives';
    if (st === 'DC') role = 'Delegate';
    else if (st in TERRITORIES) role = st === 'PR' ? 'Resident Commissioner' : 'Delegate';
    else role = 'U.S. Representative';
    district = t.district === 0 ? 'At-large' : String(t.district);
  }
  reps.push({
    id: `US-${st}-${m.id.bioguide}`,
    country: 'US', level: 'national', category: 'legislator',
    region: st, regionServed: st, body, role, name,
    givenName: nn(m.name.first), familyName: nn(m.name.last),
    gender: m.bio?.gender === 'F' ? 'F' : m.bio?.gender === 'M' ? 'M' : null,
    party: nn(PARTY[t.party] || t.party), district,
    email: null, // congress-legislators publishes no email addresses; members use web forms
    phone: nn(t.phone), website: nn(t.url), contactUrl: nn(t.contact_form),
    postalAddress: oneLine(t.address),
    source: `${CL}legislators-current.json`, retrievedAt: TODAY,
  });
}

// ---------- State legislators (Open States people CSVs) ----------
const OS = 'https://data.openstates.org/people/current/';
const BLOCK = /(wikipedia|ballotpedia|votesmart|vote-smart|facebook|twitter|x\.com|instagram|youtube|linkedin|openstates|wikidata|opensecrets|followthemoney|govtrack|legiscan|actblue|winred|nga\.org)/i;
// Only government hosts: .gov / .us, plus the Minnesota Senate (senate.mn). Party caucus sites (.com) are excluded.
const OFFICIAL_HOST = /\.(gov|us)$|^www\.senate\.mn$/i;
function officialSite(links) {
  for (const u of (links || '').split(';')) {
    let h;
    try { h = new URL(u).host; } catch { continue; }
    if (BLOCK.test(u)) continue;
    if (OFFICIAL_HOST.test(h)) return u;
  }
  return null;
}
const ASSEMBLY = new Set(['CA', 'NV', 'NJ', 'NY', 'WI']);
const DELEGATES = new Set(['MD', 'VA', 'WV']);
function stateRole(st, chamber) {
  if (st === 'DC') return { body: 'Council of the District of Columbia', role: 'Councilmember' };
  if (st === 'NE') return { body: 'Nebraska Legislature', role: 'State Senator' };
  if (chamber === 'upper') return { body: `${STATES[st]} State Senate`, role: 'State Senator' };
  if (ASSEMBLY.has(st)) return { body: `${STATES[st]} State Assembly`, role: 'Assembly Member' };
  if (DELEGATES.has(st)) return { body: `${STATES[st]} House of Delegates`, role: 'Delegate' };
  return { body: `${STATES[st]} House of Representatives`, role: 'State Representative' };
}
const stateCounts = {};
const stateCodes = [...Object.keys(STATES), 'DC'];
for (const st of stateCodes) {
  const url = `${OS}${st.toLowerCase()}.csv`;
  const rows = parseCsv(await cached(url, `os-${st.toLowerCase()}.csv`));
  for (const r of rows) {
    if (!r.name) continue;
    const { body, role } = stateRole(st, r.current_chamber);
    const uuid = r.id.replace(/^ocd-person\//, '');
    reps.push({
      id: `US-${st}-${uuid}`,
      country: 'US', level: 'regional', category: 'legislator',
      region: st, regionServed: st, body, role, name: r.name,
      givenName: nn(r.given_name), familyName: nn(r.family_name),
      gender: r.gender === 'Female' ? 'F' : r.gender === 'Male' ? 'M' : null,
      party: nn(r.current_party), district: nn(r.current_district),
      email: nn(r.email),
      phone: nn(r.capitol_voice) || nn(r.district_voice),
      website: officialSite(r.links),
      contactUrl: null,
      postalAddress: nn(r.capitol_address) || nn(r.district_address),
      source: url, retrievedAt: TODAY,
    });
    stateCounts[st] = (stateCounts[st] || 0) + 1;
  }
}

// ---------- dedupe, sort, write ----------
const seen = new Map();
for (const r of reps) seen.set(r.id, r);
const out = [...seen.values()].sort((a, b) =>
  (a.level === b.level ? 0 : a.level === 'national' ? -1 : 1) ||
  (a.region || '').localeCompare(b.region || '') ||
  a.body.localeCompare(b.body) ||
  (a.familyName || a.name).localeCompare(b.familyName || b.name) ||
  a.id.localeCompare(b.id));

const doc = {
  meta: {
    country: 'US',
    generatedAt: NOW,
    sources: [
      { name: 'unitedstates/congress-legislators (current members of Congress)', url: CL + 'legislators-current.json',
        licence: 'CC0 1.0 Universal (public domain dedication); data derived from official House/Senate/Bioguide sources. See https://github.com/unitedstates/congress-legislators/blob/main/LICENSE.md' },
      { name: 'Open States people repository (state legislators and DC Council)', url: 'https://github.com/openstates/people',
        licence: 'Public domain in the United States, copyright waived via CC0 dedication (stated in the openstates/people README). Bulk CSVs from https://data.openstates.org/people/current/<st>.csv; contact fields are those collected from official legislature sites. Attribution to Open States appreciated but not required.' },
      { name: 'The White House, The Cabinet (executive officeholders)', url: WH_CABINET,
        licence: 'U.S. Government work, public domain (17 U.S.C. 105) unless otherwise marked on the page; facts only are used.' },
    ],
    notes: [
      'Members of Congress: congress-legislators publishes no email addresses (members use web contact forms), so email is null and contactUrl holds the official form; phone/address are the Washington office. Territory delegates (PR, GU, VI, AS, MP) and the DC Delegate are included; DC Delegate is region DC.',
      'State legislators: email/phone/address as published in Open States (collected from official legislature sites); website is only set when an official-looking (.gov/.us/legislature) link is present in the source. contactUrl is null for state legislators (not in the source). Territory legislatures are not included. Some states publish few emails, so email coverage varies by state.',
      'Open States "current" files can lag real-world vacancies and special elections by days to weeks.',
      'Executives verified on whitehouse.gov (cabinet page) as of the run date: President Donald J. Trump, Secretary of State Marco Rubio. state.gov blocks automated requests (HTTP 403), so it was not used. Party/gender/phone for executives left null because the sources fetched do not state them.',
      `Congress records skipped (region not in list): ${congressSkipped}.`,
    ].join(' '),
  },
  regions,
  reps: out,
};
writeFileSync(OUT, JSON.stringify(doc, null, 2) + '\n');
console.log(`wrote ${OUT}: ${out.length} reps`);
