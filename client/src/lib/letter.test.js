import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildLetter, greetingFor, mailtoUrl, recipientKind, LANGS } from './letter.js';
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

test('recipient kind comes from category and level', () => {
  assert.equal(recipientKind({ category: 'executive', level: 'national' }), 'executive');
  assert.equal(recipientKind({ category: 'legislator', level: 'national' }), 'national');
  assert.equal(recipientKind({ category: 'legislator', level: 'regional' }), 'regional');
  assert.equal(recipientKind({ name: 'Unknown' }), null);
});

test('each recipient kind has an ask in every language, with the placeholders', () => {
  for (const lang of LANGS) for (const kind of ['executive', 'national', 'regional']) {
    const s = templates.languages[lang].recipient[kind];
    assert.ok(s, `${lang}.${kind}`);
    assert.match(s, /\{gov\}/, `${lang}.${kind} gov`);
    assert.match(s, /\{ask\}/, `${lang}.${kind} ask`);
  }
});

test('the ask follows the recipient kind, and unknown recipients keep the generic ask', () => {
  const c = concerns.concerns[0];
  const askLine = (r) => buildLetter({ templates, concern: c, lang: 'en', rep: { ...rep, ...r }, sender, regionName: 'X', countryName: 'Y' }).paragraphs[4];
  assert.equal(askLine({ category: 'executive', level: 'national' }).startsWith('As a member of the government'), true);
  assert.equal(askLine({ category: 'legislator', level: 'national' }).startsWith('As one of my national lawmakers'), true);
  assert.equal(askLine({ category: 'legislator', level: 'regional' }).startsWith('As one of my regional lawmakers'), true);
  assert.equal(askLine({}), templates.languages.en.ask.replace('{gov}', c.gov.en).replace('{ask}', c.ask.en));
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
