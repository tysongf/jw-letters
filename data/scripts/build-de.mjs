#!/usr/bin/env node
// Builds data/reps/DE.json (Germany): Bundestag (national), 16 Landtage (regional), executives.
// Usage: node data/scripts/build-de.mjs [--refresh]   (raw downloads are cached in data/.cache/de/)
//
// Sources
//  - Bundestag Open Data MdB-Stammdaten XML (members of the 21st Wahlperiode, party, gender, Land, constituency)
//  - bundestag.de MdB index + per-member XML (official homepage URL)
//  - abgeordnetenwatch.de API v2 (CC0): current members of all 16 state parliaments, gender, party, constituency
//  - Landtag websites (official member pages): email/phone/address/website where the page publishes them
//  - bundeskanzler.de / auswaertiges-amt.de: executives
// Nothing is guessed: any value not published by a source stays null.
import { mkdirSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { inflateRawSync } from 'node:zlib';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';


const __dir = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dir, '..', '..');
const CACHE = join(ROOT, 'data', '.cache', 'de');
const OUT = join(ROOT, 'data', 'reps', 'DE.json');
const TODAY = new Date().toISOString().slice(0, 10);
const REFRESH = process.argv.includes('--refresh');
mkdirSync(CACHE, { recursive: true });

const REGIONS = [
  ['BW', 'Baden-Württemberg'], ['BY', 'Bavaria'], ['BE', 'Berlin'], ['BB', 'Brandenburg'],
  ['HB', 'Bremen'], ['HH', 'Hamburg'], ['HE', 'Hesse'], ['MV', 'Mecklenburg-Vorpommern'],
  ['NI', 'Lower Saxony'], ['NW', 'North Rhine-Westphalia'], ['RP', 'Rhineland-Palatinate'],
  ['SL', 'Saarland'], ['SN', 'Saxony'], ['ST', 'Saxony-Anhalt'], ['SH', 'Schleswig-Holstein'], ['TH', 'Thuringia'],
].map(([code, name]) => ({ code, name, kind: 'state' }));

// abgeordnetenwatch parliament id -> region, official German body name, English role
const LANDTAGE = {
  6: ['BW', 'Landtag von Baden-Württemberg', 'Member of the Landtag'],
  13: ['BY', 'Bayerischer Landtag', 'Member of the Landtag'],
  2: ['BE', 'Abgeordnetenhaus von Berlin', 'Member of the Abgeordnetenhaus'],
  16: ['BB', 'Landtag Brandenburg', 'Member of the Landtag'],
  10: ['HB', 'Bremische Bürgerschaft', 'Member of the Bürgerschaft'],
  3: ['HH', 'Hamburgische Bürgerschaft', 'Member of the Bürgerschaft'],
  11: ['HE', 'Hessischer Landtag', 'Member of the Landtag'],
  9: ['MV', 'Landtag Mecklenburg-Vorpommern', 'Member of the Landtag'],
  12: ['NI', 'Niedersächsischer Landtag', 'Member of the Landtag'],
  4: ['NW', 'Landtag Nordrhein-Westfalen', 'Member of the Landtag'],
  7: ['RP', 'Landtag Rheinland-Pfalz', 'Member of the Landtag'],
  14: ['SL', 'Landtag des Saarlandes', 'Member of the Landtag'],
  17: ['SN', 'Sächsischer Landtag', 'Member of the Landtag'],
  8: ['ST', 'Landtag von Sachsen-Anhalt', 'Member of the Landtag'],
  18: ['SH', 'Schleswig-Holsteinischer Landtag', 'Member of the Landtag'],
  15: ['TH', 'Thüringer Landtag', 'Member of the Landtag'],
};


// ---------- polite cached HTTP ----------
const UA = 'jw-letters-data-builder';
const lastHit = new Map();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function http(url, { text = false, ext = 'bin', minGap = 350, retries = 10 } = {}) {
  const key = createHash('sha1').update(url).digest('hex');
  const file = join(CACHE, `${key}.${text ? 'txt' : ext}`);
  if (!REFRESH && existsSync(file)) {
    const buf = readFileSync(file);
    return { buf, text: text ? buf.toString('utf8') : null, cached: true, url };
  }
  const host = new URL(url).host;
  for (let attempt = 0; ; attempt++) {
    const wait = (lastHit.get(host) ?? 0) + minGap - Date.now();
    if (wait > 0) await sleep(wait);
    lastHit.set(host, Date.now());
    try {
      let buf, finalUrl = url;
      try {
        const res = await fetch(url, { headers: { 'User-Agent': UA, Accept: '*/*' }, redirect: 'follow', signal: AbortSignal.timeout(15000) });
        if (!res.ok) { const e = new Error(`HTTP ${res.status} ${url}`); e.status = res.status; throw e; }
        buf = Buffer.from(await res.arrayBuffer());
        finalUrl = res.url;
      } catch (e) {
        if (e.status) throw e;
        // some CDNs hand node unreachable edge IPs (IPv6 / dead anycast); curl's connection racing copes. Same UA, same rate limit.
        const { stdout } = await promisify(execFile)('curl', ['-sSL', '--fail', '--max-time', '60', '-A', UA, url], { encoding: 'buffer', maxBuffer: 256 * 1024 * 1024 })
          .catch((ce) => { const m = /error: (\d+)/.exec(String(ce.stderr)); const er = new Error(`curl failed ${url}: ${String(ce.stderr).trim()}`); if (m) er.status = +m[1]; throw er; });
        buf = stdout;
      }
      writeFileSync(file, buf);
      return { buf, text: text ? buf.toString('utf8') : null, cached: false, url: finalUrl };
    } catch (e) {
      if (e.status === 404 || attempt >= retries) throw e;
      await sleep(500 * (attempt + 1));
    }
  }
}

const log = (...a) => console.error(...a);
const decodeEntities = (s) => s
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
  .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
  .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'");
const tag = (xml, name) => {
  const m = xml.match(new RegExp(`<${name}>([\\s\\S]*?)</${name}>`));
  return m ? decodeEntities(m[1].trim()) || null : null;
};
const blocks = (xml, name) => [...xml.matchAll(new RegExp(`<${name}>[\\s\\S]*?</${name}>`, 'g'))].map((m) => m[0]);

// ---------- minimal zip reader (single stored/deflated entries) ----------
function unzip(buf, wanted) {
  let eocd = buf.length - 22;
  while (eocd >= 0 && buf.readUInt32LE(eocd) !== 0x06054b50) eocd--;
  if (eocd < 0) throw new Error('zip: no EOCD');
  const n = buf.readUInt16LE(eocd + 10);
  let p = buf.readUInt32LE(eocd + 16);
  for (let i = 0; i < n; i++) {
    const method = buf.readUInt16LE(p + 10);
    const csize = buf.readUInt32LE(p + 20);
    const nlen = buf.readUInt16LE(p + 28), elen = buf.readUInt16LE(p + 30), clen = buf.readUInt16LE(p + 32);
    const lho = buf.readUInt32LE(p + 42);
    const name = buf.toString('utf8', p + 46, p + 46 + nlen);
    if (name === wanted) {
      const ln = buf.readUInt16LE(lho + 26), le = buf.readUInt16LE(lho + 28);
      const data = buf.subarray(lho + 30 + ln + le, lho + 30 + ln + le + csize);
      return method === 0 ? data : inflateRawSync(data);
    }
    p += 46 + nlen + elen + clen;
  }
  throw new Error(`zip: ${wanted} not found`);
}

const stripTitles = (s) => s.replace(/\b(dr|prof|h\.c|mult|dipl|ing|med|jur|rer|nat|phil|univ|mag)\b\.?/gi, ' ');
export const normName = (s) => stripTitles(s).normalize('NFD').replace(/[̀-ͯ]/g, '')
  .replace(/ß/g, 'ss').toLowerCase().replace(/[^a-z\s-]/g, ' ').replace(/-/g, ' ').replace(/\s+/g, ' ').trim();

// ---------- Bundestag ----------
async function buildBundestag() {
  const OPEN = 'https://www.bundestag.de/services/opendata';
  const page = (await http(OPEN, { text: true })).text;
  const href = page.match(/href="([^"]*MdB-Stammdaten\.zip[^"]*)"/);
  if (!href) throw new Error('Bundestag open data: Stammdaten link not found');
  const zipUrl = new URL(href[1], OPEN).href;
  const zip = (await http(zipUrl, { ext: 'zip' })).buf;
  const xml = unzip(zip, 'MDB_STAMMDATEN.XML').toString('utf8');
  const mdbs = blocks(xml, 'MDB');
  log('Stammdaten MdB records', mdbs.length, zipUrl);

  // official index (homepage URLs via per-member XML)
  const idx = (await http('https://www.bundestag.de/xml/v2/mdb/index.xml', { text: true })).text;
  const idxByKey = new Map();
  for (const m of idx.matchAll(/<mdb fraktion="[^"]*">([\s\S]*?)<\/mdb>/g)) {
    const b = m[1];
    if (!/<mdbID status="Aktiv">/.test(b)) continue;
    const id = b.match(/<mdbID[^>]*>(\d+)</)[1];
    const nm = decodeEntities(b.match(/<mdbName[^>]*>([^<]*)</)[1]); // "Abdi, Sanae"
    const [fam, giv] = nm.split(',').map((x) => x.trim());
    const land = decodeEntities(b.match(/<mdbLand>([^<]*)</)?.[1] ?? '');
    const bio = b.match(/<mdbBioURL>([^<]*)</)?.[1] ?? null;
    const key = normName(`${giv} ${fam}`) + '|' + land;
    idxByKey.set(key, { id, bio, xmlUrl: b.match(/<mdbInfoXMLURL>([^<]*)</)?.[1] });
  }
  const LANDNAME = { BW: 'Baden-Württemberg', BY: 'Bayern', BE: 'Berlin', BB: 'Brandenburg', HB: 'Bremen', HH: 'Hamburg', HE: 'Hessen',
    MV: 'Mecklenburg-Vorpommern', NI: 'Niedersachsen', NW: 'Nordrhein-Westfalen', RP: 'Rheinland-Pfalz', SL: 'Saarland', SN: 'Sachsen',
    ST: 'Sachsen-Anhalt', SH: 'Schleswig-Holstein', TH: 'Thüringen' };

  const reps = [];
  for (const m of mdbs) {
    const wp = blocks(m, 'WAHLPERIODE').find((w) => tag(w, 'WP') === '21' && !tag(w, 'MDBWP_BIS'));
    if (!wp) continue;
    const names = blocks(m, 'NAME');
    const nm = names.find((n) => !tag(n, 'HISTORIE_BIS')) ?? names.at(-1);
    const given = tag(nm, 'VORNAME');
    const family = [tag(nm, 'ADEL'), tag(nm, 'PRAEFIX'), tag(nm, 'NACHNAME')].filter(Boolean).join(' ');
    const title = tag(nm, 'AKAD_TITEL');
    const region = tag(wp, 'WKR_LAND') || tag(wp, 'LISTE');
    const g = tag(m, 'GESCHLECHT');
    const gender = g === 'weiblich' ? 'F' : g === 'männlich' ? 'M' : null;
    const wkNr = tag(wp, 'WKR_NUMMER'), wkName = tag(wp, 'WKR_NAME');
    const id = tag(m, 'ID');
    reps.push({
      id: `DE-BT-${id}`, country: 'DE', level: 'national', category: 'legislator', region, regionServed: region,
      body: 'Deutscher Bundestag', role: 'Member of the Bundestag',
      name: [title, given, family].filter(Boolean).join(' '), givenName: given, familyName: family, gender,
      party: tag(m, 'PARTEI_KURZ'), district: wkNr && wkName ? `${wkNr} - ${wkName}` : null,
      email: null, phone: null, website: null, contactUrl: null,
      postalAddress: 'Deutscher Bundestag, Platz der Republik 1, 11011 Berlin',
      source: 'https://www.bundestag.de/services/opendata', retrievedAt: TODAY,
      _key: normName(`${given} ${family}`) + '|' + LANDNAME[region],
    });
  }
  // homepage URLs
  let withHome = 0;
  for (const r of reps) {
    const hit = idxByKey.get(r._key);
    delete r._key;
    if (!hit) continue;
    r.source = hit.bio ?? r.source;
    r.website = hit.bio; // official parliament profile; replaced by the member's own homepage below if published
    try {
      const x = (await http(hit.xmlUrl, { text: true })).text;
      const home = x.match(/<mdbHomepageURL>\s*([^<\s]+)\s*</)?.[1];
      const tel = x.match(/<mdbTelefon>\s*([^<]+?)\s*</)?.[1];
      if (home) { r.website = /^https?:/i.test(home) ? home : `https://${home}`; withHome++; }
      if (tel) r.phone = decodeEntities(tel);
    } catch (e) { log('mdb xml failed', r.id, e.message); }
  }
  log('Bundestag members', reps.length, 'with own homepage', withHome);
  return reps;
}

// ---------- Landtage via abgeordnetenwatch ----------
const AW = 'https://www.abgeordnetenwatch.de/api/v2';
async function awJson(url) { return JSON.parse((await http(url, { text: true, minGap: 350 })).text); }

async function buildLandtageBase() {
  const parliaments = (await awJson(`${AW}/parliaments?pager_limit=100`)).data;
  // all politicians (sex, names, party), paged
  const pol = new Map();
  for (let page = 0; ; page++) {
    const d = await awJson(`${AW}/politicians?pager_limit=1000&page=${page}`);
    for (const p of d.data) pol.set(p.id, p);
    if ((page + 1) * 1000 >= d.meta.result.total) break;
  }
  const reps = [];
  for (const par of parliaments) {
    const cfg = LANDTAGE[par.id];
    if (!cfg) continue;
    const period = par.current_project.id;
    const [region, body, role] = cfg;
    const mandates = [];
    for (let page = 0; ; page++) {
      const d = await awJson(`${AW}/candidacies-mandates?parliament_period=${period}&type=mandate&pager_limit=500&page=${page}`);
      mandates.push(...d.data);
      if ((page + 1) * 500 >= d.meta.result.total) break;
    }
    const seen = new Set();
    for (const m of mandates) {
      if (m.end_date && m.end_date <= TODAY) continue;
      if (m.start_date && m.start_date > TODAY) continue;
      const p = pol.get(m.politician.id);
      if (!p || seen.has(p.id)) continue;
      seen.add(p.id);
      const fam = m.fraction_membership?.filter((f) => !f.valid_until)?.[0]?.label ?? null;
      const cons = m.electoral_data?.constituency?.label?.replace(/\s*\([^()]*\d{4}\s*-\s*\d{4}\)\s*$/, '') ?? null;
      reps.push({
        id: `DE-${region}-${p.id}`, country: 'DE', level: 'regional', category: 'legislator', region, regionServed: region,
        body, role,
        name: [p.field_title, p.first_name, p.last_name].filter(Boolean).join(' '),
        givenName: p.first_name || null, familyName: p.last_name || null,
        gender: p.sex === 'f' ? 'F' : p.sex === 'm' ? 'M' : null,
        party: p.party?.label ?? fam, district: cons,
        email: null, phone: null, website: null, contactUrl: null, postalAddress: null,
        source: m.politician.abgeordnetenwatch_url ?? `https://www.abgeordnetenwatch.de/profile/${p.id}`, retrievedAt: TODAY,
      });
    }
    log(region, 'members (abgeordnetenwatch)', seen.size, par.current_project.label);
  }
  return reps;
}

// ---------- executives ----------
function executives() {
  const base = { country: 'DE', level: 'national', category: 'executive', region: null, regionServed: null, retrievedAt: TODAY, district: null, email: null };
  return [
    { ...base, id: 'DE-EX-bundeskanzler', body: 'Bundeskanzleramt', role: 'Federal Chancellor (Bundeskanzler)',
      name: 'Friedrich Merz', givenName: 'Friedrich', familyName: 'Merz', gender: 'M', party: 'CDU',
      phone: null, website: 'https://www.bundeskanzler.de/bk-de', contactUrl: 'https://www.bundeskanzler.de/bk-de/service/kontakt',
      postalAddress: 'Bundeskanzleramt, Bundeskanzler Friedrich Merz, Willy-Brandt-Straße 1, 10557 Berlin',
      source: 'https://www.bundeskanzler.de/bk-de' },
    { ...base, id: 'DE-EX-aussenminister', body: 'Auswärtiges Amt', role: 'Federal Minister for Foreign Affairs (Bundesminister des Auswärtigen)',
      name: 'Johann Wadephul', givenName: 'Johann', familyName: 'Wadephul', gender: 'M', party: 'CDU',
      phone: '+49 30 5000 0', website: 'https://www.auswaertiges-amt.de/de/aamt/aussenminister-wadephul',
      contactUrl: 'https://www.auswaertiges-amt.de/de/service/buergerservice-faq-kontakt', postalAddress: null,
      source: 'https://www.auswaertiges-amt.de/de/aamt/aussenminister-wadephul' },
  ];
}

// ---------- Landtag enrichers (official member pages) ----------
const stripTags = (h) => decodeEntities(h.replace(/<(script|style)[^>]*>[\s\S]*?<\/\1>/gi, '').replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|div|li|h\d)>/gi, '\n').replace(/<[^>]+>/g, ' '))
  .replace(/[ \t ]+/g, ' ').replace(/\n\s*/g, '\n').trim();
const h1Of = (h) => { const m = h.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i); return m ? stripTags(m[1]).replace(/\s+/g, ' ') : null; };
const titleName = (h) => {
  const t = h.match(/<title>([^<]*)<\/title>/i)?.[1];
  if (!t) return null;
  return decodeEntities(t).replace(/^Abgeordnete\(r\)\s*/i, '').replace(/^Landtag Sachsen-Anhalt:\s*/i, '').replace(/\s*\(Archiv[^)]*\)/i, '').replace(/\s*[|–].*$/, '').replace(/,\s*[A-ZÄÖÜ][\w./ -]*$/, '').trim();
};
const GENERIC_MAIL = /^(info|landtag|poststelle|kontakt|fraktion|presse|buergerservice|office|post)@/i;

// TYPO3 "mailto token" obfuscation (published address, client-side decoded)
function typo3Mail(token, vector) {
  const ranges = [[0x2b, 0x3a], [0x40, 0x5a], [0x61, 0x7a]];
  const off = -Number(vector);
  let out = '';
  for (const ch of token) {
    const c = ch.charCodeAt(0);
    const r = ranges.find(([a, b]) => c >= a && c <= b);
    if (!r) { out += ch; continue; }
    let n = c + off;
    if (off > 0 && n > r[1]) n = r[0] + (n - r[1] - 1);
    else if (off < 0 && n < r[0]) n = r[1] - (r[0] - n - 1);
    out += String.fromCharCode(n);
  }
  return out.replace(/^mailto:/, '');
}
const validEmail = (e) => (e && /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(e) ? e : null);
const mailtos = (h) => [...new Set([...h.matchAll(/href="mailto:([^"?]+)/gi)].map((m) => decodeEntities(m[1]).trim()))].filter(validEmail);

function matchMember(members, pageName) {
  if (!pageName) return null;
  const n = normName(pageName);
  let hit = members.filter((m) => normName(m.name) === n);
  if (hit.length === 1) return hit[0];
  if (hit.length > 1) return null;
  const ns = new Set(n.split(' '));
  hit = members.filter((m) => {
    const fam = normName(m.familyName ?? '').split(' ').filter(Boolean);
    const giv = normName(m.givenName ?? '').split(' ')[0];
    return fam.length && fam.every((t) => ns.has(t)) && giv && ns.has(giv);
  });
  return hit.length === 1 ? hit[0] : null;
}
function applyContact(rep, c, source) {
  let any = false;
  for (const k of ['email', 'phone', 'website', 'contactUrl', 'postalAddress']) {
    if (c[k] && !rep[k]) { rep[k] = c[k]; any = true; }
  }
  if (any) rep.source = source;
  return any;
}
const absUrl = (href, base) => new URL(decodeEntities(href), base).href;
const cleanPhone = (s) => (s ? s.replace(/[^\d+()\/\s.-]/g, '').replace(/\s+/g, ' ').trim() || null : null);

// generic: collect detail links from list page(s), fetch each, parse
async function crawl(members, { listUrls, linkRe, pageRe, parse, ctx }) {
  const links = new Set();
  const queue = [...listUrls];
  const seenList = new Set();
  while (queue.length) {
    const u = queue.shift();
    if (seenList.has(u)) continue;
    seenList.add(u);
    let h;
    try { h = (await ctx.http(u, { text: true })).text; } catch (e) { ctx.log('list failed', u, e.message); continue; }
    for (const m of h.matchAll(linkRe)) links.add(absUrl(m[1], u));
    if (pageRe) for (const m of h.matchAll(pageRe)) queue.push(absUrl(m[1], u));
  }
  let matched = 0, withEmail = 0, unmatched = [];
  for (const url of links) {
    let h;
    try { h = (await ctx.http(url, { text: true })).text; } catch (e) { ctx.log('detail failed', url, e.message); continue; }
    const c = parse(h, url);
    const rep = c && matchMember(members, c.name);
    if (!rep) { unmatched.push(c?.name ?? url); continue; }
    matched++;
    if (applyContact(rep, c, url) && c.email) withEmail++;
  }
  return { listed: links.size, matched, withEmail, unmatched: unmatched.slice(0, 8), members: members.length };
}

const ENRICHERS = {
  TH: (members, ctx) => crawl(members, {
    ctx,
    listUrls: ['https://www.thueringer-landtag.de/abgeordnete/abgeordnete-fraktionen-sitzordnung/'],
    linkRe: /href="(\/abgeordnete\/abgeordnete-fraktionen-sitzordnung\/abgeordnetendetails\/abgeordneter\/[a-z0-9-]+\/)(?:#[^"]*)?"/g,
    parse: (h) => {
      const box = h.match(/<h3>\s*Wahlkreisbüro\s*<\/h3>([\s\S]*?)<\/div>/i)?.[1] ?? '';
      const lines = stripTags(box).split('\n').map((x) => x.trim()).filter(Boolean);
      const tel = lines.find((l) => /^Tel/i.test(l) && !/^Tel\.?:?\s*01[567]/.test(l)) ?? lines.find((l) => /^Tel/i.test(l));
      const addr = lines.filter((l) => !/^(Tel|Fax|E-?Mail|Mobil)/i.test(l) && !l.includes('@'));
      const web = h.match(/href="(https?:\/\/[^"]+)"[^>]*>\s*(?:Homepage|Internet|Website)/i)?.[1] ?? null;
      return { name: titleName(h), email: mailtos(box).find((e) => !GENERIC_MAIL.test(e)) ?? null,
        phone: cleanPhone(tel?.replace(/^Tel\.?:?\s*/i, '')), postalAddress: addr.length ? addr.join(', ') : null, website: web };
    },
  }),
  HE: (members, ctx) => crawl(members, {
    ctx,
    listUrls: ['https://hessischer-landtag.de/abgeordnete'],
    linkRe: /href="(\/abgeordnete\/[a-z0-9-]+)"/g,
    parse: (h) => {
      const name = titleName(h);
      const sp = h.match(/<span class="spamspan"><span class="u">([^<]+)<\/span>\s*\[at\]\s*<span class="d">([^<]+)<\/span>/);
      const email = sp ? validEmail(`${decodeEntities(sp[1]).replace(/\s/g, '')}@${decodeEntities(sp[2]).replace(/\s/g, '')}`) : null;
      const tel = h.match(/href="tel:[^"]*">([^<]+)</)?.[1] ?? null;
      const l1 = h.match(/class="address-line1">([^<]+)</)?.[1], pc = h.match(/class="postal-code">([^<]+)</)?.[1], loc = h.match(/class="locality">([^<]+)</)?.[1];
      const web = h.match(/field--name-field-webseite[\s\S]*?href="(https?:\/\/[^"]+)"/)?.[1] ?? null;
      return { name, email, phone: cleanPhone(tel), website: web,
        postalAddress: l1 && pc && loc ? `Hessischer Landtag, ${decodeEntities(l1)}, ${pc} ${decodeEntities(loc)}` : null };
    },
  }),
  BY: async (members, ctx) => {
    const base = 'https://www.bayern.landtag.de/abgeordnete/abgeordnete-von-a-z/';
    const first = (await ctx.http(base, { text: true })).text;
    const letters = [...first.matchAll(/href="(\/abgeordnete\/abgeordnete-von-a-z\/\?tx_stbltabgeordnete_filter[^"]*letter%5D=[A-Z][^"]*)"/g)].map((m) => absUrl(m[1], base));
    return crawl(members, {
      ctx, listUrls: [base, ...letters],
      linkRe: /href="(\/abgeordnete\/abgeordnete-von-a-z\/profil\/[a-z0-9-]+\/)"/g,
      pageRe: /href="(\/abgeordnete\/abgeordnete-von-a-z\/\?[^"]*filter%5Bpage%5D=\d+[^"]*)"/g,
      parse: (h) => {
        const box = h.match(/<h3>\s*Kontakt\s*<\/h3>([\s\S]*?)<div class="link-row">/i)?.[1] ?? h.match(/<h3>\s*Kontakt\s*<\/h3>([\s\S]*?)<\/div>/i)?.[1] ?? '';
        const tok = box.match(/data-mailto-token="([^"]+)"\s+data-mailto-vector="(-?\d+)"/);
        const email = tok ? validEmail(typo3Mail(decodeEntities(tok[1]), tok[2])) : mailtos(box)[0] ?? null;
        const lines = stripTags(box.replace(/<a [^>]*data-mailto[^>]*>[\s\S]*?<\/a>/, '')).split('\n').map((x) => x.trim()).filter(Boolean);
        const tel = lines.find((l) => /^Telefon/i.test(l));
        const addr = lines.filter((l) => !/^(Telefon|Fax|Mobil|E-?Mail)/i.test(l));
        const web = h.match(/href="(https?:\/\/[^"]+)"[^>]*class="icon-Icon_Arrow-right"[^>]*>\s*Homepage/i)?.[1]
          ?? h.match(/<a href="(https?:\/\/[^"]+)"[^>]*>\s*Homepage\s*<\/a>/i)?.[1] ?? null;
        return { name: titleName(h), email: email && !GENERIC_MAIL.test(email) ? email : null,
          phone: cleanPhone(tel?.replace(/^Telefon:?\s*/i, '')), postalAddress: addr.length ? addr.join(', ') : null, website: web };
      },
    });
  },
  SN: (members, ctx) => crawl(members, {
    ctx,
    listUrls: ['https://www.landtag.sachsen.de/de/abgeordnete/abgeordnetensuche/suche-nach-alphabet.cshtml'],
    linkRe: /href="(\/de\/abgeordnete\/abgeordnetensuche\/abgeordneter\/\d+)"/g,
    parse: (h) => {
      const t = stripTags(h.match(/<h2[^>]*>\s*Kontakt\s*<\/h2>[\s\S]*?(?=zurück zum Seitenanfang|<footer)/i)?.[0] ?? '');
      const name = t.match(/Mitglied des Sächsischen Landtags\s+([^\n]+)/)?.[1] ?? h1Of(h);
      const tel = t.match(/Telefonnummer\s+([\d ()+-]+)/)?.[1];
      const form = h.match(/href="(\/de\/kontakt-de\/formular-de\?t=[^"]+)"/)?.[1];
      return { name: name?.trim(), phone: cleanPhone(tel), contactUrl: form ? absUrl(form, 'https://www.landtag.sachsen.de') : null,
        postalAddress: /Bernhard-von-Lindenau-Platz 1/.test(t) ? 'Sächsischer Landtag, Bernhard-von-Lindenau-Platz 1, 01067 Dresden' : null };
    },
  }),
  BE: (members, ctx) => crawl(members, {
    ctx,
    listUrls: ['https://www.parlament-berlin.de/das-parlament/abgeordnete/alphabetische-suche'],
    linkRe: /href="(\/Abgeordnete\/[a-z0-9-]+)(?:\?[^"]*)?"/g,
    parse: (h) => {
      const box = h.match(/<h2 class="content-box-title">\s*Kontakt\s*<\/h2>\s*<div class="content-box-content[^"]*">([\s\S]*?)<\/div>/)?.[1] ?? '';
      const web = box.match(/href="(https?:\/\/[^"]+)"/)?.[1] ?? null;
      const lines = stripTags(box).split('\n').map((x) => x.trim()).filter(Boolean).filter((l) => l !== 'Website' && l !== 'E-Mail');
      const idx = lines.findIndex((l) => /^Abgeordnetenhaus von Berlin/.test(l));
      const addr = idx >= 0 ? lines.slice(idx) : [];
      return { name: titleName(h), website: web, email: mailtos(box)[0] ?? null,
        postalAddress: addr.length ? addr.join(', ') : null };
    },
  }),
  NW: (members, ctx) => crawl(members, {
    ctx,
    listUrls: ['https://www.landtag.nrw.de/home/der-landtag/abgeordnete-und--fraktionen/die-abgeordneten/abgeordnetensuche/liste-aller-abgeordneten.html'],
    linkRe: /href="([^"]*abgeordnetendetail\.html\?k=\d+)"/g,
    parse: (h) => {
      const name = stripTags(h.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i)?.[1] ?? '').replace(/^Detailansicht des Abgeordneten\s*/i, '').trim();
      const dd = (key) => h.match(new RegExp(`<dt class="e-abgeordneter__meta-key">\\s*${key}[^<]*</dt>\\s*<dd[^>]*>([\\s\\S]*?)</dd>`))?.[1] ?? '';
      const tel = stripTags(dd('Telefon \\(dienstlich\\)')).split('\n')[0];
      const social = /(tiktok|facebook|instagram|twitter|x\.com|youtube|linkedin|mastodon|bsky|threads|xing)/i;
      const web = [...dd('Internet').matchAll(/href="(https?:\/\/[^"]+)"/g)].map((m) => decodeEntities(m[1])).find((u) => !social.test(u)) ?? null;
      const foot = h.match(/Der Pr&auml;sident des Landtags<br>Nordrhein-Westfalen<br>(Postfach[^<]*)<br>([^<]*)</);
      return { name, email: mailtos(dd('E-Mail \\(dienstlich\\)'))[0] ?? null, phone: cleanPhone(tel), website: web,
        postalAddress: foot ? `Landtag Nordrhein-Westfalen, ${decodeEntities(foot[1])}, ${decodeEntities(foot[2])}` : null };
    },
  }),
  ST: (members, ctx) => crawl(members, {
    ctx,
    listUrls: ['https://www.landtag.sachsen-anhalt.de/landtag/abgeordnete/abgeordnetensuche'],
    linkRe: /href="(\/landtag\/abgeordnete\/abgeordnetensuche\/biografien\/abgeordneter\/[a-z0-9-]+\/9-wahlperiode)"/g,
    parse: (h) => {
      const kontakt = h.match(/<h3 class="as-h2">Kontakt<\/h3>([\s\S]*?)<\/ul>/)?.[1] ?? '';
      const web = h.match(/href="(https?:\/\/[^"]+)"[^>]*class="[^"]*(?:web|homepage|www)[^"]*"/i)?.[1] ?? null;
      const name = titleName(h);
      return { name, email: mailtos(kontakt).find((e) => !GENERIC_MAIL.test(e)) ?? null, website: web };
    },
  }),
};

// ---------- main ----------
const bundestag = await buildBundestag();
const landtage = await buildLandtageBase();

const enrichStats = {};
for (const [region, enrich] of Object.entries(ENRICHERS)) {
  const members = landtage.filter((r) => r.region === region);
  try {
    enrichStats[region] = await enrich(members, { http, normName, decodeEntities, log, today: TODAY });
  } catch (e) { log(`enricher ${region} failed:`, e.stack || e.message); enrichStats[region] = { error: e.message }; }
}
log('enrichment', JSON.stringify(enrichStats));

const all = [...bundestag, ...landtage, ...executives()];
const byId = new Map();
for (const r of all) byId.set(r.id, r);
const reps = [...byId.values()];
const order = (r) => (r.category === 'executive' ? 0 : r.level === 'national' ? 1 : 2);
reps.sort((a, b) => order(a) - order(b) || (a.region ?? '').localeCompare(b.region ?? '') ||
  (a.familyName ?? a.name).localeCompare(b.familyName ?? b.name, 'de') || a.id.localeCompare(b.id));

const covered = Object.entries(enrichStats).filter(([, v]) => v && !v.error && v.matched > 0).map(([k]) => k);
const clean = (v) => (typeof v === 'string' ? v.replace(/[\u00ad\u200b]/g, '').replace(/\s+/g, ' ').trim() : v);
for (const r of reps) for (const k of Object.keys(r)) r[k] = clean(r[k]);
const out = {
  meta: {
    country: 'DE', generatedAt: new Date().toISOString().replace(/\.\d+Z$/, 'Z'),
    sources: [
      { name: 'Deutscher Bundestag Open Data: MdB-Stammdaten (21st Wahlperiode)', url: 'https://www.bundestag.de/services/opendata',
        licence: 'Bundestag open data terms (free reuse; source attribution "Deutscher Bundestag"); see page above' },
      { name: 'Deutscher Bundestag: member index and per-member XML (homepage URLs)', url: 'https://www.bundestag.de/xml/v2/mdb/index.xml',
        licence: 'Public official parliament data; no explicit licence stated, attribution to Deutscher Bundestag' },
      { name: 'abgeordnetenwatch.de API v2 (Landtag members, gender, party, constituency)', url: 'https://www.abgeordnetenwatch.de/api',
        licence: 'CC0 1.0 (stated in API response meta, https://creativecommons.org/publicdomain/zero/1.0/deed.de)' },
      { name: 'Landtag member pages (contact details where published)', url: 'https://www.bundesrat.de/DE/bundesrat/laender/laender-node.html',
        licence: 'Public official web pages of each Landtag; facts extracted, no explicit open licence; per-record source URL given' },
      { name: 'Bundeskanzler.de / Auswärtiges Amt (executives)', url: 'https://www.bundeskanzler.de/bk-de',
        licence: 'Public government web pages; facts only' },
    ],
    notes: 'Bundestag: 21st Wahlperiode members with no end date in Stammdaten; region = Land of constituency or Landesliste. ' +
      'Bundestag email/phone: not published in open data or on member pages (contact is via bundestag.de), so null; postalAddress is the Bundestag\'s official address (bundestag.de/services/kontakt). ' +
      'Bundestag website = member\'s own homepage if listed, else the official bundestag.de profile page. ' +
      'Landtage: current members per abgeordnetenwatch (mandates without end date); contact details enriched from official Landtag pages for: ' + (covered.join(', ') || 'none') +
      '. Other Landtage have null email/phone/postal (website/contact not available from sources used); abgeordnetenwatch profile is the record source. ' +
      'Bremen: Bremische Bürgerschaft (Landtag) only, not the Stadtbürgerschaft. No contact data was inferred from naming conventions.',
  },
  regions: REGIONS,
  reps,
};
mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, JSON.stringify(out, null, 1) + '\n');
log('wrote', OUT, reps.length, 'reps');
