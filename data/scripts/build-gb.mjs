#!/usr/bin/env node
// Builds data/reps/GB.json (United Kingdom).
// Usage: node data/scripts/build-gb.mjs [--refresh]   (--refresh ignores the raw download cache)
//
// Sources (all official / open datasets derived from them):
//  - UK Parliament Members API (House of Commons MPs + contact details)   Open Parliament Licence v3.0
//  - ONS Open Geography Portal ArcGIS lookups (ward -> constituency, ward -> region)   Open Government Licence v3.0
//  - Scottish Parliament open data API (data.parliament.scot)   Scottish Parliament Copyright Licence (aligned with OGL v3.0)
//  - Senedd Cymru ModernGov web service (business.senedd.wales)   OGL per senedd.wales open data page (unconfirmed for this endpoint)
//  - Northern Ireland Assembly open data (data.niassembly.gov.uk)   Open Government Licence v3.0 (NI Assembly)
//  - gov.uk (Prime Minister, Foreign Secretary)   Open Government Licence v3.0
// Lords is deliberately skipped.
import { mkdirSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..');
const CACHE = join(ROOT, '.cache', 'gb');
const OUT = join(ROOT, 'reps', 'GB.json');
const REFRESH = process.argv.includes('--refresh');
const UA = 'jw-letters-data-builder';
const MIN_GAP_MS = 350;
const NOW = new Date();
const TODAY = NOW.toISOString().slice(0, 10);

mkdirSync(CACHE, { recursive: true });
mkdirSync(dirname(OUT), { recursive: true });

// ---------- polite cached fetch ----------
const lastHit = new Map();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function throttle(host) {
  const wait = (lastHit.get(host) || 0) + MIN_GAP_MS - Date.now();
  lastHit.set(host, Math.max(Date.now(), lastHit.get(host) || 0) + Math.max(wait, 0));
  if (wait > 0) await sleep(wait);
}
async function getText(url, cacheKey) {
  const file = join(CACHE, cacheKey);
  if (!REFRESH && existsSync(file)) return readFileSync(file, 'utf8');
  const host = new URL(url).host;
  let lastErr;
  for (let attempt = 0; attempt < 5; attempt++) {
    await throttle(host);
    try {
      const res = await fetch(url, { headers: { 'User-Agent': UA, Accept: '*/*' } });
      if (res.ok) {
        const text = await res.text();
        writeFileSync(file, text);
        return text;
      }
      lastErr = new Error(`${res.status} ${url}`);
      if (res.status === 404) break;
    } catch (e) {
      lastErr = e;
    }
    await sleep(1500 * (attempt + 1));
  }
  throw lastErr;
}
const getJson = async (url, key) => JSON.parse(await getText(url, key));

// ---------- helpers ----------
const clean = (s) => {
  if (s == null) return null;
  const t = String(s).replace(/\s+/g, ' ').trim();
  return t || null;
};
const HONORIFICS = /^(?:(?:Rt\.? Hon\.?|Right Honourable|Mr|Mrs|Ms|Miss|Mx|Dr|Sir|Dame|Lord|Lady|Rev(?:erend)?|Prof(?:essor)?|The|Hon\.?|Cllr|Baroness|Baron|Earl|Viscount|Dr\.)\s+)+/i;
const stripHonorifics = (s) => clean(String(s || '').trim().replace(HONORIFICS, ''));
const normName = (s) =>
  String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '');
const joinAddr = (parts) => clean(parts.map(clean).filter(Boolean).join(', '));
const isEmail = (e) => typeof e === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e.trim());
const goodEmail = (e) => (isEmail(e) ? e.trim() : null);
const goodUrl = (u) => {
  const t = clean(u);
  if (!t) return null;
  if (/^https?:\/\//i.test(t)) return t;
  if (/^www\./i.test(t)) return 'http://' + t;
  return null;
};

// ---------- regions ----------
const REGIONS = [
  { code: 'ENG-NE', name: 'North East', kind: 'region', ons: 'North East' },
  { code: 'ENG-NW', name: 'North West', kind: 'region', ons: 'North West' },
  { code: 'ENG-YH', name: 'Yorkshire and The Humber', kind: 'region', ons: 'Yorkshire and The Humber' },
  { code: 'ENG-EM', name: 'East Midlands', kind: 'region', ons: 'East Midlands' },
  { code: 'ENG-WM', name: 'West Midlands', kind: 'region', ons: 'West Midlands' },
  { code: 'ENG-EE', name: 'East of England', kind: 'region', ons: 'East of England' },
  { code: 'ENG-LON', name: 'London', kind: 'region', ons: 'London' },
  { code: 'ENG-SE', name: 'South East', kind: 'region', ons: 'South East' },
  { code: 'ENG-SW', name: 'South West', kind: 'region', ons: 'South West' },
  { code: 'SCT', name: 'Scotland', kind: 'nation' },
  { code: 'WLS', name: 'Wales', kind: 'nation' },
  { code: 'NIR', name: 'Northern Ireland', kind: 'nation' },
];
const ONS_TO_CODE = Object.fromEntries(REGIONS.filter((r) => r.ons).map((r) => [normName(r.ons), r.code]));

// ---------- ONS: constituency -> region ----------
const ONS_BASE = 'https://services1.arcgis.com/ESMARspQHYMw9BZ9/arcgis/rest/services';
async function arcgisAll(service, fields, prefix) {
  const rows = [];
  for (let offset = 0; ; offset += 1000) {
    const url = `${ONS_BASE}/${service}/FeatureServer/0/query?where=1%3D1&outFields=${fields}&returnGeometry=false&orderByFields=ObjectId&resultOffset=${offset}&resultRecordCount=1000&f=json`;
    const j = await getJson(url, `${prefix}-${offset}.json`);
    if (j.error) throw new Error(`ArcGIS error ${service}: ${JSON.stringify(j.error)}`);
    const feats = j.features || [];
    rows.push(...feats.map((f) => f.attributes));
    if (!j.exceededTransferLimit && feats.length < 1000) break;
    if (!feats.length) break;
  }
  return rows;
}
async function buildConstituencyRegionMap() {
  // ward -> constituency (July 2024 constituencies), ward -> region (2024 ward lookup)
  const wardPcon = await arcgisAll('WD24_PCON24_LAD24_UTLA24_UK_LU', 'WD24CD,PCON24CD,PCON24NM,LAD24CD', 'ons-wd24-pcon24');
  const wardRgn = await arcgisAll('WD24_LAD24_CTYUA_RGN_CTRY_UK_LU', 'WD24CD,LAD24CD,RGN24NM,CTRY24NM', 'ons-wd24-rgn24');
  const wardToRegion = new Map(wardRgn.filter((w) => w.RGN24NM).map((w) => [w.WD24CD, w.RGN24NM]));
  const ladToRegion = new Map(wardRgn.filter((w) => w.RGN24NM).map((w) => [w.LAD24CD, w.RGN24NM]));
  const votes = new Map(); // pcon code -> Map(region -> count)
  const names = new Map();
  for (const w of wardPcon) {
    names.set(w.PCON24CD, w.PCON24NM);
    const rgn = wardToRegion.get(w.WD24CD) || ladToRegion.get(w.LAD24CD);
    if (!rgn) continue;
    const m = votes.get(w.PCON24CD) || new Map();
    m.set(rgn, (m.get(rgn) || 0) + 1);
    votes.set(w.PCON24CD, m);
  }
  const byName = new Map(); // normalised constituency name -> { code, countryPrefix, region }
  for (const [code, name] of names) {
    let region = null;
    const m = votes.get(code);
    if (m) region = [...m.entries()].sort((a, b) => b[1] - a[1])[0][0];
    byName.set(normName(name), { code, name, region });
  }
  return byName;
}
function regionFromPcon(info) {
  if (!info) return null;
  const p = info.code[0];
  if (p === 'S') return 'SCT';
  if (p === 'W') return 'WLS';
  if (p === 'N') return 'NIR';
  if (p === 'E') return info.region ? ONS_TO_CODE[normName(info.region)] || null : null;
  return null;
}

// ---------- House of Commons ----------
const MEMBERS_API = 'https://members-api.parliament.uk/api';
async function buildCommons(pconByName, problems) {
  const members = [];
  const take = 20;
  for (let skip = 0; ; skip += take) {
    const j = await getJson(`${MEMBERS_API}/Members/Search?House=1&IsCurrentMember=true&skip=${skip}&take=${take}`, `mp-search-${skip}.json`);
    members.push(...j.items.map((i) => i.value));
    if (skip + take >= j.totalResults || !j.items.length) break;
  }
  const reps = [];
  const memberById = new Map();
  for (const m of members) {
    const id = m.id;
    memberById.set(id, m);
    const contactJson = await getJson(`${MEMBERS_API}/Members/${id}/Contact`, `mp-contact-${id}.json`);
    const entries = contactJson.value || [];
    const parl = entries.find((e) => e.type === 'Parliamentary office');
    const cons = entries.find((e) => e.type === 'Constituency office');
    const emails = [parl?.email, cons?.email].map(goodEmail).filter(Boolean);
    const phones = [parl?.phone, cons?.phone].map(clean).filter(Boolean);
    const web = entries.find((e) => e.type === 'Website' && e.isWebAddress);
    const addrEntry = parl || cons;
    const postalAddress = addrEntry
      ? joinAddr([addrEntry.line1, addrEntry.line2, addrEntry.line3, addrEntry.line4, addrEntry.line5, addrEntry.postcode])
      : null;
    const constituency = m.latestHouseMembership?.membershipFrom;
    const info = pconByName.get(normName(constituency));
    const region = regionFromPcon(info);
    if (!region) problems.push(`MP ${id} ${m.nameDisplayAs}: no region for constituency "${constituency}"`);
    // name: nameListAs is "Family, Honorific Given"
    const [fam, ...rest] = String(m.nameListAs || '').split(',');
    const familyName = clean(fam);
    const givenName = stripHonorifics(rest.join(','));
    const name = clean([givenName, familyName].filter(Boolean).join(' ')) || stripHonorifics(m.nameDisplayAs);
    reps.push({
      id: `GB-MP-${id}`,
      country: 'GB',
      level: 'national',
      category: 'legislator',
      region,
      regionServed: region,
      body: 'House of Commons',
      role: 'Member of Parliament',
      name,
      givenName,
      familyName,
      gender: m.gender === 'F' || m.gender === 'M' ? m.gender : null,
      party: clean(m.latestParty?.name),
      district: constituency || null,
      email: emails[0] || null,
      phone: phones[0] || null,
      website: goodUrl(web?.line1) || `https://members.parliament.uk/member/${id}/contact`,
      contactUrl: null,
      postalAddress,
      source: `https://members-api.parliament.uk/api/Members/${id}/Contact`,
      retrievedAt: TODAY,
    });
  }
  return { reps, memberById };
}

// ---------- Scottish Parliament ----------
const SP = 'https://data.parliament.scot/api';
async function buildScotland(notes) {
  const get = async (n) => getJson(`${SP}/${n}`, `sp-${n}.json`);
  const D = {};
  for (const n of ['Members', 'EmailAddresses', 'Addresses', 'Websites', 'Parties', 'Constituencies', 'Regions',
    'MemberElectionConstituencyStatuses', 'MemberElectionRegionStatuses', 'MemberParties']) D[n] = await get(n);
  let phones = [];
  try {
    const t = await getText(`${SP}/Telephones`, 'sp-Telephones.json');
    const j = JSON.parse(t);
    if (Array.isArray(j)) phones = j;
    else throw new Error(String(j));
  } catch (e) {
    // do not cache an error message
    notes.push('Scottish Parliament /api/Telephones returned an error at build time; MSP phone numbers left null.');
    try { (await import('node:fs')).unlinkSync(join(CACHE, 'sp-Telephones.json')); } catch {}
  }
  const isCur = (r) => r.ValidUntilDate == null || new Date(r.ValidUntilDate) > NOW;
  const consById = new Map(D.Constituencies.map((c) => [c.ID, c]));
  const regById = new Map(D.Regions.map((r) => [r.ID, r]));
  const partyById = new Map(D.Parties.map((p) => [p.ID, p]));
  const group = (arr) => arr.reduce((m, r) => (m.get(r.PersonID)?.push(r) || m.set(r.PersonID, [r]), m), new Map());
  const emailBy = group(D.EmailAddresses), addrBy = group(D.Addresses), webBy = group(D.Websites), phoneBy = group(phones);
  const consBy = group(D.MemberElectionConstituencyStatuses.filter((r) => r.ElectionStatusID === 1 && isCur(r)));
  const regBy = group(D.MemberElectionRegionStatuses.filter((r) => r.ElectionStatusID === 1 && isCur(r)));
  const partyBy = group(D.MemberParties.filter(isCur));
  const reps = [];
  for (const m of D.Members.filter((x) => x.IsCurrent)) {
    const id = m.PersonID;
    // email preference: Work(1) > Ministerial(3) > Constituency(2); Personal(4) and AD(5) never used
    let email = null;
    for (const t of [1, 3, 2]) {
      const e = (emailBy.get(id) || []).find((x) => x.EmailAddressTypeID === t && goodEmail(x.Address));
      if (e) { email = goodEmail(e.Address); break; }
    }
    let phone = null;
    for (const t of [1, 6, 7, 4]) {
      const p = (phoneBy.get(id) || []).find((x) => x.TelephoneTypeID === t && clean(x.Number || x.TelephoneNumber));
      if (p) { phone = clean(p.Number || p.TelephoneNumber); break; }
    }
    const as = addrBy.get(id) || [];
    const a = as.find((x) => x.AddressTypeID === 1) || as.find((x) => x.AddressTypeID === 2);
    const postalAddress = a ? joinAddr([a.Line1, a.Line2, a.Town, a.Region, a.PostCode]) : null;
    const bio = (webBy.get(id) || []).find((x) => x.WebSiteTypeID === 1);
    const consRow = (consBy.get(id) || [])[0];
    const regRow = (regBy.get(id) || [])[0];
    const district = consRow ? consById.get(consRow.ConstituencyID)?.Name
      : regRow ? regById.get(regRow.RegionID)?.Name : null;
    const partyRow = (partyBy.get(id) || []).sort((x, y) => new Date(y.ValidFromDate) - new Date(x.ValidFromDate))[0];
    const [fam, ...rest] = String(m.ParliamentaryName || '').split(',');
    const familyName = clean(fam);
    const givenName = clean(rest.join(',')) || clean(m.PreferredName);
    const name = clean([givenName, familyName].filter(Boolean).join(' '));
    reps.push({
      id: `GB-SP-${id}`,
      country: 'GB',
      level: 'regional',
      category: 'legislator',
      region: 'SCT',
      regionServed: 'SCT',
      body: 'Scottish Parliament',
      role: 'Member of the Scottish Parliament',
      name,
      givenName,
      familyName,
      gender: m.GenderTypeID === 1 ? 'F' : m.GenderTypeID === 2 ? 'M' : null,
      party: partyRow ? clean(partyById.get(partyRow.PartyID)?.PreferredName || partyById.get(partyRow.PartyID)?.ActualName) : null,
      district: district || null,
      email,
      phone,
      website: goodUrl(bio?.WebURL),
      contactUrl: null,
      postalAddress,
      source: 'https://data.parliament.scot/api/Members',
      retrievedAt: TODAY,
    });
  }
  return reps;
}

// ---------- Senedd ----------
function xmlTag(block, tag) {
  const m = block.match(new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`));
  return m ? m[1].replace(/&amp;/g, '&').replace(/&apos;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').trim() : null;
}
async function buildSenedd() {
  const xml = await getText('https://business.senedd.wales/mgwebservice.asmx/GetCouncillorsByWard', 'senedd-councillors-by-ward.xml');
  const reps = [];
  for (const wardBlock of xml.split('<ward>').slice(1)) {
    const constituency = xmlTag(wardBlock, 'wardtitle');
    for (const c of wardBlock.split('<councillor>').slice(1)) {
      const body = c.split('</councillor>')[0];
      const terms = [...body.matchAll(/<enddate>([^<]*)<\/enddate>/g)].map((x) => x[1].trim());
      if (terms.length && !terms.includes('unspecified')) continue; // no current term
      const id = xmlTag(body, 'councillorid');
      const full = xmlTag(body, 'fullusername');
      const name = clean(String(full).replace(/\s+(MS|AS|MSs)$/i, ''));
      const work = body.match(/<workaddress>([\s\S]*?)<\/workaddress>/)?.[1] || '';
      reps.push({
        id: `GB-SENEDD-${id}`,
        country: 'GB',
        level: 'regional',
        category: 'legislator',
        region: 'WLS',
        regionServed: 'WLS',
        body: 'Senedd Cymru (Welsh Parliament)',
        role: 'Member of the Senedd',
        name,
        givenName: null, // source gives only a display name; not split to avoid mis-parsing Welsh names
        familyName: null,
        gender: null,
        party: clean(xmlTag(body, 'politicalpartytitle')),
        district: clean(constituency),
        email: goodEmail(xmlTag(work, 'email')),
        phone: clean(xmlTag(work, 'phone')),
        website: `https://business.senedd.wales/mgUserInfo.aspx?UID=${id}`,
        contactUrl: null,
        postalAddress: joinAddr(['line1', 'line2', 'line3', 'postcode'].map((t) => xmlTag(work, t))),
        source: 'https://business.senedd.wales/mgwebservice.asmx/GetCouncillorsByWard',
        retrievedAt: TODAY,
      });
    }
  }
  return reps;
}

// ---------- Northern Ireland Assembly ----------
async function buildNI() {
  const NI = 'https://data.niassembly.gov.uk/members.asmx';
  const mem = await getJson(`${NI}/GetAllCurrentMembers_JSON`, 'ni-current-members.json');
  const con = await getJson(`${NI}/GetAllMemberContactDetails_JSON`, 'ni-contact-details.json');
  const asArr = (x) => (Array.isArray(x) ? x : x ? [x] : []);
  const contactBy = new Map();
  for (const c of asArr(con.AllMembersList?.Member)) {
    if (!contactBy.has(c.PersonId)) contactBy.set(c.PersonId, []);
    contactBy.get(c.PersonId).push(c);
  }
  const reps = [];
  for (const m of asArr(mem.AllMembersList?.Member)) {
    const cs = contactBy.get(m.PersonId) || [];
    const office = cs.find((c) => String(c.locTypeId) === '1'); // NIA (Parliament Buildings) office
    const constit = cs.find((c) => String(c.locTypeId) === '2'); // constituency office
    const email = goodEmail(office?.EmaiAddress) || goodEmail(constit?.EmaiAddress);
    const phone = clean(office?.TelephoneNumber) || clean(constit?.TelephoneNumber);
    const addr = office || constit;
    const postalAddress = addr
      ? joinAddr([addr.RoomNumber && addr.RoomNumber !== 'TBC' ? addr.RoomNumber : null, addr.Address1, addr.Address2, addr.Address3, addr.TownCity, addr.Postcode])
      : null;
    const givenName = clean(m.MemberFirstName), familyName = clean(m.MemberLastName);
    reps.push({
      id: `GB-NIA-${m.PersonId}`,
      country: 'GB',
      level: 'regional',
      category: 'legislator',
      region: 'NIR',
      regionServed: 'NIR',
      body: 'Northern Ireland Assembly',
      role: 'Member of the Legislative Assembly',
      name: clean([givenName, familyName].filter(Boolean).join(' ')),
      givenName,
      familyName,
      gender: null,
      party: clean(m.PartyName),
      district: clean(m.ConstituencyName),
      email,
      phone,
      website: 'https://www.niassembly.gov.uk/members/',
      contactUrl: null,
      postalAddress,
      source: 'https://data.niassembly.gov.uk/members.asmx/GetAllMemberContactDetails_JSON',
      retrievedAt: TODAY,
    });
  }
  return reps;
}

// ---------- Executives ----------
// Verified on gov.uk 2026-12-15: PM page "Andy Burnham became Prime Minister on 20 July 2026";
// Foreign Secretary page "Ed Miliband was appointed Secretary of State for Foreign, Commonwealth and Development Affairs on 20 July 2026".
// The script re-checks the live gov.uk pages and aborts if the office-holder name differs from the one below.
const EXEC = [
  {
    id: 'GB-EXEC-PM', page: 'https://www.gov.uk/government/ministers/prime-minister', holder: 'Andy Burnham',
    givenName: 'Andy', familyName: 'Burnham', role: 'Prime Minister', body: 'HM Government (Prime Minister’s Office)',
    contactUrl: 'https://contact.no10.gov.uk/', postalAddress: null, mpName: 'Burnham',
  },
  {
    id: 'GB-EXEC-FS', page: 'https://www.gov.uk/government/ministers/secretary-of-state-for-foreign-commonwealth-and-development-affairs', holder: 'Ed Miliband',
    givenName: 'Ed', familyName: 'Miliband', role: 'Secretary of State for Foreign, Commonwealth and Development Affairs (Foreign Secretary)',
    body: 'Foreign, Commonwealth & Development Office',
    contactUrl: 'https://www.gov.uk/guidance/contact-the-fcdo', postalAddress: 'King Charles Street, London, SW1A 2AH',
  },
];
async function buildExecutives(commonsReps) {
  const reps = [];
  for (const e of EXEC) {
    const key = `gov-${e.id}.html`;
    const html = await getText(e.page, key);
    const text = html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ');
    if (!text.includes(e.holder)) {
      throw new Error(`gov.uk page ${e.page} no longer names ${e.holder}; update EXEC in build-gb.mjs after verifying the current office-holder.`);
    }
    const mp = commonsReps.find((r) => r.name === e.holder);
    reps.push({
      id: e.id,
      country: 'GB',
      level: 'national',
      category: 'executive',
      region: null,
      regionServed: null,
      body: e.body,
      role: e.role,
      name: e.holder,
      givenName: e.givenName,
      familyName: e.familyName,
      gender: mp?.gender ?? null,
      party: mp?.party ?? null,
      district: null,
      email: null, // gov.uk publishes a contact form, not an email address
      phone: null,
      website: e.page,
      contactUrl: e.contactUrl,
      postalAddress: e.postalAddress,
      source: e.page,
      retrievedAt: TODAY,
    });
  }
  return reps;
}

// ---------- main ----------
async function main() {
  const problems = [];
  const notes = [];
  console.log('ONS constituency -> region lookup...');
  const pconByName = await buildConstituencyRegionMap();
  console.log('House of Commons...');
  const { reps: mps } = await buildCommons(pconByName, problems);
  console.log('Scottish Parliament...');
  const msps = await buildScotland(notes);
  console.log('Senedd...');
  const mss = await buildSenedd();
  console.log('Northern Ireland Assembly...');
  const mlas = await buildNI();
  console.log('Executives...');
  const execs = await buildExecutives(mps);

  if (problems.length) {
    console.error(problems.join('\n'));
    throw new Error(`${problems.length} MPs without a region`);
  }

  const seen = new Set();
  const reps = [...execs, ...mps, ...msps, ...mss, ...mlas].filter((r) => (seen.has(r.id) ? false : seen.add(r.id)));
  const levelRank = { national: 0, regional: 1 };
  const lastWord = (n) => String(n).split(' ').pop();
  reps.sort((a, b) =>
    levelRank[a.level] - levelRank[b.level] ||
    (a.category === b.category ? 0 : a.category === 'executive' ? -1 : 1) ||
    String(a.region || '').localeCompare(String(b.region || '')) ||
    String(a.familyName || lastWord(a.name)).localeCompare(String(b.familyName || lastWord(b.name)), 'en') ||
    a.id.localeCompare(b.id));

  const out = {
    meta: {
      country: 'GB',
      generatedAt: NOW.toISOString().replace(/\.\d+Z$/, 'Z'),
      sources: [
        { name: 'UK Parliament Members API (House of Commons members and contact details)', url: 'https://members-api.parliament.uk', licence: 'Open Parliament Licence v3.0 (https://www.parliament.uk/site-information/copyright-parliament/open-parliament-licence/)' },
        { name: 'ONS Open Geography Portal: ward-to-constituency (WD24_PCON24_LAD24_UTLA24_UK_LU) and ward-to-region (WD24_LAD24_CTYUA_RGN_CTRY_UK_LU) lookups', url: 'https://geoportal.statistics.gov.uk', licence: 'Open Government Licence v3.0 (contains OS data © Crown copyright and database right; Office for National Statistics)' },
        { name: 'Scottish Parliament open data API', url: 'https://data.parliament.scot', licence: 'Scottish Parliament Copyright Licence (https://www.parliament.scot/about/copyright), which the Parliament states is aligned with OGL v3.0; the data portal page itself shows no licence wording (only a copyright footer), so confirm before wider redistribution' },
        { name: 'Senedd Cymru web service (business.senedd.wales)', url: 'https://business.senedd.wales/mgwebservice.asmx', licence: 'Senedd open data page (https://senedd.wales/help/open-data/) states Open Government Licence; other Senedd re-use pages reference a non-commercial open licence, and this ModernGov endpoint states none, so treat as unconfirmed' },
        { name: 'Northern Ireland Assembly open data', url: 'https://data.niassembly.gov.uk', licence: 'Open Government Licence v3.0 (stated on https://data.niassembly.gov.uk; attribution: Contains Parliamentary information licensed under the Open Government Licence v3.0)' },
        { name: 'GOV.UK ministers pages (Prime Minister, Foreign Secretary) and organisation contact pages', url: 'https://www.gov.uk/government/ministers', licence: 'Open Government Licence v3.0' },
      ],
      notes: [
        'House of Lords is intentionally skipped.',
        'Regions: 9 English regions plus Scotland (SCT), Wales (WLS), Northern Ireland (NIR). An MP\'s region is derived from the ONS ward lookups (each 2024 Westminster constituency takes the ONS region of the majority of its wards; English constituencies do not cross region boundaries); constituencies outside England map to their nation via the ONS PCON24 code prefix (S14, W07, N06). Constituency names are matched to the Members API by normalised name.',
        'Regional level = Scottish Parliament (MSPs: constituency and regional list), Senedd Cymru (Members of the Senedd, elected 2026, 16 multi-member constituencies), Northern Ireland Assembly (MLAs). All devolved members are tagged with their nation code as region.',
        'MP email/phone/address: Parliamentary office entry preferred, else constituency office entry, as published by the Members API; null where neither provides one. Some members publish no email.',
        'MSP email: Work email preferred, then Ministerial, then Constituency; Personal and AD email types are never used. MLA email: Assembly (Parliament Buildings) office address preferred, else constituency office; MLA phone numbers come from the constituency office entries.',
        'Senedd members: the source supplies a display name only, so givenName/familyName and gender are null. Gender is only set where the source states it (MPs, MSPs).',
        'Executives: Prime Minister and Foreign Secretary verified on gov.uk at build time; they have a contact form URL rather than a published email address.',
        ...notes,
      ].join(' '),
    },
    regions: REGIONS.map(({ code, name, kind }) => ({ code, name, kind })),
    reps,
  };
  writeFileSync(OUT, JSON.stringify(out, null, 2) + '\n');
  const by = (f) => reps.filter(f).length;
  console.log(`Wrote ${OUT}: ${reps.length} reps (MPs ${mps.length}, MSPs ${msps.length}, MSs ${mss.length}, MLAs ${mlas.length}, executives ${execs.length})`);
  console.log(`With email: ${by((r) => r.email)}; with phone: ${by((r) => r.phone)}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
