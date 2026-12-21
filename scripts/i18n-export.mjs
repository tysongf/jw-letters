// Exports every user-facing UI string, letter template sentence, and country-of-concern text
// side by side across all four languages to `dist/i18n-review.csv` for native-speaker review.
// Run with: `npm run i18n:export`
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const SUPPORTED_LANGUAGES = ['en', 'fr', 'de', 'es'];

function readJsonFile(relativePath) {
  return JSON.parse(readFileSync(new URL(`../${relativePath}`, import.meta.url), 'utf8'));
}

function escapeCsvCell(value) {
  return `"${String(value).replace(/"/g, '""')}"`;
}

const rows = [];
function addReviewRow(key, getLocalizedValue) {
  rows.push([key, ...SUPPORTED_LANGUAGES.map((lang) => getLocalizedValue(lang) ?? ''), '']);
}

const uiMessagesByLang = Object.fromEntries(
  SUPPORTED_LANGUAGES.map((lang) => [lang, readJsonFile(`client/src/locales/${lang}.json`)]),
);
for (const key of Object.keys(uiMessagesByLang.en)) {
  addReviewRow(`ui.${key}`, (lang) => uiMessagesByLang[lang][key]);
}

const letterTemplatesByLang = readJsonFile('data/letter-templates.json').languages;
for (const key of Object.keys(letterTemplatesByLang.en)) {
  if (key === 'greeting') {
    for (const genderKey of Object.keys(letterTemplatesByLang.en.greeting)) {
      addReviewRow(`letter.greeting.${genderKey}`, (lang) => letterTemplatesByLang[lang].greeting[genderKey]);
    }
  } else if (key === 'recipient') {
    for (const roleKey of Object.keys(letterTemplatesByLang.en.recipient)) {
      addReviewRow(`letter.recipient.${roleKey}`, (lang) => letterTemplatesByLang[lang].recipient[roleKey]);
    }
  } else {
    addReviewRow(`letter.${key}`, (lang) => letterTemplatesByLang[lang][key]);
  }
}

const concerns = readJsonFile('data/concerns.json').concerns;
for (const concern of concerns) {
  for (const field of ['name', 'in', 'gov', 'ask', 'legal']) {
    addReviewRow(`concern.${concern.code}.${field}`, (lang) => concern[field][lang]);
  }
  concern.facts.en.forEach((_, factIndex) => {
    addReviewRow(`concern.${concern.code}.fact${factIndex + 1}`, (lang) => concern.facts[lang][factIndex]);
  });
}

const outputDirectory = new URL('../dist/', import.meta.url);
mkdirSync(outputDirectory, { recursive: true });

const headerRow = ['key', ...SUPPORTED_LANGUAGES, 'reviewer_notes'];
const csvContent = '\uFEFF' + [headerRow, ...rows].map((row) => row.map(escapeCsvCell).join(',')).join('\n') + '\n';
writeFileSync(new URL('i18n-review.csv', outputDirectory), csvContent);

console.log(`Wrote dist/i18n-review.csv (${rows.length} strings x ${SUPPORTED_LANGUAGES.length} languages). Keep placeholders like {n} and {name} intact.`);
