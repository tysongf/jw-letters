#!/usr/bin/env node
// Builds data/reps/CA.json (Canada). Re-runnable: node data/scripts/build-ca.mjs [--refresh]
// Raw downloads are cached in data/.cache/ca/ (use --refresh to re-download).
//
// Sources (see meta.sources in the output):
//  - House of Commons: ourcommons.ca member roster (XML, current members only) + each member page for contact.
//  - Executives: pm.gc.ca cabinet page (PM + Minister of Foreign Affairs), contact from the member's ourcommons page.
//  - Quebec: assnat.qc.ca (official; Represent is stale for QC after the 2026-10-05 election).
//  - Newfoundland and Labrador: assembly.nl.ca members-index.js (official; Represent is stale).
//  - Nunavut: assembly.nu.ca (not in Represent).
//  - AB, BC, MB, NB, NS, NT, ON, PE, SK: Open North Represent (scrapes official legislature sites);
//    NB e-mail addresses are decoded from the legnb.ca member pages (Cloudflare-obfuscated, published addresses).
//  - Yukon: yukonassembly.ca blocks automated clients (HTTP 403 / Cloudflare challenge) and Represent is stale
//    (pre-2025-election roster), so Yukon MLAs are intentionally omitted.
import { mkdirSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..');
const CACHE = join(ROOT, '.cache', 'ca');
const OUT = join(ROOT, 'reps', 'CA.json');
const REFRESH = process.argv.includes('--refresh');
const TODAY = '2026-12-15';
const UA = 'jw-letters-data-builder';
const MIN_GAP_MS = 350;

mkdirSync(CACHE, { recursive: true });
mkdirSync(dirname(OUT), { recursive: true });

// ---------- fetching ----------
const lastHit = new Map();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function polite(host) {
  const wait = (lastHit.get(host) || 0) + MIN_GAP_MS - Date.now();
  if (wait > 0) await sleep(wait);
  lastHit.set(host, Date.now());
}
async function get(url, cacheName) {
  const file = join(CACHE, cacheName);
  if (!REFRESH && existsSync(file)) return readFileSync(file, 'utf8');
  mkdirSync(dirname(file), { recursive: true });
  const host = new URL(url).host;
  let lastErr;
  for (let attempt = 0; attempt < 3; attempt++) {
    await polite(host);
    try {
      const res = await fetch(url, { headers: { 'User-Agent': UA }, redirect: 'follow' });
      if (!res.ok) throw new Error(`HTTP ${res.status} ${url}`);
      const text = await res.text();
      writeFileSync(file, text);
      return text;
    } catch (e) {
      lastErr = e;
      await sleep(1000 * (attempt + 1));
    }
  }
  throw lastErr;
}
const getJson = async (url, name) => JSON.parse(await get(url, name));

// ---------- helpers ----------
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
const decode = (s) =>
  s
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d))
    .replace(/&([a-z]+);/gi, (m, n) => ENT[n.toLowerCase()] ?? m);
const clean = (s) => decode(String(s ?? '')).replace(/\s+/g, ' ').trim();
const nn = (s) => {
  const v = clean(s);
  return v ? v : null;
};
const textLines = (html) =>
  decode(
    html
      .replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, '')
      .replace(/<(br|\/p|\/div|\/li|\/h\d|\/tr|\/td)[^>]*>/gi, '\n')
      .replace(/<[^>]+>/g, ' '),
  )
    .split('\n')
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter(Boolean);
const slug = (s) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const goodEmail = (e) => {
  const v = nn(e);
  return v && EMAIL.test(v) ? v : null;
};
const oneLine = (s) =>
  nn(
    String(s ?? '')
      .split('\n')
      .map((x) => x.trim())
      .filter(Boolean)
      .join(', '),
  );
const decodeCf = (hex) => {
  const key = parseInt(hex.slice(0, 2), 16);
  let out = '';
  for (let i = 2; i < hex.length; i += 2) out += String.fromCharCode(parseInt(hex.slice(i, i + 2), 16) ^ key);
  return out;
};
const phoneFmt = (p) => nn(String(p ?? '').replace(/^1[ -]/, '').replace(/\s+/g, ' '));

const REGIONS = [
  ['AB', 'Alberta', 'province'], ['BC', 'British Columbia', 'province'], ['MB', 'Manitoba', 'province'],
  ['NB', 'New Brunswick', 'province'], ['NL', 'Newfoundland and Labrador', 'province'],
  ['NS', 'Nova Scotia', 'province'], ['NT', 'Northwest Territories', 'territory'],
  ['NU', 'Nunavut', 'territory'], ['ON', 'Ontario', 'province'], ['PE', 'Prince Edward Island', 'province'],
  ['QC', 'Quebec', 'province'], ['SK', 'Saskatchewan', 'province'], ['YT', 'Yukon', 'territory'],
].map(([code, name, kind]) => ({ code, name, kind }));
const REGION_BY_NAME = Object.fromEntries(REGIONS.map((r) => [r.name.toLowerCase(), r.code]));

const reps = [];
const base = (o) => ({
  country: 'CA', gender: null, givenName: null, familyName: null, party: null, district: null,
  email: null, phone: null, website: null, contactUrl: null, postalAddress: null, retrievedAt: TODAY, ...o,
});

// ---------- House of Commons ----------
const hocByPerson = new Map();
async function buildHoC() {
  const xml = await get('https://www.ourcommons.ca/Members/en/search/xml', 'hoc/members.xml');
  const members = [...xml.matchAll(/<MemberOfParliament>([\s\S]*?)<\/MemberOfParliament>/g)].map((m) => m[1]);
  const tag = (s, t) => (s.match(new RegExp(`<${t}>([\\s\\S]*?)</${t}>`)) || [])[1] ?? '';
  for (const m of members) {
    if (!/<ToDateTime[^>]*xsi:nil="true"/.test(m)) continue; // only sitting members
    const id = tag(m, 'PersonId');
    const first = clean(tag(m, 'PersonOfficialFirstName'));
    const last = clean(tag(m, 'PersonOfficialLastName'));
    const prov = clean(tag(m, 'ConstituencyProvinceTerritoryName'));
    const region = REGION_BY_NAME[prov.toLowerCase()];
    if (!region) throw new Error(`HoC: unknown province ${prov}`);
    const pageUrl = `https://www.ourcommons.ca/Members/en/${id}`;
    const html = await get(pageUrl, `hoc/m-${id}.html`);
    const lines = textLines(html);
    const ci = lines.findIndex((l) => l === 'Contact Details');
    const block = ci >= 0 ? lines.slice(ci, ci + 40) : [];
    const em = html.match(/mailto:([^"]+@parl\.gc\.ca)"/i);
    const email = goodEmail(em ? em[1] : null);
    const wi = block.indexOf('Website');
    const website = wi >= 0 && /^https?:\/\//.test(block[wi + 1] || '') ? block[wi + 1] : null;
    const hi = block.findIndex((l) => l.startsWith('Hill Office'));
    const co = block.findIndex((l) => l.startsWith('Constituency Office'));
    const telIn = (a, b) => {
      const seg = block.slice(a, b > a ? b : undefined);
      const l = seg.find((x) => /^Telephone:/.test(x));
      return l ? nn(l.replace(/^Telephone:\s*/, '')) : null;
    };
    const hillTel = hi >= 0 ? telIn(hi, co > hi ? co : block.length) : null;
    const conTel = co >= 0 ? telIn(co, block.length) : null;
    const hillPostal =
      hi >= 0 && block.slice(hi, hi + 6).some((l) => /House of Commons/.test(l))
        ? 'House of Commons, Ottawa, ON K1A 0A6'
        : null;
    const rec = base({
      id: `CA-FED-${id}`, level: 'national', category: 'legislator', region, regionServed: region,
      body: 'House of Commons', role: 'Member of Parliament', name: `${first} ${last}`.trim(),
      givenName: first || null, familyName: last || null, party: nn(tag(m, 'CaucusShortName')),
      district: nn(tag(m, 'ConstituencyName')), email, phone: hillTel || conTel, website,
      contactUrl: email ? null : pageUrl, postalAddress: hillPostal,
      source: `https://www.ourcommons.ca/Members/en/${id}`,
    });
    reps.push(rec);
    hocByPerson.set(`${slug(first)}|${slug(last)}`, rec);
  }
}

// ---------- Executives ----------
async function buildExecutives() {
  const url = 'https://www.pm.gc.ca/en/cabinet';
  const lines = textLines(await get(url, 'exec/cabinet.html'));
  const holder = (title) => {
    const i = lines.findIndex((l, k) => l === title && k > 0 && /Honourable/.test(lines[k - 1]));
    if (i < 1) throw new Error(`cabinet page: title not found: ${title}`);
    return lines[i - 1].replace(/^(The\s+)?(Right\s+)?Honourable\s+/i, '').trim();
  };
  const specs = [
    ['PM', 'Prime Minister of Canada', 'Prime Minister', 'Prime Minister of Canada', 'https://www.pm.gc.ca/en'],
    ['FM', 'Minister of Foreign Affairs', 'Minister of Foreign Affairs', 'Minister of Foreign Affairs', null],
  ];
  for (const [code, title, role, , site] of specs) {
    const name = holder(title);
    const parts = name.split(' ');
    // match to the MP record by trying all first/last splits
    let mp = null;
    for (let k = 1; k < parts.length && !mp; k++) {
      mp = hocByPerson.get(`${slug(parts.slice(0, k).join(' '))}|${slug(parts.slice(k).join(' '))}`) || null;
    }
    reps.push(
      base({
        id: `CA-EXEC-${code}`, level: 'national', category: 'executive', region: null, regionServed: null,
        body: 'Government of Canada', role, name,
        givenName: mp?.givenName ?? null, familyName: mp?.familyName ?? null, party: mp?.party ?? null,
        district: mp?.district ?? null, email: mp?.email ?? null, phone: mp?.phone ?? null,
        website: site || mp?.source || null, contactUrl: code === 'PM' ? 'https://www.pm.gc.ca/en/connect' : null,
        postalAddress: mp?.postalAddress ?? null, source: url,
      }),
    );
  }
}

// ---------- Open North Represent ----------
const REPRESENT = [
  ['alberta-legislature', 'AB', 'Legislative Assembly of Alberta', 'Member of the Legislative Assembly'],
  ['bc-legislature', 'BC', 'Legislative Assembly of British Columbia', 'Member of the Legislative Assembly'],
  ['manitoba-legislature', 'MB', 'Legislative Assembly of Manitoba', 'Member of the Legislative Assembly'],
  ['new-brunswick-legislature', 'NB', 'Legislative Assembly of New Brunswick', 'Member of the Legislative Assembly'],
  ['nova-scotia-legislature', 'NS', 'Nova Scotia House of Assembly', 'Member of the Legislative Assembly'],
  ['northwest-territories-legislature', 'NT', 'Legislative Assembly of the Northwest Territories', 'Member of the Legislative Assembly'],
  ['ontario-legislature', 'ON', 'Legislative Assembly of Ontario', 'Member of Provincial Parliament'],
  ['pei-legislature', 'PE', 'Legislative Assembly of Prince Edward Island', 'Member of the Legislative Assembly'],
  ['saskatchewan-legislature', 'SK', 'Legislative Assembly of Saskatchewan', 'Member of the Legislative Assembly'],
];
// Represent uses caucus labels instead of party names for Saskatchewan; not a party, so leave null.
const NOT_A_PARTY = new Set(['', 'Government Caucus', 'Opposition Caucus', 'Independent']);

async function buildRepresent() {
  for (const [set, region, body, role] of REPRESENT) {
    const d = await getJson(`https://represent.opennorth.ca/representatives/${set}/?limit=1000`, `${set}.json`);
    for (const r of d.objects) {
      const offices = r.offices || [];
      const withTel = offices.find((o) => o.type === 'constituency' && o.tel) || offices.find((o) => o.tel);
      const withPostal = offices.find((o) => o.type === 'constituency' && o.postal) || offices.find((o) => o.postal);
      const site = nn(r.url) || nn(r.personal_url);
      let email = goodEmail(r.email);
      if (region === 'NB' && !email && /legnb\.ca\/en\/members\/current\//.test(r.source_url || '')) {
        const html = await get(r.source_url, `nb/${slug(r.name)}.html`);
        const cf = html.match(/data-cfemail="([0-9a-f]+)"/);
        if (cf) email = goodEmail(decodeCf(cf[1]));
      }
      reps.push(
        base({
          id: `CA-${region}-${slug(r.district_name || '')}-${slug(r.last_name || r.name)}`,
          level: 'regional', category: 'legislator', region, regionServed: region, body, role,
          name: nn(r.name), givenName: nn(r.first_name), familyName: nn(r.last_name),
          party: NOT_A_PARTY.has(clean(r.party_name)) ? null : nn(r.party_name),
          district: nn(r.district_name), email, phone: phoneFmt(withTel?.tel),
          website: site || (region === 'NB' ? nn(r.source_url) : null),
          contactUrl: email ? null : site || nn(r.source_url),
          postalAddress: oneLine(withPostal?.postal),
          source: nn(r.source_url) || `https://represent.opennorth.ca/representatives/${set}/`,
        }),
      );
    }
  }
}

// ---------- Quebec (assnat.qc.ca) ----------
async function buildQuebec() {
  const html = await get('https://www.assnat.qc.ca/en/deputes/index.html', 'qc/index.html');
  const rows = [
    ...html.matchAll(
      /<tr>\s*<td>\s*<a href="(\/en\/deputes\/([^"\/]+)\/index\.html)">([^<]*)<\/a>\s*<\/td>\s*<td>\s*([^<]*?)\s*<\/td>\s*<td>\s*([^<]*?)\s*<\/td>([\s\S]*?)<\/tr>/g,
    ),
  ];
  const seen = new Set();
  for (const [, href, key, nm, district, party, rest] of rows) {
    if (seen.has(key)) continue;
    seen.add(key);
    const [fam, giv] = clean(nm).split(',').map((s) => s.trim());
    const dir = href.replace('/index.html', '');
    const contact = textLines(await get(`https://www.assnat.qc.ca${dir}/coordonnees.html`, `qc/${key}-coord.html`));
    const ei = contact.lastIndexOf('Electoral division');
    const seg = ei >= 0 ? contact.slice(ei + 1) : [];
    const stop = seg.findIndex((l) => /^(Telephone|Fax):/.test(l));
    const addr = [];
    for (const l of seg) {
      if (/^(Telephone|Fax):/.test(l) || EMAIL.test(l)) break;
      addr.push(l);
    }
    void stop;
    const telL = seg.find((l) => /^Telephone:/.test(l));
    const mail = rest.match(/mailto:([^"]+)"/);
    reps.push(
      base({
        id: `CA-QC-${key}`, level: 'regional', category: 'legislator', region: 'QC', regionServed: 'QC',
        body: 'National Assembly of Québec', role: 'Member of the National Assembly',
        name: `${giv} ${fam}`.trim(), givenName: giv || null, familyName: fam || null, party: nn(party),
        district: nn(district), email: goodEmail(mail ? decode(mail[1]) : null),
        phone: telL ? nn(telL.replace(/^Telephone:\s*/, '')) : null,
        website: `https://www.assnat.qc.ca${href}`, postalAddress: addr.length ? nn(addr.join(', ')) : null,
        source: `https://www.assnat.qc.ca${href}`,
      }),
    );
  }
}

// ---------- Newfoundland and Labrador (assembly.nl.ca) ----------
async function buildNL() {
  const js = await get('https://www.assembly.nl.ca/js/members-index.js', 'nl/members-index.js');
  const items = [...js.matchAll(/\{\s*name:\s*'([\s\S]*?)',\s*district:\s*'([\s\S]*?)',\s*party:\s*'([\s\S]*?)',\s*phone:\s*'([\s\S]*?)',\s*email:\s*'([\s\S]*?)'\s*\}/g)];
  for (const [, nameHtml, district, party, phone, emailHtml] of items) {
    const href = (nameHtml.match(/href="([^"]+)"/) || [])[1];
    const [fam, giv] = clean(nameHtml.replace(/<[^>]+>/g, '')).split(',').map((s) => s.trim());
    const mail = (emailHtml.match(/mailto:([^"]+)"/) || [])[1];
    const unesc = (s) => s.replace(/\\'/g, "'");
    reps.push(
      base({
        id: `CA-NL-${slug(unesc(district))}-${slug(fam)}`, level: 'regional', category: 'legislator',
        region: 'NL', regionServed: 'NL', body: 'Newfoundland and Labrador House of Assembly',
        role: 'Member of the House of Assembly', name: `${giv} ${fam}`.trim(), givenName: giv || null,
        familyName: fam || null, party: nn(unesc(party)), district: nn(unesc(district)),
        email: goodEmail(mail), phone: nn(phone), website: href ? `https://www.assembly.nl.ca${href}` : null,
        source: 'https://www.assembly.nl.ca/js/members-index.js',
      }),
    );
  }
}

// ---------- Nunavut (assembly.nu.ca) ----------
async function buildNU() {
  const html = await get('https://assembly.nu.ca/members/mla', 'nu/mla.html');
  const nodes = [
    ...html.matchAll(
      /<a[^>]*href="(\/node\/\d+)"[\s\S]*?field-member-name"><strong[^>]*>([^<]+)<\/strong>[\s\S]*?Constituency:\s*<\/strong><div class="field-content">([^<]+)<\/div>/g,
    ),
  ].map((m) => [m[1], clean(m[2]), clean(m[3])]);
  const seen = new Set();
  for (const [href, label, listDistrict] of nodes) {
    if (seen.has(href)) continue;
    seen.add(href);
    const name = label.replace(/^Honourable\s+/, '');
    const page = textLines(await get(`https://assembly.nu.ca${href}`, `nu/${href.split('/').pop()}.html`));
    const li = page.indexOf('Legislative Office');
    const ci = page.indexOf('Constituency Office');
    const leg = li >= 0 ? page.slice(li, ci > li ? ci : li + 6) : [];
    const grab = (arr, p) => {
      const l = arr.find((x) => x.startsWith(p));
      return l ? nn(l.slice(p.length)) : null;
    };
    const conArr = ci >= 0 ? page.slice(ci + 1) : [];
    const addr = [];
    for (const l of conArr) {
      if (/^(Phone|Fax|Email):/.test(l)) break;
      addr.push(l);
    }
    const parts = name.split(' ');
    const fam = parts.length > 1 ? parts.slice(-1)[0] : name;
    const giv = parts.length > 1 ? parts.slice(0, -1).join(' ') : null;
    const district = listDistrict;
    reps.push(
      base({
        id: `CA-NU-${slug(district)}-${slug(fam)}`, level: 'regional', category: 'legislator',
        region: 'NU', regionServed: 'NU', body: 'Legislative Assembly of Nunavut',
        role: 'Member of the Legislative Assembly', name, givenName: giv, familyName: fam, party: null,
        district: nn(district), email: goodEmail(grab(leg, 'Email:')), phone: grab(leg, 'Phone:'),
        website: `https://assembly.nu.ca${href}`, postalAddress: addr.length ? nn(addr.join(', ')) : null,
        source: `https://assembly.nu.ca${href}`,
      }),
    );
  }
}

// ---------- run ----------
await buildHoC();
await buildExecutives();
await buildRepresent();
await buildQuebec();
await buildNL();
await buildNU();

// dedupe by id (suffix on collision so distinct people are never dropped)
const seenIds = new Map();
for (const r of reps) {
  const n = (seenIds.get(r.id) || 0) + 1;
  seenIds.set(r.id, n);
  if (n > 1) r.id = `${r.id}-${n}`;
}
const lvl = { national: 0, regional: 1 };
reps.sort(
  (a, b) =>
    lvl[a.level] - lvl[b.level] ||
    (a.region || '').localeCompare(b.region || '') ||
    (a.category === b.category ? 0 : a.category === 'executive' ? -1 : 1) ||
    (a.familyName || a.name).localeCompare(b.familyName || b.name, 'en') ||
    a.id.localeCompare(b.id),
);

const meta = {
  country: 'CA',
  generatedAt: new Date().toISOString().replace(/\.\d+Z$/, 'Z'),
  sources: [
    { name: 'House of Commons member roster and member pages (ourcommons.ca)', url: 'https://www.ourcommons.ca/Members/en/search/xml',
      licence: 'House of Commons Open Data / Open Parliament licence: https://www.ourcommons.ca/en/open-data (attribute the House of Commons; terms to be confirmed by a human against that page).' },
    { name: 'Prime Minister of Canada, Cabinet page (executive office-holders)', url: 'https://www.pm.gc.ca/en/cabinet',
      licence: 'Government of Canada Terms and Conditions: https://www.canada.ca/en/transparency/terms.html (non-commercial reproduction permitted with attribution; confirm).' },
    { name: 'Open North Represent (Open North)', url: 'https://represent.opennorth.ca/',
      licence: 'Represent API terms: https://represent.opennorth.ca/api/ ; underlying data scraped from the official legislature sites. Attribute Open North and the legislatures (confirm terms).' },
    { name: 'National Assembly of Québec (assnat.qc.ca)', url: 'https://www.assnat.qc.ca/en/deputes/index.html',
      licence: 'Assemblée nationale du Québec terms of use: https://www.assnat.qc.ca/en/utilisation.html (confirm; attribute the National Assembly).' },
    { name: 'Newfoundland and Labrador House of Assembly (members-index.js)', url: 'https://www.assembly.nl.ca/js/members-index.js',
      licence: 'Public member directory of the House of Assembly; no explicit open licence found. Attribute the House of Assembly; confirm terms.' },
    { name: 'Legislative Assembly of Nunavut (assembly.nu.ca)', url: 'https://assembly.nu.ca/members/mla',
      licence: 'Public member directory of the Legislative Assembly of Nunavut; no explicit open licence found. Attribute the Assembly; confirm terms.' },
    { name: 'Legislative Assembly of New Brunswick member pages (legnb.ca), e-mail addresses only', url: 'https://www.legnb.ca/en/members/current',
      licence: 'Public member directory; no explicit open licence found. Attribute the Legislative Assembly of New Brunswick; confirm terms.' },
  ],
  notes:
    'Federal: all sitting MPs from the official ourcommons.ca roster (343 seats; vacancies are not listed). Gender is left null everywhere because the official sources do not state it. ' +
    'Executives: Prime Minister and Minister of Foreign Affairs read from pm.gc.ca/en/cabinet at build time; their contact data is the holder\'s MP contact on ourcommons.ca. ' +
    'Senators are appointed and are NOT included. ' +
    'Provincial/territorial: AB, BC, MB, NB, NS, NT, ON, PE and SK come from Open North Represent, which can lag official sites (by-elections, floor-crossings); ' +
    'BC and ON could not be cross-checked against the official sites (leg.bc.ca is JavaScript-rendered; ola.org returns HTTP 403 to automated clients), so seat counts there may be short by vacancies. ' +
    'Quebec (post 2026-10-05 election) and Newfoundland and Labrador are read directly from the official sites because Represent is stale for them. ' +
    'Nunavut is not in Represent and is read from assembly.nu.ca (consensus government: party left null; phone/email are the Legislative Office entries; address is the first constituency office). ' +
    'YUKON LEGISLATIVE ASSEMBLY IS A GAP: yukonassembly.ca blocks automated clients (Cloudflare challenge, HTTP 403) and Represent still lists the pre-2025-election roster, so no Yukon MLAs are included; Yukon residents still see federal MPs and the executives. ' +
    'Saskatchewan: Represent gives caucus labels instead of party names, so party is null there. NWT: consensus government (no parties) and the official site publishes no MLA e-mail addresses, so email is null and contactUrl points to the member page. ' +
    'Phone/postal: federal phone is the Hill Office number (else constituency) and postalAddress is the postage-free House of Commons address; provincial phone/postal prefer the constituency office. ' +
    'No e-mail address is guessed or pattern-derived; NB addresses are decoded from the published (Cloudflare-obfuscated) addresses on legnb.ca member pages.',
};

writeFileSync(OUT, JSON.stringify({ meta, regions: REGIONS, reps }, null, 2) + '\n');
console.log(`wrote ${OUT}: ${reps.length} reps`);
