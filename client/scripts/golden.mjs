// Generates `data/golden/*.json`: reference inputs and exact expected outputs of the web
// letter builder and detection logic. The Android Kotlin port must reproduce them byte for byte.
// Run `npm run golden -w client` after changing letter templates, facts, or generation logic.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { detectCountry, detectLanguage } from '../src/lib/detect.js';
import { LANGS, buildLetter, mailtoUrl } from '../src/lib/letter.js';

const dataDirectory = new URL('../../data/', import.meta.url);
const concerns = JSON.parse(readFileSync(new URL('concerns.json', dataDirectory), 'utf8')).concerns;
const templates = JSON.parse(readFileSync(new URL('letter-templates.json', dataDirectory), 'utf8'));

const SAMPLE_COUNTRY_NAMES = {
  en: 'Canada',
  fr: 'Canada',
  de: 'Kanada',
  es: 'Canadá',
};

const SAMPLE_SENDERS = [
  { name: 'Sam Writer', email: 'sam@example.org', phone: '+1 555 0100' },
  { name: 'Sam Writer', email: '', phone: '' },
];

// One representative profile per recipient role category (see `recipientKind` in letter.js).
const RECIPIENT_ROLE_SAMPLES = [
  { category: 'executive', level: 'national' },
  { category: 'legislator', level: 'national' },
  { category: 'legislator', level: 'regional' },
];

const DETECTION_INPUT_CASES = [
  [['fr-CA', 'en'], 'Europe/Paris', ['CA', 'US']],
  [['ja'], 'America/Vancouver', ['CA', 'US']],
  [['en'], 'America/Chicago', ['CA', 'US']],
  [['en'], 'Asia/Tokyo', ['CA', 'US']],
  [['en-AU'], 'Europe/London', ['AU', 'GB']],
  [['de'], 'Europe/Berlin', ['DE']],
  [['es-MX', 'es'], 'America/Mexico_City', ['US']],
  [['pt-BR'], 'America/Toronto', ['CA']],
];

export function generate() {
  const letterCases = [];

  function recordLetterCase(lang, concern, rep, sender, senderIndex, idSuffix = '') {
    const built = buildLetter({
      templates,
      concern,
      lang,
      rep,
      sender,
      regionName: 'Ontario',
      countryName: SAMPLE_COUNTRY_NAMES[lang],
    });
    letterCases.push({
      id: `${lang}/${concern.code}/${rep.gender ?? 'N'}/${senderIndex}${idSuffix}`,
      input: { lang, concern: concern.code, rep, sender, regionName: 'Ontario', countryName: SAMPLE_COUNTRY_NAMES[lang] },
      output: {
        subject: built.subject,
        greeting: built.greeting,
        paragraphs: built.paragraphs,
        closing: built.closing,
        signature: built.signature,
        text: built.text,
      },
      mailto: mailtoUrl('ada@example.org', built.subject, built.text),
    });
  }

  for (const lang of LANGS) {
    for (const concern of concerns) {
      for (const gender of ['F', 'M', null]) {
        for (const [senderIndex, sender] of SAMPLE_SENDERS.entries()) {
          recordLetterCase(lang, concern, { name: 'Ada Example', familyName: 'Example', gender }, sender, senderIndex);
        }
      }
    }
  }

  for (const lang of LANGS) {
    for (const concern of concerns) {
      for (const roleSample of RECIPIENT_ROLE_SAMPLES) {
        recordLetterCase(
          lang,
          concern,
          { name: 'Ada Example', familyName: 'Example', gender: 'F', ...roleSample },
          SAMPLE_SENDERS[0],
          0,
          `/${roleSample.category}-${roleSample.level}`,
        );
      }
    }
  }

  const detectionCases = DETECTION_INPUT_CASES.map(([navLanguages, timeZone, supported]) => ({
    input: { navLanguages, timeZone, supported },
    output: {
      language: detectLanguage(navLanguages),
      country: detectCountry(navLanguages, timeZone, supported),
    },
  }));

  return {
    letters: {
      note: 'Exact outputs of client/src/lib/letter.js. Reproduce byte for byte.',
      cases: letterCases,
    },
    detection: {
      note: 'Exact outputs of client/src/lib/detect.js.',
      cases: detectionCases,
    },
  };
}

if (process.argv[1] === new URL(import.meta.url).pathname) {
  const generated = generate();
  mkdirSync(new URL('golden/', dataDirectory), { recursive: true });
  writeFileSync(new URL('golden/letters.json', dataDirectory), JSON.stringify(generated.letters, null, 1) + '\n');
  writeFileSync(new URL('golden/detection.json', dataDirectory), JSON.stringify(generated.detection, null, 1) + '\n');
  console.log(`golden: ${generated.letters.cases.length} letters, ${generated.detection.cases.length} detection cases`);
}
