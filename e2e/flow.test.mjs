// End-to-end browser test suite: runs the built app under the real CSP headers.
// Run with: `npm run test:e2e` (builds data and `client/dist` first).
// Uses `CHROME_PATH`, system `/usr/bin/google-chrome`, or Playwright's installed Chromium.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { after, before, test } from 'node:test';
import { chromium } from 'playwright-core';
import { startStaticServer } from './static-server.mjs';

const require = createRequire(import.meta.url);
const axeScriptSource = readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');

const SERVER_PORT = 4173;
const APP_URL = `http://127.0.0.1:${SERVER_PORT}/`;
// Unusual sentinel values make it easy to detect any accidental leakage in network requests or storage.
const SENTINEL_NAME = 'Zephyrine Quillfeather';
const SENTINEL_EMAIL = 'zq-privacy-test@example.org';
const SENTINEL_PHONE = '+1 555 0142';

const browserExecutablePath =
  process.env.CHROME_PATH || (existsSync('/usr/bin/google-chrome') ? '/usr/bin/google-chrome' : undefined);

let staticServer;
let browser;

before(async () => {
  const distDirectory = new URL('../client/dist', import.meta.url).pathname;
  staticServer = await startStaticServer(distDirectory, SERVER_PORT);
  browser = await chromium.launch({ executablePath: browserExecutablePath, args: ['--no-sandbox'] });
});

after(async () => {
  await browser?.close();
  staticServer?.close();
});

async function openApp(locale, contextOptions = {}) {
  const context = await browser.newContext({ locale, acceptDownloads: true, ...contextOptions });
  const page = await context.newPage();
  const consoleAndPageErrors = [];
  const networkRequests = [];

  page.on('pageerror', (error) => consoleAndPageErrors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') consoleAndPageErrors.push(message.text());
  });
  page.on('request', (request) => {
    networkRequests.push({ method: request.method(), url: request.url(), body: request.postData() });
  });

  await page.goto(APP_URL);
  await page.waitForSelector('#country');
  return { context, page, errors: consoleAndPageErrors, requests: networkRequests };
}

async function assertAccessible(page, label) {
  await page.evaluate(axeScriptSource);
  const results = await page.evaluate(() =>
    window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'best-practice'] }),
  );
  assert.ok(results.passes.length > 20, `axe did not run properly (${results.passes.length} passes)`);
  const violations = results.violations.map(
    (violation) =>
      `${violation.id} (${violation.impact}): ${violation.nodes.length} node(s), e.g. ${violation.nodes[0].html.slice(0, 120)}`,
  );
  assert.deepEqual(violations, [], `axe violations on ${label}`);
}

const getNextButton = (page) => page.locator('.wizard-nav button').last();

async function completeWizardToStep5(
  page,
  { region, concern, representativeIndex = 0, name = 'Test Person', email = '', phone = '' },
) {
  await page.selectOption('#region', region);
  await getNextButton(page).click();
  await page.waitForSelector('#concern');

  if (concern) await page.selectOption('#concern', concern);
  await getNextButton(page).click();
  await page.waitForSelector('.rep');

  await page.locator('.rep').nth(representativeIndex).click();
  await getNextButton(page).click();
  await page.waitForSelector('#name');

  await page.fill('#name', name);
  if (email) await page.fill('#email', email);
  if (phone) await page.fill('#phone', phone);
  await getNextButton(page).click();
  await page.waitForSelector('.preview.letter-sheet');
}

const LOCALE_FLOW_CASES = [
  { locale: 'de-DE', country: 'DE', region: 'BY', concern: 'ER', greeting: /^Sehr geehrte/ },
  { locale: 'en-AU', country: 'AU', region: 'VIC', concern: 'RU', greeting: /^Dear / },
  { locale: 'en-GB', country: 'GB', region: 'SCT', concern: 'UA', greeting: /^Dear / },
  { locale: 'fr-CA', country: 'CA', region: 'ON', concern: 'CRIMEA', greeting: /^(Madame|Monsieur)/ },
  { locale: 'es-US', country: 'US', region: 'WA', concern: 'SG', greeting: /^Estimad/ },
];

for (const testCase of LOCALE_FLOW_CASES) {
  test(`full flow: ${testCase.locale} -> ${testCase.country}/${testCase.region}/${testCase.concern}`, async () => {
    const { context, page, errors } = await openApp(testCase.locale);
    assert.equal(await page.inputValue('#country'), testCase.country, 'country autodetected from browser locale');
    assert.equal(await page.inputValue('#lang'), testCase.locale.split('-')[0]);
    assert.equal(await page.evaluate(() => document.documentElement.lang), testCase.locale.split('-')[0]);

    await completeWizardToStep5(page, { region: testCase.region, concern: testCase.concern });
    assert.match((await page.textContent('.letter-greeting')).trim(), testCase.greeting);
    assert.ok((await page.textContent('.letter-subject')).trim().length > 0);
    assert.doesNotMatch(await page.textContent('.preview'), /\{\w+\}|undefined/);

    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.locator('button', { hasText: /PDF/ }).first().click(),
    ]);
    assert.equal(download.suggestedFilename(), 'letter.pdf');
    assert.equal(await page.locator('.send li').count(), 1);
    assert.deepEqual(errors, []);
    await context.close();
  });
}

test('wizard loop: write another letter keeps sender and returns to representative step with zero storage', async () => {
  const { context, page, errors } = await openApp('en-US');
  await completeWizardToStep5(page, { region: 'WA', concern: 'RU', representativeIndex: 0, name: 'Loop Writer' });

  await page.locator('button', { hasText: 'Write another letter' }).click();
  await page.waitForSelector('.rep');

  await page.locator('.rep').nth(3).click();
  await getNextButton(page).click();
  await page.waitForSelector('#name');
  assert.equal(await page.inputValue('#name'), 'Loop Writer');

  await getNextButton(page).click();
  await page.waitForSelector('.preview.letter-sheet');
  assert.ok((await page.textContent('.letter-subject')).trim().length > 0);

  const storedData = await page.evaluate(() => JSON.stringify([localStorage, sessionStorage, document.cookie]));
  assert.equal(storedData, '[{},{},""]', 'nothing written to storage or cookies');
  assert.deepEqual(errors, []);
  await context.close();
});

test('privacy: nothing typed ever leaves the browser, and only same-origin GETs happen', async () => {
  const { context, page, requests } = await openApp('en-CA');
  await completeWizardToStep5(page, {
    region: 'ON',
    representativeIndex: 0,
    name: SENTINEL_NAME,
    email: SENTINEL_EMAIL,
    phone: SENTINEL_PHONE,
  });

  await Promise.all([
    page.waitForEvent('download'),
    page.locator('button', { hasText: /PDF/ }).first().click(),
  ]);
  await page.locator('button', { hasText: /Copy letter text/ }).click();

  const serializedRequests = JSON.stringify(requests);
  assert.ok(requests.every((req) => req.method === 'GET'), 'only GET requests');
  assert.ok(requests.every((req) => req.url.startsWith(APP_URL)), 'only same-origin requests');
  for (const secret of [SENTINEL_NAME, encodeURIComponent(SENTINEL_NAME), SENTINEL_EMAIL, encodeURIComponent(SENTINEL_EMAIL), '555 0142']) {
    assert.ok(!serializedRequests.includes(secret), `leaked ${secret}`);
  }
  assert.ok(requests.every((req) => !req.body), 'no request bodies');

  const storedData = await page.evaluate(() => JSON.stringify([localStorage, sessionStorage, document.cookie]));
  assert.ok(!storedData.includes('Zephyrine'), 'nothing written to storage or cookies');
  await context.close();
});

test('accessibility (axe, WCAG 2.1 AA): every wizard step and each language', async () => {
  const { context, page } = await openApp('en-US');
  await assertAccessible(page, 'step 1');

  await page.selectOption('#region', 'WA');
  await getNextButton(page).click();
  await page.waitForSelector('#concern');
  await assertAccessible(page, 'step 2');

  await getNextButton(page).click();
  await page.waitForSelector('.rep');
  await assertAccessible(page, 'step 3 (rep radio list)');

  await page.locator('.rep').first().click();
  await getNextButton(page).click();
  await page.waitForSelector('#name');
  await assertAccessible(page, 'step 4 (sender)');

  await page.fill('#name', 'Test Person');
  await getNextButton(page).click();
  await page.waitForSelector('.preview.letter-sheet');
  await assertAccessible(page, 'step 5 letter sheet');

  for (const language of ['fr', 'de', 'es']) {
    await page.selectOption('#lang', language);
    await assertAccessible(page, `language ${language}`);
  }
  await context.close();
});

test('keyboard: the whole flow works without a mouse', async () => {
  const { context, page } = await openApp('en-US');
  await page.selectOption('#region', 'WA');
  await getNextButton(page).focus();
  await page.keyboard.press('Enter');

  await page.waitForSelector('#concern');
  await getNextButton(page).focus();
  await page.keyboard.press('Enter');

  await page.waitForSelector('.rep');
  await page.focus('.rep input');
  await page.keyboard.press('Space');
  await getNextButton(page).focus();
  await page.keyboard.press('Enter');

  await page.waitForSelector('#name');
  await page.focus('#name');
  await page.keyboard.type('Key Board');
  await getNextButton(page).focus();
  await page.keyboard.press('Enter');

  await page.waitForSelector('.preview');
  await page.focus('button:has-text("Download printable PDF")');
  const [download] = await Promise.all([page.waitForEvent('download'), page.keyboard.press('Enter')]);
  assert.equal(download.suggestedFilename(), 'letter.pdf');
  await context.close();
});

test('print stylesheet shows only the letter', async () => {
  const { context, page } = await openApp('en-US');
  await completeWizardToStep5(page, { region: 'WA' });
  await page.emulateMedia({ media: 'print' });

  assert.ok(await page.locator('.preview').isVisible());
  for (const selector of ['header', 'footer', '.topbar', '.actions', '.send', '.stepper', '.wizard-nav']) {
    assert.ok(!(await page.locator(selector).first().isVisible()), `${selector} hidden in print`);
  }
  await context.close();
});

test('the strict CSP is really in force', async () => {
  const { context, page } = await openApp('en-US');
  const cspHeader = await page.evaluate(async () => (await fetch('/')).headers.get('content-security-policy'));
  assert.match(cspHeader, /script-src 'self'/);
  assert.doesNotMatch(cspHeader, /unsafe-inline|unsafe-eval/);
  await context.close();
});

test('mobile viewport: no horizontal scroll', async () => {
  const { context, page } = await openApp('en-US', { viewport: { width: 360, height: 740 }, isMobile: true });
  await page.selectOption('#region', 'WA');
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'step 1 fits viewport width');

  await getNextButton(page).click();
  await getNextButton(page).click();
  await page.waitForSelector('.rep');
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'step 3 fits viewport width');

  await page.locator('.rep').first().click();
  await getNextButton(page).click();
  await page.fill('#name', 'Test Person');
  await getNextButton(page).click();
  await page.waitForSelector('.preview');
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'step 5 fits viewport width');
  await context.close();
});

test('info pages: accessibility, CSP, privacy, and language switching', async () => {
  const { context, page, errors, requests } = await openApp('en-US');
  for (const fileName of ['privacy.html', 'terms.html', 'support.html', 'sources.html']) {
    const rawHtml = await page.evaluate(async (file) => (await fetch(`/${file}`)).text(), fileName);
    assert.match(rawHtml, /<h1[^>]*>[^<]+<\/h1>/, `${fileName} contains static HTML heading for crawlers`);

    await page.locator(`footer a[href^="/${fileName}"]`).click();
    await page.waitForSelector('#page-title');
    await assertAccessible(page, fileName);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), `${fileName} fits viewport`);

    for (const language of ['fr', 'de', 'es', 'en']) {
      await page.selectOption('#lang', language);
      assert.equal(await page.evaluate(() => document.documentElement.lang), language);
    }
    if (fileName === 'sources.html') {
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

  assert.ok(requests.every((req) => req.method === 'GET'), 'only GET requests on info pages');
  assert.ok(requests.every((req) => req.url.startsWith(APP_URL)), 'only same-origin requests on info pages');
  const storedData = await page.evaluate(() => JSON.stringify([localStorage, sessionStorage, document.cookie]));
  assert.equal(storedData, '[{},{},""]', 'nothing written to storage or cookies');
  assert.deepEqual(errors, []);
  await context.close();
});
