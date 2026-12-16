// Generates data/golden/*.json: reference inputs and exact outputs of the web letter builder and
// detection logic. A native (Android) port must reproduce them exactly. `npm run golden -w client`
// regenerates; client/src/lib/golden.test.js fails if they are stale.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { buildLetter, mailtoUrl, LANGS } from '../src/lib/letter.js';
import { detectLanguage, detectCountry } from '../src/lib/detect.js';

const root = new URL('../../data/', import.meta.url);
const concerns = JSON.parse(readFileSync(new URL('concerns.json', root), 'utf8')).concerns;
const templates = JSON.parse(readFileSync(new URL('letter-templates.json', root), 'utf8'));
const COUNTRY = { en: 'Canada', fr: 'Canada', de: 'Kanada', es: 'Canadá' };
const SENDERS = [
  { name: 'Sam Writer', email: 'sam@example.org', phone: '+1 555 0100' },
  { name: 'Sam Writer', email: '', phone: '' },
];
// Recipient kinds (see recipientKind in letter.js), one case each.
const KIND_REPS = [
  { category: 'executive', level: 'national' },
  { category: 'legislator', level: 'national' },
  { category: 'legislator', level: 'regional' },
];

export function generate() {
  const letters = [];
  const add = (lang, c, rep, sender, si, idSuffix = '') => {
    const l = buildLetter({ templates, concern: c, lang, rep, sender, regionName: 'Ontario', countryName: COUNTRY[lang] });
    letters.push({
      id: `${lang}/${c.code}/${rep.gender ?? 'N'}/${si}${idSuffix}`,
      input: { lang, concern: c.code, rep, sender, regionName: 'Ontario', countryName: COUNTRY[lang] },
      output: { subject: l.subject, greeting: l.greeting, paragraphs: l.paragraphs, closing: l.closing, signature: l.signature, text: l.text },
      mailto: mailtoUrl('ada@example.org', l.subject, l.text),
    });
  };
  for (const lang of LANGS) for (const c of concerns) for (const gender of ['F', 'M', null]) for (const [si, sender] of SENDERS.entries()) {
    add(lang, c, { name: 'Ada Example', familyName: 'Example', gender }, sender, si);
  }
  for (const lang of LANGS) for (const c of concerns) for (const kind of KIND_REPS) {
    add(lang, c, { name: 'Ada Example', familyName: 'Example', gender: 'F', ...kind }, SENDERS[0], 0, `/${kind.category}-${kind.level}`);
  }
  const detection = [
    [['fr-CA', 'en'], 'Europe/Paris', ['CA', 'US']], [['ja'], 'America/Vancouver', ['CA', 'US']], [['en'], 'America/Chicago', ['CA', 'US']],
    [['en'], 'Asia/Tokyo', ['CA', 'US']], [['en-AU'], 'Europe/London', ['AU', 'GB']], [['de'], 'Europe/Berlin', ['DE']],
    [['es-MX', 'es'], 'America/Mexico_City', ['US']], [['pt-BR'], 'America/Toronto', ['CA']],
  ].map(([navLanguages, timeZone, supported]) => ({
    input: { navLanguages, timeZone, supported },
    output: { language: detectLanguage(navLanguages), country: detectCountry(navLanguages, timeZone, supported) },
  }));
  return { letters: { note: 'Exact outputs of client/src/lib/letter.js. Reproduce byte for byte.', cases: letters }, detection: { note: 'Exact outputs of client/src/lib/detect.js.', cases: detection } };
}

if (process.argv[1] === new URL(import.meta.url).pathname) {
  const g = generate();
  mkdirSync(new URL('golden/', root), { recursive: true });
  writeFileSync(new URL('golden/letters.json', root), JSON.stringify(g.letters, null, 1) + '\n');
  writeFileSync(new URL('golden/detection.json', root), JSON.stringify(g.detection, null, 1) + '\n');
  console.log(`golden: ${g.letters.cases.length} letters, ${g.detection.cases.length} detection cases`);
}
