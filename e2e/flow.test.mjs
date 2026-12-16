// End-to-end: runs the built app in a real browser. `npm run test:e2e` (builds first).
// Browser: set CHROME_PATH, or run `npx playwright-core install chromium` and it is found automatically.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startStaticServer } from './static-server.mjs';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { chromium } from 'playwright-core';

const require = createRequire(import.meta.url);
const AXE = readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const URL_ = 'http://127.0.0.1:4173/';
const NAME = 'Zephyrine Quillfeather';        // unusual on purpose: we search all traffic for it
const EMAIL = 'zq-privacy-test@example.org';

let server, browser;
const executablePath = process.env.CHROME_PATH || (existsSync('/usr/bin/google-chrome') ? '/usr/bin/google-chrome' : undefined);

before(async () => {
  server = await startStaticServer(new URL('../client/dist', import.meta.url).pathname, 4173);
  browser = await chromium.launch({ executablePath, args: ['--no-sandbox'] });
});
after(async () => { await browser?.close(); server?.close(); });

async function open(locale, opts = {}) {
  const ctx = await browser.newContext({ locale, acceptDownloads: true, ...opts });
  const page = await ctx.newPage();
  const errors = []; const requests = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('request', (r) => requests.push({ method: r.method(), url: r.url(), body: r.postData() }));
  await page.goto(URL_);
  await page.waitForSelector('#country');
  return { ctx, page, errors, requests };
}
const axe = async (page, label) => {
  await page.evaluate(AXE);
  const res = await page.evaluate(() => window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'best-practice'] }));
  assert.ok(res.passes.length > 20, `axe did not run properly (${res.passes.length} passes)`);
  const bad = res.violations.map((v) => `${v.id} (${v.impact}): ${v.nodes.length} node(s), e.g. ${v.nodes[0].html.slice(0, 120)}`);
  assert.deepEqual(bad, [], `axe violations on ${label}`);
};

const CASES = [
  { locale: 'de-DE', country: 'DE', region: 'BY', concern: 'ER', greeting: /^Sehr geehrte/ },
  { locale: 'en-AU', country: 'AU', region: 'VIC', concern: 'RU', greeting: /^Dear / },
  { locale: 'en-GB', country: 'GB', region: 'SCT', concern: 'UA', greeting: /^Dear / },
  { locale: 'fr-CA', country: 'CA', region: 'ON', concern: 'CRIMEA', greeting: /^(Madame|Monsieur)/ },
  { locale: 'es-US', country: 'US', region: 'WA', concern: 'SG', greeting: /^Estimad/ },
];

for (const c of CASES) {
  test(`full flow: ${c.locale} -> ${c.country}/${c.region}/${c.concern}`, async () => {
    const { ctx, page, errors } = await open(c.locale);
    assert.equal(await page.inputValue('#country'), c.country, 'country autodetected from browser locale');
    assert.equal(await page.inputValue('#lang'), c.locale.split('-')[0]);
    assert.equal(await page.evaluate(() => document.documentElement.lang), c.locale.split('-')[0]);
    await page.selectOption('#region', c.region);
    await page.waitForSelector('.rep');
    await page.selectOption('#concern', c.concern);
    await page.fill('#name', 'Test Person');
    await page.locator('.rep').nth(0).click();
    await page.locator('.rep').nth(3).click();
    await page.waitForSelector('.preview');
    assert.match((await page.textContent('.preview')).trim(), c.greeting);
    assert.doesNotMatch(await page.textContent('.preview'), /\{\w+\}|undefined/);
    const [dl] = await Promise.all([page.waitForEvent('download'), page.locator('button', { hasText: /PDF/ }).first().click()]);
    assert.equal(dl.suggestedFilename(), 'letter.pdf');
    assert.equal(await page.locator('.send li').count(), 2);
    assert.deepEqual(errors, []);
    await ctx.close();
  });
}

test('privacy: nothing typed ever leaves the browser, and only same-origin GETs happen', async () => {
  const { ctx, page, requests } = await open('en-CA');
  await page.selectOption('#region', 'ON');
  await page.waitForSelector('.rep');
  await page.fill('#name', NAME); await page.fill('#email', EMAIL); await page.fill('#phone', '+1 555 0142');
  await page.locator('.rep').first().click();
  await page.waitForSelector('.preview');
  await Promise.all([page.waitForEvent('download'), page.locator('button', { hasText: /PDF/ }).first().click()]);
  await page.locator('button', { hasText: /Copy letter text/ }).click();
  const all = JSON.stringify(requests);
  assert.ok(requests.every((r) => r.method === 'GET'), 'only GET requests');
  assert.ok(requests.every((r) => r.url.startsWith(URL_)), 'only same-origin requests');
  for (const secret of [NAME, encodeURIComponent(NAME), EMAIL, encodeURIComponent(EMAIL), '555 0142']) assert.ok(!all.includes(secret), `leaked ${secret}`);
  assert.ok(requests.every((r) => !r.body), 'no request bodies');
  const stored = await page.evaluate(() => JSON.stringify([localStorage, sessionStorage, document.cookie]));
  assert.ok(!stored.includes('Zephyrine'), 'nothing written to storage or cookies');
  await ctx.close();
});

test('accessibility (axe, WCAG 2.1 AA): initial, with reps, with letter, in each language', async () => {
  const { ctx, page } = await open('en-US');
  await axe(page, 'initial page');
  await page.selectOption('#region', 'WA'); await page.waitForSelector('.rep');
  await axe(page, 'rep list');
  await page.fill('#name', 'Test Person'); await page.locator('.rep').first().click(); await page.waitForSelector('.preview');
  await axe(page, 'letter preview and actions');
  for (const l of ['fr', 'de', 'es']) { await page.selectOption('#lang', l); await axe(page, `language ${l}`); }
  await ctx.close();
});

test('keyboard: the whole flow works without a mouse', async () => {
  const { ctx, page } = await open('en-US');
  await page.selectOption('#region', 'WA'); await page.waitForSelector('.rep');
  await page.focus('.rep input');
  await page.keyboard.press('Space');
  assert.match(await page.textContent('[role=status]'), /1 selected/);
  await page.focus('#name'); await page.keyboard.type('Key Board');
  await page.waitForSelector('.preview');
  await page.focus('button:has-text("Download printable PDF")');
  const [dl] = await Promise.all([page.waitForEvent('download'), page.keyboard.press('Enter')]);
  assert.equal(dl.suggestedFilename(), 'letter.pdf');
  await ctx.close();
});

test('print stylesheet shows only the letter', async () => {
  const { ctx, page } = await open('en-US');
  await page.selectOption('#region', 'WA'); await page.waitForSelector('.rep');
  await page.fill('#name', 'Test Person'); await page.locator('.rep').first().click(); await page.waitForSelector('.preview');
  await page.emulateMedia({ media: 'print' });
  assert.ok(await page.locator('.preview').isVisible());
  for (const sel of ['header', 'footer', '.actions', '.send']) assert.ok(!(await page.locator(sel).first().isVisible()), `${sel} hidden in print`);
  await ctx.close();
});

test('the strict CSP is really in force', async () => {
  const { ctx, page } = await open('en-US');
  const csp = await page.evaluate(async () => (await fetch('/')).headers.get('content-security-policy'));
  assert.match(csp, /script-src 'self'/);
  assert.doesNotMatch(csp, /unsafe-inline|unsafe-eval/);
  await ctx.close();
});

test('mobile viewport: no horizontal scroll', async () => {
  const { ctx, page } = await open('en-US', { viewport: { width: 360, height: 740 }, isMobile: true });
  await page.selectOption('#region', 'WA'); await page.waitForSelector('.rep');
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'page fits viewport width');
  await ctx.close();
});
