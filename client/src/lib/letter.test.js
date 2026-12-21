import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { detectCountry, detectLanguage } from './detect.js';
import { LANGS, buildLetter, greetingFor, mailtoUrl, recipientKind } from './letter.js';

const dataDirectory = new URL('../../../data/', import.meta.url);
const concernsData = JSON.parse(readFileSync(new URL('concerns.json', dataDirectory), 'utf8'));
const templates = JSON.parse(readFileSync(new URL('letter-templates.json', dataDirectory), 'utf8'));
const sampleRecipient = { name: 'Ada Example', familyName: 'Example', gender: 'F' };
const sampleSender = { name: 'Sam Writer', email: 'sam@example.org', phone: '' };

test('every language x concern builds with no unfilled placeholders', () => {
  for (const language of LANGS) {
    for (const concern of concernsData.concerns) {
      const letter = buildLetter({
        templates,
        concern,
        lang: language,
        rep: sampleRecipient,
        sender: sampleSender,
        regionName: 'Ontario',
        countryName: 'Canada',
      });
      assert.doesNotMatch(letter.text, /\{\w+\}/, `${language}/${concern.code}`);
      assert.ok(letter.paragraphs.length >= 5);
      assert.match(letter.text, /Sam Writer/);
      assert.doesNotMatch(letter.text, /undefined/);
    }
  }
});

test('every concern has every language for every text field', () => {
  for (const concern of concernsData.concerns) {
    for (const field of ['name', 'in', 'gov', 'ask', 'legal', 'facts']) {
      for (const language of LANGS) {
        assert.ok(concern[field][language], `${concern.code}.${field}.${language}`);
      }
    }
    assert.ok(concern.sources.length);
  }
});

test('greeting uses gender, neutral fallback', () => {
  assert.equal(
    greetingFor(templates.languages.de, { ...sampleRecipient, gender: 'M' }, 'de'),
    'Sehr geehrter Herr Example,',
  );
  assert.equal(
    greetingFor(templates.languages.de, { ...sampleRecipient, gender: null }, 'de'),
    'Sehr geehrte Damen und Herren,',
  );
  assert.equal(
    greetingFor(templates.languages.en, sampleRecipient, 'en'),
    'Dear Ada Example,',
  );
});

test('optional email/phone only appear when given', () => {
  const letter = buildLetter({
    templates,
    concern: concernsData.concerns[0],
    lang: 'en',
    rep: sampleRecipient,
    sender: { name: 'A' },
    regionName: 'X',
    countryName: 'Y',
  });
  assert.deepEqual(letter.signature, ['A']);
});

test('recipient kind comes from category and level', () => {
  assert.equal(recipientKind({ category: 'executive', level: 'national' }), 'executive');
  assert.equal(recipientKind({ category: 'legislator', level: 'national' }), 'national');
  assert.equal(recipientKind({ category: 'legislator', level: 'regional' }), 'regional');
  assert.equal(recipientKind({ name: 'Unknown' }), null);
});

test('each recipient kind has an ask in every language, with the placeholders', () => {
  for (const language of LANGS) {
    for (const kind of ['executive', 'national', 'regional']) {
      const requestText = templates.languages[language].recipient[kind];
      assert.ok(requestText, `${language}.${kind}`);
      assert.match(requestText, /\{gov\}/, `${language}.${kind} gov`);
      assert.match(requestText, /\{ask\}/, `${language}.${kind} ask`);
    }
  }
});

test('the ask follows the recipient kind, and unknown recipients keep the generic ask', () => {
  const concern = concernsData.concerns[0];
  const getAskParagraph = (overrides) =>
    buildLetter({
      templates,
      concern,
      lang: 'en',
      rep: { ...sampleRecipient, ...overrides },
      sender: sampleSender,
      regionName: 'X',
      countryName: 'Y',
    }).paragraphs[4];

  assert.equal(getAskParagraph({ category: 'executive', level: 'national' }).startsWith('As a member of the government'), true);
  assert.equal(getAskParagraph({ category: 'legislator', level: 'national' }).startsWith('As one of my national lawmakers'), true);
  assert.equal(getAskParagraph({ category: 'legislator', level: 'regional' }).startsWith('As one of my regional lawmakers'), true);
  assert.equal(
    getAskParagraph({}),
    templates.languages.en.ask.replace('{gov}', concern.gov.en).replace('{ask}', concern.ask.en),
  );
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
