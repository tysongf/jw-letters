import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildLetter, greetingFor, mailtoUrl, LANGS } from './letter.js';
import { detectLanguage, detectCountry } from './detect.js';

const root = new URL('../../../data/', import.meta.url);
const concerns = JSON.parse(readFileSync(new URL('concerns.json', root), 'utf8'));
const templates = JSON.parse(readFileSync(new URL('letter-templates.json', root), 'utf8'));
const rep = { name: 'Ada Example', familyName: 'Example', gender: 'F' };
const sender = { name: 'Sam Writer', email: 'sam@example.org', phone: '' };

test('every language x concern builds with no unfilled placeholders', () => {
  for (const lang of LANGS) {
    for (const c of concerns.concerns) {
      const l = buildLetter({ templates, concern: c, lang, rep, sender, regionName: 'Ontario', countryName: 'Canada' });
      assert.doesNotMatch(l.text, /\{\w+\}/, `${lang}/${c.code}`);
      assert.ok(l.paragraphs.length >= 5);
      assert.match(l.text, /Sam Writer/);
      assert.doesNotMatch(l.text, /undefined/);
    }
  }
});

test('every concern has every language for every text field', () => {
  for (const c of concerns.concerns) {
    for (const f of ['name', 'in', 'gov', 'ask', 'legal', 'facts']) {
      for (const lang of LANGS) assert.ok(c[f][lang], `${c.code}.${f}.${lang}`);
    }
    assert.ok(c.sources.length);
  }
});

test('greeting uses gender, neutral fallback', () => {
  assert.equal(greetingFor(templates.languages.de, { ...rep, gender: 'M' }, 'de'), 'Sehr geehrter Herr Example,');
  assert.equal(greetingFor(templates.languages.de, { ...rep, gender: null }, 'de'), 'Sehr geehrte Damen und Herren,');
  assert.equal(greetingFor(templates.languages.en, rep, 'en'), 'Dear Ada Example,');
});

test('optional email/phone only appear when given', () => {
  const l = buildLetter({ templates, concern: concerns.concerns[0], lang: 'en', rep, sender: { name: 'A' }, regionName: 'X', countryName: 'Y' });
  assert.deepEqual(l.signature, ['A']);
});

test('mailto is encoded', () => {
  assert.equal(mailtoUrl('a@b.org', 'x y', 'l1\nl2'), 'mailto:a@b.org?subject=x%20y&body=l1%0Al2');
});

test('detection', () => {
  assert.equal(detectLanguage(['fr-CA', 'en']), 'fr');
  assert.equal(detectLanguage(['ja']), 'en');
  assert.equal(detectCountry(['en-CA'], 'Europe/Paris', ['CA', 'US']), 'CA');
  assert.equal(detectCountry(['en'], 'America/Vancouver', ['CA', 'US']), 'CA');
  assert.equal(detectCountry(['en'], 'America/Chicago', ['CA', 'US']), 'US');
  assert.equal(detectCountry(['en'], 'Asia/Tokyo', ['CA', 'US']), null);
});
