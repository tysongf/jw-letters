#!/usr/bin/env node
// Builds data/reps/AU.json (Australia).  Usage: node data/scripts/build-au.mjs [--refresh]
// Node 24, ESM, global fetch. Raw downloads are cached in data/.cache/au/ (use --refresh to re-download).
//
// Sources (all fetched with an honest generic User-Agent; nothing is spoofed or worked around):
//   - Parliamentary Handbook OData API (handbookapi.aph.gov.au): federal identities, party, electorate, state, gender.
//   - Wikidata SPARQL: official websites of federal members/senators (matched by name, and by electorate for MPs).
//   - Parliament of Victoria website (member search JSON + member pages): VIC legislators with contact details.
//   - Parliament of South Australia "contact details" API (contact-details-api.parliament.sa.gov.au): SA legislators.
//   - Executives: Prime Minister and Minister for Foreign Affairs, verified 2026-12-15 on official domains
//     (see EXEC below) and cross-checked against the Handbook's ministry records.
// NOT reachable with a plain honest client (HTTP 403 or no open endpoint), therefore not included:
//   aph.gov.au (contact data), NSW, QLD, WA, TAS, ACT, NT parliament sites; data.gov.au (503 maintenance when built).
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..');
const CACHE = join(ROOT, '.cache', 'au');
const OUT = join(ROOT, 'reps', 'AU.json');
const REFRESH = process.argv.includes('--refresh');
const UA = 'jw-letters-data-builder';
const TODAY = '2026-12-15';
mkdirSync(CACHE, { recursive: true });
mkdirSync(dirname(OUT), { recursive: true });

// ---------- polite, cached fetching ----------
const lastHit = new Map();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function throttle(host) {
  const wait = (lastHit.get(host) || 0) + 400 - Date.now();
  if (wait > 0) await sleep(wait);
  lastHit.set(host, Date.now());
}
async function get(url, { accept = '*/*', ext = 'txt' } = {}) {
  const file = join(CACHE, createHash('sha1').update(url).digest('hex').slice(0, 16) + '.' + ext);
  if (!REFRESH && existsSync(file)) return readFileSync(file, 'utf8');
  await throttle(new URL(url).host);
  const res = await fetch(url, { headers: { 'User-Agent': UA, Accept: accept } });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  const body = await res.text();
  writeFileSync(file, body);
  return body;
}
const getJson = async (url) => JSON.parse(await get(url, { accept: 'application/json', ext: 'json' }));

// ---------- helpers ----------
const clean = (s) => (s == null ? '' : String(s).replace(/\s+/g, ' ').trim());
const nz = (s) => (clean(s) ? clean(s) : null);
const strip = (s) => clean(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9 ]/g, '');
const decode = (s) => s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#x2B;/g, '+').replace(/&#39;|&#x27;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ');
const PARTICLES = new Set(['de', 'van', 'von', 'di', 'da', 'le', 'la', 'el', 'al', 'du', 'del', 'der', 'den', 'ten', 'ter']);

function titleCaseSurname(s) {
  // Handbook family names are upper-case, e.g. "McALLISTER", "O'BRIEN", "ALLMAN-PAYNE", "NAMPIJINPA PRICE".
  return s
    .split(/(\s+|-)/)
    .map((tok) => {
      if (!tok || /^\s+$|^-$/.test(tok)) return tok;
      const low = tok.toLowerCase();
      if (/^mc[a-z]/.test(low)) return 'Mc' + low[2].toUpperCase() + low.slice(3);
      if (/^o'[a-z]/.test(low)) return "O'" + low[2].toUpperCase() + low.slice(3);
      return low[0].toUpperCase() + low.slice(1);
    })
    .join('');
}

const REGIONS = [
  { code: 'NSW', name: 'New South Wales', kind: 'state' },
  { code: 'VIC', name: 'Victoria', kind: 'state' },
  { code: 'QLD', name: 'Queensland', kind: 'state' },
  { code: 'WA', name: 'Western Australia', kind: 'state' },
  { code: 'SA', name: 'South Australia', kind: 'state' },
  { code: 'TAS', name: 'Tasmania', kind: 'state' },
  { code: 'ACT', name: 'Australian Capital Territory', kind: 'territory' },
  { code: 'NT', name: 'Northern Territory', kind: 'territory' },
];
const STATE_CODE = Object.fromEntries(REGIONS.map((r) => [r.name, r.code]));

const reps = [];
const sources = [];
const notes = [];
const base = (o) => ({
  country: 'AU', gender: null, party: null, district: null, email: null, phone: null,
  website: null, contactUrl: null, postalAddress: null, givenName: null, familyName: null,
  retrievedAt: TODAY, ...o,
});

// =====================================================================
// 1. FEDERAL: Parliamentary Handbook API + Wikidata websites
// =====================================================================
const HB = 'https://handbookapi.aph.gov.au/api';
const hbCur = (await getJson(`${HB}/Individuals?$filter=InCurrentParliament%20eq%20%27True%27`)).value;
console.log(`Handbook: ${hbCur.length} current parliamentarians`);

const isMember = (p) =>
  p.Electorate && (p.ElectorateService || []).some((s) => s.Electorate === p.Electorate && (s.ServiceEnd === '1900-01-01' || s.ServiceEnd >= TODAY));

// Wikidata websites (CC0). One query for current holders of both federal offices.
const SPARQL = `SELECT ?p ?label ?web ?distLabel WHERE {
  VALUES ?pos { wd:Q18912794 wd:Q6814428 }
  ?p p:P39 ?st . ?st ps:P39 ?pos .
  FILTER NOT EXISTS { ?st pq:P582 ?end }
  ?p wdt:P856 ?web .
  OPTIONAL { ?st pq:P768 ?dist }
  ?p rdfs:label ?label . FILTER(LANG(?label) = "en")
  SERVICE wikibase:label { bd:serviceParam wikibase:language "en". }
}`;
const wdRows = (await getJson('https://query.wikidata.org/sparql?format=json&query=' + encodeURIComponent(SPARQL))).results.bindings;
const wdByName = new Map();
for (const b of wdRows) {
  const k = strip(b.label.value);
  if (!wdByName.has(k)) wdByName.set(k, []);
  wdByName.get(k).push({ qid: b.p.value.split('/').pop(), label: b.label.value, web: b.web.value, dist: b.distLabel?.value || null });
}
console.log(`Wikidata: ${wdRows.length} rows with websites`);

let wdMatched = 0;
for (const p of hbCur) {
  const member = isMember(p);
  const prefGiven = clean(p.PreferredName).replace(/[()]/g, '') || clean(p.GivenName);
  const fam = titleCaseSurname(clean(p.FamilyName));
  const cands = [...new Set([`${prefGiven} ${fam}`, `${clean(p.GivenName)} ${fam}`].map(strip))];
  let hits = cands.flatMap((c) => wdByName.get(c) || []);
  hits = [...new Map(hits.map((h) => [h.qid, h])).values()];
  if (member) {
    const withDist = hits.filter((h) => h.dist && strip(h.dist) === strip(p.Electorate));
    if (withDist.length) hits = withDist;
  }
  const wd = hits.length === 1 ? hits[0] : null; // ambiguous or no match => no website, never guess
  if (wd) wdMatched++;
  // prefer the Wikidata label's casing for the surname when it agrees case-insensitively
  let familyName = fam;
  if (wd) {
    const lab = wd.label.split(' ');
    const tail = lab.slice(-fam.split(' ').length).join(' ');
    if (strip(tail) === strip(fam)) familyName = tail;
  }
  const givenName = prefGiven;
  const stateName = member ? p.State : (p.SenateState || p.State);
  const region = STATE_CODE[stateName];
  if (!region) throw new Error(`Unknown state for ${p.DisplayName}: ${stateName}`);
  reps.push(base({
    id: `AU-FED-${member ? 'HOR' : 'SEN'}-${p.PHID}`,
    level: 'national', category: 'legislator', region, regionServed: region,
    body: member ? 'House of Representatives' : 'Senate',
    role: member ? 'Member of the House of Representatives' : 'Senator',
    name: `${givenName} ${familyName}`, givenName, familyName,
    gender: p.Gender === 'Female' ? 'F' : p.Gender === 'Male' ? 'M' : null,
    party: nz(p.Party),
    district: member ? nz(p.Electorate) : null,
    website: wd ? wd.web : null,
    source: `https://handbookapi.aph.gov.au/api/Individuals?$filter=InCurrentParliament eq 'True'` + (wd ? ` ; https://www.wikidata.org/wiki/${wd.qid}` : ''),
  }));
}
console.log(`Federal: ${reps.length} reps; websites matched ${wdMatched}`);
sources.push(
  { name: 'Parliamentary Handbook API (Parliament of Australia)', url: 'https://handbookapi.aph.gov.au/swagger/index.html',
    licence: 'No licence stated by the API (public, unauthenticated OData service used by handbook.aph.gov.au). Parliament of Australia website content is generally published under Creative Commons terms (aph.gov.au/Help/Disclaimer_Privacy_Copyright), but that has NOT been verified for this API; confirm before redistribution.' },
  { name: 'Wikidata (federal members/senators: official website only)', url: 'https://query.wikidata.org/', licence: 'CC0 1.0' },
);

// ---------- Executives ----------
// Verified 2026-12-15 via WebSearch restricted to official domains (pm.gov.au, www2.pm.gov.au/your-government,
// foreignminister.gov.au, dfat.gov.au/about-us/our-people/ministers). pm.gov.au and foreignminister.gov.au block
// plain automated fetches after the first request (Incapsula) so no further direct fetching was attempted.
const EXEC = [
  { id: 'AU-EXEC-PM', role: 'Prime Minister of Australia', body: 'Government of Australia', family: 'ALBANESE', given: 'Anthony', phid: 'R36',
    msRole: 'Prime Minister', website: 'https://www.pm.gov.au/', contactUrl: 'https://www.pm.gov.au/contact', source: 'https://www.pm.gov.au/' },
  { id: 'AU-EXEC-FM', role: 'Minister for Foreign Affairs', body: 'Government of Australia', family: 'WONG', given: 'Penny', phid: '00AOU',
    msRole: 'Foreign Affairs', website: 'https://www.foreignminister.gov.au/minister/penny-wong', contactUrl: null, source: 'https://www.foreignminister.gov.au/minister/penny-wong' },
];
for (const e of EXEC) {
  const p = hbCur.find((x) => x.PHID === e.phid);
  if (!p) throw new Error(`Executive ${e.id} not found among current parliamentarians`);
  // Cross-check against Handbook ministry records: an open-ended (RDateEnd empty) record with the expected role.
  const mr = (await getJson(`${HB}/MinistryRecords?$filter=PHID%20eq%20%27${e.phid}%27`)).value;
  const ok = mr.some((r) => !r.RDateEnd && (r.Role + ' ' + r.Entity).includes(e.msRole));
  if (!ok) console.warn(`WARNING: Handbook has no open ministry record for ${e.id} (${e.msRole}); official-site verification stands, re-check manually.`);
  else console.log(`Executive ${e.id}: ${p.GivenName} ${p.FamilyName} confirmed by Handbook ministry records`);
  const region = null;
  reps.push(base({
    id: e.id, level: 'national', category: 'executive', region, regionServed: null,
    body: e.body, role: e.role, name: `${e.given} ${titleCaseSurname(e.family)}`, givenName: e.given, familyName: titleCaseSurname(e.family),
    gender: p.Gender === 'Female' ? 'F' : 'M', party: nz(p.Party),
    website: e.website, contactUrl: e.contactUrl, source: e.source,
  }));
}
sources.push({ name: 'Prime Minister of Australia / Minister for Foreign Affairs (office-holder verification)', url: 'https://www.pm.gov.au/',
  licence: 'Australian Government website; Creative Commons Attribution 4.0 unless otherwise noted (typical for pm.gov.au; not re-verified here because the site blocks automated fetches). Only office-holder names and page URLs are used.' });

// =====================================================================
// 2. VICTORIA: Parliament of Victoria website
// =====================================================================
const VIC = 'https://www.parliament.vic.gov.au';
const VIC_ROLES = { 10: ['Legislative Assembly', 'Member of the Legislative Assembly', 'LA'], 20: ['Legislative Council', 'Member of the Legislative Council', 'LC'] };
const TITLES = new Set(['mr', 'mrs', 'ms', 'miss', 'dr', 'hon', 'prof', 'professor', 'the', 'mx']);
let vicCount = 0;
try {
  for (const house of [10, 20]) {
    const list = await getJson(`${VIC}/api/search/members?member-house=${house}&member-status=current&page=1&pageSize=200&sortType=2`);
    const [bodyName, role, short] = VIC_ROLES[house];
    for (const h of list.result.hits) {
      const m = Object.fromEntries(h.memberships.map((x) => [x.title, x.details]));
      const html = await get(VIC + h.url, { accept: 'text/html', ext: 'html' });
      const h1 = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/);
      let tokens = clean(decode((h1 ? h1[1] : h.title).replace(/<[^>]*>/g, ''))).split(' ');
      while (tokens.length > 2 && TITLES.has(tokens[0].toLowerCase().replace(/\./g, ''))) tokens.shift();
      const name = tokens.join(' ');
      // Only split when unambiguous: exactly two tokens, or a known particle before the last token.
      let givenName = null, familyName = null;
      if (tokens.length === 2) [givenName, familyName] = tokens;
      else if (tokens.length === 3 && PARTICLES.has(tokens[1].toLowerCase())) { givenName = tokens[0]; familyName = tokens.slice(1).join(' '); }
      const idx = html.indexOf('>Electorate office<');
      const sect = idx >= 0 ? html.slice(idx, html.indexOf('</tab>', idx) > 0 ? html.indexOf('</tab>', idx) : idx + 6000) : '';
      const tel = sect.match(/href="tel:([^"]+)"/);
      const mail = sect.match(/href="mailto:([^"?]+)/);
      const addr = sect.match(/aria-label="location, ([^"]+)"/);
      const web = html.match(/href="(https?:\/\/[^"]+)"[^>]*aria-label="[^"]*website"/);
      reps.push(base({
        id: `AU-VIC-${short}-${h.url.replace(/^\/members\/|\/$/g, '')}`,
        level: 'regional', category: 'legislator', region: 'VIC', regionServed: 'VIC',
        body: bodyName, role, name, givenName, familyName,
        party: nz(m.Party?.[0]), district: nz(m['Member for']?.[0]),
        email: mail ? clean(decode(mail[1])) : null,
        phone: tel ? clean(decode(tel[1])) : null,
        website: web ? decode(web[1]) : null,
        postalAddress: addr ? clean(decode(addr[1])) : null,
        source: VIC + h.url,
      }));
      vicCount++;
    }
  }
  sources.push({ name: 'Parliament of Victoria: member profiles', url: 'https://www.parliament.vic.gov.au/members/',
    licence: 'No open licence verified; © State of Victoria / Parliament of Victoria website terms. Public contact details published by Parliament for constituents (electorate office phone/email/address).' });
  console.log(`VIC: ${vicCount} reps`);
} catch (err) {
  notes.push(`VIC fetch failed in this run: ${err.message}`);
  console.error('VIC failed', err);
}

// =====================================================================
// 3. SOUTH AUSTRALIA: Parliament of SA contact-details API
// =====================================================================
const SAAPI = 'https://contact-details-api.parliament.sa.gov.au/api';
let saCount = 0;
try {
  const ha = await getJson(`${SAAPI}/HAMembersDetails`);
  const lc = await getJson(`${SAAPI}/LCMembersDetails`);
  const sa = (m, house) => {
    const [first, last] = [clean(m.preferredName) || clean(m.firstName), clean(m.lastName)];
    return { first, last };
  };
  for (const m of ha.memberContacts) {
    const { first, last } = sa(m);
    const cd = m.electorateContactDetails || [];
    const pick = (t) => nz(cd.find((c) => c.contactType === t)?.detail);
    reps.push(base({
      id: `AU-SA-HA-${m.pmId}`, level: 'regional', category: 'legislator', region: 'SA', regionServed: 'SA',
      body: 'House of Assembly', role: 'Member of the House of Assembly', name: `${first} ${last}`, givenName: first, familyName: last,
      party: nz(m.politicalPartyName), district: nz(m.electorateName),
      email: pick('Email'), phone: pick('Telephone') || pick('Mobile Phone'),
      postalAddress: pick('Postal Address') || pick('Address'),
      source: 'https://contact-details-api.parliament.sa.gov.au/api/HAMembersDetails',
    }));
    saCount++;
  }
  for (const m of lc.memberContacts) {
    const first = clean(m.firstName), last = clean(m.lastName);
    reps.push(base({
      id: `AU-SA-LC-${m.pmId}`, level: 'regional', category: 'legislator', region: 'SA', regionServed: 'SA',
      body: 'Legislative Council', role: 'Member of the Legislative Council', name: `${first} ${last}`, givenName: first, familyName: last,
      party: nz(m.politicalPartyName), district: null,
      email: nz(m.email), phone: nz(m.phone), postalAddress: nz(m.address),
      source: 'https://contact-details-api.parliament.sa.gov.au/api/LCMembersDetails',
    }));
    saCount++;
  }
  sources.push({ name: 'Parliament of South Australia: Contact Details API (embedded in parliament.sa.gov.au "Contact a Member")', url: 'https://www.parliament.sa.gov.au/en/How-Do-I/Contact-a-Member',
    licence: 'No licence stated; © Parliament of South Australia. Public, unauthenticated JSON feed behind the official "Contact a Member" page.' });
  console.log(`SA: ${saCount} reps (parliament ${ha.parliamentNumber}, HA list updated ${ha.lastUpdated})`);
} catch (err) {
  notes.push(`SA fetch failed in this run: ${err.message}`);
  console.error('SA failed', err);
}

// =====================================================================
// Output
// =====================================================================
const seen = new Set();
const out = reps.filter((r) => (seen.has(r.id) ? false : seen.add(r.id)));
const lvl = { national: 0, regional: 1 };
const regionOrder = Object.fromEntries(REGIONS.map((r, i) => [r.code, i + 1]));
out.sort((a, b) =>
  lvl[a.level] - lvl[b.level] ||
  (a.category === 'executive' ? -1 : 0) - (b.category === 'executive' ? -1 : 0) ||
  (regionOrder[a.region] || 0) - (regionOrder[b.region] || 0) ||
  a.body.localeCompare(b.body) ||
  (a.familyName || a.name).localeCompare(b.familyName || b.name) || a.id.localeCompare(b.id));

const meta = {
  country: 'AU',
  generatedAt: `${TODAY}T00:00:00Z`,
  sources,
  notes: [
    'INCLUDED: federal House of Representatives (150) and Senate (76) from the Parliamentary Handbook API (identity, party, electorate, state, gender as stated by source); official websites for members/senators come from Wikidata where a unique name (and, for MPs, electorate) match exists, otherwise null; Prime Minister and Minister for Foreign Affairs (verified 2026-12-15 on official government pages); Victorian Legislative Assembly and Legislative Council (parliament.vic.gov.au, with electorate-office phone/email/address); South Australian House of Assembly and Legislative Council (parliament.sa.gov.au contact-details API).',
    'FEDERAL CONTACT GAP: aph.gov.au (member/senator pages, address-label CSVs) answers 403 to automated clients and data.gov.au returned 503 (scheduled maintenance until 2026-12-16) when built, so federal members and senators have NO email, phone or postal address here (null, never pattern-guessed). OpenAustralia API needs a key. Re-run the builder after data.gov.au is back and check for an official APH contact dataset.',
    'MISSING BODIES: NSW, QLD, WA, TAS, ACT and NT parliaments (parliament sites return 403 to plain clients; no open dataset with current members found; Wikidata end-dates are too incomplete to list current members reliably). Regions for these states exist so federal reps and the executives still appear for those users.',
    'VICTORIA caveat: the 28 November 2026 state election has just occurred; the site lists 71 current Legislative Assembly and 32 current Legislative Council members on the build date, so the list may be mid-transition. Re-run later. Pages of newly elected members say contact details "will be added soon", so they have null email/phone/address (38 of 103 at build time). Victorian givenName/familyName are only set where the split is unambiguous (two-word names); otherwise null.',
    'SOUTH AUSTRALIA: Legislative Council entries list the parliamentary office address (the API gives no electorate office for councillors) and have no district. House of Assembly postal address = postal address if given, else street address of the electorate office; phone = office telephone, else mobile as published.',
    'Federal members who are also listed for another house historically are classified from the Handbook electorate-service record (ongoing electorate service => Member, otherwise Senator).',
    'Executives carry no email/phone (official sources found only a web contact page for the PM, https://www.pm.gov.au/contact, linked from the pm.gov.au home page; not fetched because the site then blocked automated access). The PM and Foreign Minister also appear as legislators (Member for Grayndler; Senator for South Australia).',
  ].concat(notes).join('\n'),
};
writeFileSync(OUT, JSON.stringify({ meta, regions: REGIONS, reps: out }, null, 2) + '\n');
console.log(`Wrote ${out.length} reps to ${OUT}`);
