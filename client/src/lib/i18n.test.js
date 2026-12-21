import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { LANGS } from './letter.js';

function loadLocaleMessages(languageCode) {
  return JSON.parse(readFileSync(new URL(`../locales/${languageCode}.json`, import.meta.url), 'utf8'));
}

function extractPlaceholders(text) {
  return [...text.matchAll(/\{(\w+)\}/g)]
    .map((match) => match[1])
    .sort()
    .join(',');
}

test('every locale has exactly the keys of English, with the same placeholders, and no empty values', () => {
  const englishMessages = loadLocaleMessages('en');
  for (const language of LANGS.filter((code) => code !== 'en')) {
    const localizedMessages = loadLocaleMessages(language);
    assert.deepEqual(Object.keys(localizedMessages).sort(), Object.keys(englishMessages).sort(), `${language}: key mismatch`);
    for (const key of Object.keys(englishMessages)) {
      assert.ok(localizedMessages[key].trim(), `${language}.${key} empty`);
      assert.equal(
        extractPlaceholders(localizedMessages[key]),
        extractPlaceholders(englishMessages[key]),
        `${language}.${key}: placeholders differ`,
      );
    }
  }
});

test('no em dashes anywhere in user-facing copy', () => {
  for (const language of LANGS) {
    assert.doesNotMatch(JSON.stringify(loadLocaleMessages(language)), /\u2014/, `${language} contains an em dash`);
  }
});

test('info pages have fr/de/es translations and no em dashes', async () => {
  for (const pageName of ['privacy', 'terms', 'support', 'sources']) {
    const html = readFileSync(new URL(`../../${pageName}.html`, import.meta.url), 'utf8');
    assert.doesNotMatch(html, /\u2014/, `${pageName}.html contains an em dash`);
    const translations = (await import(`../pages/${pageName}.js`)).default;
    for (const language of ['fr', 'de', 'es']) {
      const pageData = translations[language];
      assert.ok(pageData, `${pageName}.${language} missing`);
      for (const field of ['docTitle', 'title', 'tagline', 'body']) {
        assert.ok(pageData[field]?.trim(), `${pageName}.${language}.${field} empty`);
        assert.doesNotMatch(pageData[field], /\u2014/, `${pageName}.${language}.${field} contains an em dash`);
      }
      if (pageName === 'privacy' || pageName === 'terms') {
        assert.ok(pageData.updated?.trim(), `${pageName}.${language}.updated empty`);
      }
    }
  }
});
