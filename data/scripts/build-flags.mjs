// Builds client/public/flags/: flat SVG flags for every country and region the app offers.
//   Countries (user countries + countries of concern) and GB nations: flag-icons (MIT, 4x3).
//   US states, CA provinces, DE Länder, AU states: Wikimedia Commons, one file each. Each file's licence is
//   read from the Commons API and the build FAILS on anything that is not public domain, CC0 or CC BY(-SA),
//   so nothing with an unclear licence gets bundled. Attribution is written to client/public/flags/ATTRIBUTION.md.
// Crimea is deliberately absent (disputed territory: the UI shows a pin icon). English regions have no flag.
// Re-run after a network failure with FLAGS_RESUME=1 to keep files already downloaded (licences are still re-checked).
// Run: npm run flags:build   (needs network; output is committed so normal builds are offline)
import { readFileSync, writeFileSync, mkdirSync, copyFileSync, rmSync, existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { optimize } from 'svgo';
import { Resvg } from '@resvg/resvg-js';

const require = createRequire(import.meta.url);
const OUT = new URL('../../client/public/flags/', import.meta.url);
const FI = new URL('4x3/', new URL('./', pathToUrl(require.resolve('flag-icons/package.json'))) + 'flags/');
function pathToUrl(p) { return new URL(`file://${p}`); }
const UA = 'jw-letters-flag-build/1.0 (open-source; fetches public-domain flag SVGs)';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// Polite fetch via curl (more reliable than Node's fetch on dual-stack/proxied networks): identifies itself,
// retries with backoff, fails on HTTP errors so an error page is never mistaken for content.
async function get(url, tries = 3) {
  for (let i = 1; ; i++) {
    try {
      const body = execFileSync('curl', ['-sS', '-f', '-L', '--max-time', '30', '-A', UA, url], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
      return { text: async () => body, json: async () => JSON.parse(body) };
    } catch (e) {
      console.error(`retry ${i}/${tries}: ${url.slice(0, 110)} (${String(e.stderr ?? e.message).trim().slice(0, 60)})`);
      if (i >= tries) throw e;
      await sleep(8000 * i);
    }
  }
}

const RESUME = process.env.FLAGS_RESUME === '1';
if (!RESUME) rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
const index = { countries: [], regions: {} }; // regions[cc] = file names with extension
const BIG = 80 * 1024; // flags are drawn ~28px wide: detailed seals above this become a small PNG

// ---- countries + GB nations (flag-icons)
for (const cc of ['CA', 'US', 'GB', 'DE', 'AU', 'FR', 'ES', 'RU', 'UA', 'ER', 'SG']) {
  copyFileSync(new URL(`${cc.toLowerCase()}.svg`, FI), new URL(`${cc}.svg`, OUT));
  index.countries.push(cc);
}
mkdirSync(new URL('GB/', OUT), { recursive: true });
for (const [code, f] of Object.entries({ SCT: 'gb-sct', WLS: 'gb-wls', NIR: 'gb-nir' })) {
  copyFileSync(new URL(`${f}.svg`, FI), new URL(`GB/${code}.svg`, OUT));
  (index.regions.GB ??= []).push(`${code}.svg`);
}

// ---- regions (Commons)
const regionsOf = (cc) => JSON.parse(readFileSync(new URL(`../reps/${cc}.json`, import.meta.url), 'utf8')).regions;
const TITLE = {
  US: (r) => ({ DC: 'Flag of the District of Columbia', VI: 'Flag of the United States Virgin Islands', MP: 'Flag of the Northern Mariana Islands' }[r.code] ?? `Flag of ${r.name}`),
  CA: (r) => ({ NT: 'Flag of the Northwest Territories' }[r.code] ?? `Flag of ${r.name}`),
  DE: (r) => ({ BY: 'Flag of Bavaria (striped)' }[r.code] ?? `Flag of ${r.name}`),
  AU: (r) => ({ VIC: 'Flag of Victoria (Australia)', ACT: 'Flag of the Australian Capital Territory', NT: 'Flag of the Northern Territory' }[r.code] ?? `Flag of ${r.name}`),
};
const OK_LICENCE = /^(public domain|pd\b|cc0|cc[- ]by\b|cc[- ]by-sa\b|attribution)/i;
const strip = (s = '') => s.replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();
const BAD = /<script|<foreignObject|\son[a-z]+\s*=|href\s*=\s*["']\s*(https?:|data:text|javascript:)|<!ENTITY[^>]*\bSYSTEM\b/i;
const unsafe = (svg) => { const m = BAD.exec(svg); return m && svg.slice(Math.max(0, m.index - 60), m.index + 100).replace(/\s+/g, " "); };

// Deliberately excluded (reason shown in the build log). These get no flag in the UI.
const SKIP = { 'US/MS': 'Commons licence is "Copyrighted free use", not clearly open: left out until a PD/CC file exists' };
const jobs = Object.entries(TITLE).flatMap(([cc, title]) => regionsOf(cc).map((r) => ({ cc, code: r.code, title: `${title(r)}.svg` }))).filter((j) => !SKIP[`${j.cc}/${j.code}`]);
for (const [k, why] of Object.entries(SKIP)) console.log(`skipped ${k}: ${why}`);
const attribution = [];
const problems = [];
for (let i = 0; i < jobs.length; i += 40) {
  const batch = jobs.slice(i, i + 40);
  const q = new URLSearchParams({ action: 'query', format: 'json', redirects: '1', prop: 'imageinfo', iiprop: 'url|extmetadata|mime',
    titles: batch.map((j) => `File:${j.title}`).join('|') });
  const res = await (await get(`https://commons.wikimedia.org/w/api.php?${q}`)).json();
  const alias = Object.fromEntries([...(res.query.normalized ?? []), ...(res.query.redirects ?? [])].map((n) => [n.from, n.to]));
  const resolve = (t) => { let x = t, n = 0; while (alias[x] && n++ < 5) x = alias[x]; return x; };
  const pages = Object.values(res.query.pages);
  for (const j of batch) {
    const page = pages.find((p) => p.title === resolve(`File:${j.title}`));
    const info = page?.imageinfo?.[0];
    if (!info) { problems.push(`${j.cc}/${j.code}: not found (${j.title})`); continue; }
    const m = info.extmetadata ?? {};
    const licence = strip(m.LicenseShortName?.value);
    const pd = m.Copyrighted?.value === 'False' || /^(public domain|pd)/i.test(licence);
    if (!pd && !OK_LICENCE.test(licence)) { problems.push(`${j.cc}/${j.code}: licence "${licence}" (${info.descriptionurl})`); continue; }
    if (info.mime !== 'image/svg+xml') { problems.push(`${j.cc}/${j.code}: not SVG`); continue; }
    const file = new URL(`${j.cc}/${j.code}.svg`, OUT);
    const pngFile = new URL(`${j.cc}/${j.code}.png`, OUT);
    const have = RESUME && (existsSync(file) || existsSync(pngFile));
    if (have && existsSync(pngFile) && !existsSync(file)) { // already converted on an earlier run
      (index.regions[j.cc] ??= []).push(`${j.code}.png`);
      attribution.push({ ...j, licence, pd, artist: strip(m.Artist?.value), url: info.descriptionurl, kb: Math.round(readFileSync(pngFile).length / 1024) });
      continue;
    }
    if (!have) await sleep(2500);
    let svg;
    try { svg = have ? readFileSync(file, 'utf8') : await (await get(info.url.split('?')[0])).text(); }
    catch { problems.push(`${j.cc}/${j.code}: download failed (rate limited?), re-run with FLAGS_RESUME=1 later`); continue; }
    if (/<html/i.test(svg.slice(0, 600)) || !/<svg[\s>]/.test(svg)) { problems.push(`${j.cc}/${j.code}: response was not an SVG`); continue; }
    const bad = unsafe(svg);
    if (bad) { problems.push(`${j.cc}/${j.code}: unsafe SVG content: ${bad}`); continue; }
    mkdirSync(new URL(`${j.cc}/`, OUT), { recursive: true });
    // svgo keeps the viewBox and drops metadata/editor cruft.
    const small = optimize(svg, { multipass: true, plugins: [{ name: 'preset-default', params: { overrides: { removeViewBox: false } } }] }).data;
    svg = small.length < svg.length ? small : svg;
    let ext = 'svg', bytes = svg.length;
    if (svg.length > BIG) {
      const png = new Resvg(svg, { fitTo: { mode: 'width', value: 112 } }).render().asPng(); // 4x the displayed size
      writeFileSync(pngFile, png); rmSync(file, { force: true }); ext = 'png'; bytes = png.length;
    } else writeFileSync(file, svg);
    (index.regions[j.cc] ??= []).push(`${j.code}.${ext}`);
    attribution.push({ ...j, licence, pd, artist: strip(m.Artist?.value), url: info.descriptionurl, kb: Math.round(bytes / 1024) });
  }
}
writeFileSync(new URL('index.json', OUT), JSON.stringify(index));
writeFileSync(new URL('ATTRIBUTION.md', OUT), `# Flag attribution

Country flags and the Scottish, Welsh and Northern Irish flags: [flag-icons](https://github.com/lipis/flag-icons) (MIT).

Regional flags are from Wikimedia Commons. Each file's licence was read from Commons when this folder was generated.
Public-domain files need no attribution; the rest are credited below.

| Flag | Licence | Source |
|---|---|---|
${attribution.sort((a, b) => (a.cc + a.code).localeCompare(b.cc + b.code)).map((a) => `| ${a.cc}-${a.code} | ${a.licence}${a.pd ? '' : ` (${a.artist || 'see source'})`} | ${a.url} |`).join('\n')}
`);
const total = attribution.reduce((s, a) => s + a.kb, 0);
console.log(`regions saved: ${attribution.length}/${jobs.length}, ${total} KB; largest:`, attribution.sort((a, b) => b.kb - a.kb).slice(0, 5).map((a) => `${a.cc}-${a.code} ${a.kb}KB`).join(', '));
console.log('non-PD:', attribution.filter((a) => !a.pd).map((a) => `${a.cc}-${a.code} ${a.licence}`));
if (problems.length) { console.error('PROBLEMS:\n' + problems.join('\n')); process.exit(1); }
