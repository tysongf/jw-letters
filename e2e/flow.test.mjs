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

const nextBtn = (page) => page.locator('.wizard-nav button').last();

async function toStep5(page, { region, concern, repIndex = 0, name = 'Test Person', email = '', phone = '' }) {
  await page.selectOption('#region', region);
  await nextBtn(page).click();
  await page.waitForSelector('#concern');
  if (concern) await page.selectOption('#concern', concern);
  await nextBtn(page).click();
  await page.waitForSelector('.rep');
  await page.locator('.rep').nth(repIndex).click();
  await nextBtn(page).click();
  await page.waitForSelector('#name');
  await page.fill('#name', name);
  if (email) await page.fill('#email', email);
  if (phone) await page.fill('#phone', phone);
  await nextBtn(page).click();
  await page.waitForSelector('.preview');
}

for (const c of CASES) {
  test(`full flow: ${c.locale} -> ${c.country}/${c.region}/${c.concern}`, async () => {
    const { ctx, page, errors } = await open(c.locale);
    assert.equal(await page.inputValue('#country'), c.country, 'country autodetected from browser locale');
    assert.equal(await page.inputValue('#lang'), c.locale.split('-')[0]);
    assert.equal(await page.evaluate(() => document.documentElement.lang), c.locale.split('-')[0]);
    await toStep5(page, { region: c.region, concern: c.concern });
    assert.match((await page.textContent('.preview')).trim(), c.greeting);
    assert.doesNotMatch(await page.textContent('.preview'), /\{\w+\}|undefined/);
    const [dl] = await Promise.all([page.waitForEvent('download'), page.locator('button', { hasText: /PDF/ }).first().click()]);
    assert.equal(dl.suggestedFilename(), 'letter.pdf');
    assert.equal(await page.locator('.send li').count(), 1);
    assert.deepEqual(errors, []);
    await ctx.close();
  });
}

test('wizard loop & local persistence: save multiple letters, reload, export all PDF, delete, clear', async () => {
  const { ctx, page, errors } = await open('en-US');
  await toStep5(page, { region: 'WA', concern: 'RU', repIndex: 0, name: 'Loop Writer' });

  await page.locator('button', { hasText: 'Save and write another' }).click();
  await page.waitForSelector('.rep');
  assert.equal(await page.locator('.saved-list > li').count(), 1);
  assert.equal(await page.locator('.rep .badge').count(), 1);

  await page.locator('.rep').nth(3).click();
  await nextBtn(page).click();
  await page.waitForSelector('#name');
  assert.equal(await page.inputValue('#name'), 'Loop Writer');
  await nextBtn(page).click();
  await page.waitForSelector('.preview');
  await page.locator('button', { hasText: 'Save letter locally' }).click();
  assert.equal(await page.locator('.saved-list > li').count(), 2);

  await page.reload();
  await page.waitForSelector('#country');
  assert.equal(await page.locator('.saved-list > li').count(), 2);

  const [dl] = await Promise.all([page.waitForEvent('download'), page.locator('button', { hasText: 'Download all as PDF' }).click()]);
  assert.equal(dl.suggestedFilename(), 'letters.pdf');

  await page.locator('.saved-list > li').first().locator('button', { hasText: 'Delete' }).click();
  assert.equal(await page.locator('.saved-list > li').count(), 1);

  await page.locator('button', { hasText: 'Clear all' }).click();
  assert.equal(await page.locator('.saved-card').count(), 0);
  const stored = await page.evaluate(() => localStorage.getItem('jw-letters:saved:v1'));
  assert.equal(stored, null);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('privacy: nothing typed ever leaves the browser, and only same-origin GETs happen', async () => {
  const { ctx, page, requests } = await open('en-CA');
  await toStep5(page, { region: 'ON', repIndex: 0, name: NAME, email: EMAIL, phone: '+1 555 0142' });
  await Promise.all([page.waitForEvent('download'), page.locator('button', { hasText: /PDF/ }).first().click()]);
  await page.locator('button', { hasText: /Copy letter text/ }).click();
  const all = JSON.stringify(requests);
  assert.ok(requests.every((r) => r.method === 'GET'), 'only GET requests');
  assert.ok(requests.every((r) => r.url.startsWith(URL_)), 'only same-origin requests');
  for (const secret of [NAME, encodeURIComponent(NAME), EMAIL, encodeURIComponent(EMAIL), '555 0142']) assert.ok(!all.includes(secret), `leaked ${secret}`);
  assert.ok(requests.every((r) => !r.body), 'no request bodies');
  const stored = await page.evaluate(() => JSON.stringify([localStorage, sessionStorage, document.cookie]));
  assert.ok(!stored.includes('Zephyrine'), 'nothing written to storage or cookies without saving');
  await ctx.close();
});

test('accessibility (axe, WCAG 2.1 AA): every wizard step, saved letters, and each language', async () => {
  const { ctx, page } = await open('en-US');
  await axe(page, 'step 1');
  await page.selectOption('#region', 'WA');
  await nextBtn(page).click();
  await page.waitForSelector('#concern');
  await axe(page, 'step 2');
  await nextBtn(page).click();
  await page.waitForSelector('.rep');
  await axe(page, 'step 3 (rep radio list)');
  await page.locator('.rep').first().click();
  await nextBtn(page).click();
  await page.waitForSelector('#name');
  await axe(page, 'step 4 (sender)');
  await page.fill('#name', 'Test Person');
  await nextBtn(page).click();
  await page.waitForSelector('.preview');
  await page.locator('button', { hasText: 'Save letter locally' }).click();
  await page.waitForSelector('.saved-card');
  await axe(page, 'step 5 and saved letters');
  for (const l of ['fr', 'de', 'es']) { await page.selectOption('#lang', l); await axe(page, `language ${l}`); }
  await ctx.close();
});

test('keyboard: the whole flow works without a mouse', async () => {
  const { ctx, page } = await open('en-US');
  await page.selectOption('#region', 'WA');
  await nextBtn(page).focus();
  await page.keyboard.press('Enter');
  await page.waitForSelector('#concern');
  await nextBtn(page).focus();
  await page.keyboard.press('Enter');
  await page.waitForSelector('.rep');
  await page.focus('.rep input');
  await page.keyboard.press('Space');
  await nextBtn(page).focus();
  await page.keyboard.press('Enter');
  await page.waitForSelector('#name');
  await page.focus('#name'); await page.keyboard.type('Key Board');
  await nextBtn(page).focus();
  await page.keyboard.press('Enter');
  await page.waitForSelector('.preview');
  await page.focus('button:has-text("Download printable PDF")');
  const [dl] = await Promise.all([page.waitForEvent('download'), page.keyboard.press('Enter')]);
  assert.equal(dl.suggestedFilename(), 'letter.pdf');
  await ctx.close();
});

test('print stylesheet shows only the letter', async () => {
  const { ctx, page } = await open('en-US');
  await toStep5(page, { region: 'WA' });
  await page.locator('button', { hasText: 'Save letter locally' }).click();
  await page.waitForSelector('.saved-card');
  await page.emulateMedia({ media: 'print' });
  assert.ok(await page.locator('.preview').isVisible());
  for (const sel of ['header', 'footer', '.actions', '.send', '.stepper', '.wizard-nav', '.saved-card']) {
    assert.ok(!(await page.locator(sel).first().isVisible()), `${sel} hidden in print`);
  }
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
  await page.selectOption('#region', 'WA');
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'step 1 fits viewport width');
  await nextBtn(page).click();
  await nextBtn(page).click();
  await page.waitForSelector('.rep');
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'step 3 fits viewport width');
  await page.locator('.rep').first().click();
  await nextBtn(page).click();
  await page.fill('#name', 'Test Person');
  await nextBtn(page).click();
  await page.waitForSelector('.preview');
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'step 5 fits viewport width');
  await ctx.close();
});

test('info pages: accessibility, CSP, privacy, and language switching', async () => {
  const { ctx, page, errors, requests } = await open('en-US');
  for (const file of ['privacy.html', 'terms.html', 'support.html', 'sources.html']) {
    const raw = await page.evaluate(async (f) => (await fetch(`/${f}`)).text(), file);
    assert.match(raw, /<h1[^>]*>[^<]+<\/h1>/, `${file} contains static HTML heading for crawlers`);

    await page.locator(`footer a[href^="/${file}"]`).click();
    await page.waitForSelector('#page-title');
    await axe(page, file);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), `${file} fits viewport`);

    for (const l of ['fr', 'de', 'es', 'en']) {
      await page.selectOption('#lang', l);
      assert.equal(await page.evaluate(() => document.documentElement.lang), l);
    }
    if (file === 'sources.html') {
      assert.match(await page.textContent('#country-sources'), /retrieved \d{4}-\d{2}-\d{2}/);
    }
    await page.locator('.backlink').click();
    await page.waitForSelector('#country');
  }
  await page.selectOption('#lang', 'fr');
  await page.locator('footer a[href="/privacy.html?lang=fr"]').click();
  await page.waitForSelector('#page-title');
  assert.equal(await page.evaluate(() => document.documentElement.lang), 'fr');
  await page.locator('.backlink').click();
  await page.waitForSelector('#country');
  assert.equal(await page.inputValue('#lang'), 'fr');

  assert.ok(requests.every((r) => r.method === 'GET'), 'only GET requests on info pages');
  assert.ok(requests.every((r) => r.url.startsWith(URL_)), 'only same-origin requests on info pages');
  const stored = await page.evaluate(() => JSON.stringify([localStorage, sessionStorage, document.cookie]));
  assert.equal(stored, '[{},{},""]', 'nothing written to storage or cookies');
  assert.deepEqual(errors, []);
  await ctx.close();
});
