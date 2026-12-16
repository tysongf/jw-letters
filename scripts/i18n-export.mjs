// Writes dist/i18n-review.csv for native-speaker reviewers: every user-facing string in 4 languages side by side.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
const read = (p) => JSON.parse(readFileSync(new URL(`../${p}`, import.meta.url), 'utf8'));
const L = ['en', 'fr', 'de', 'es'];
const rows = [];
const add = (key, get) => rows.push([key, ...L.map((l) => get(l) ?? '')]);

const ui = Object.fromEntries(L.map((l) => [l, read(`client/src/locales/${l}.json`)]));
for (const k of Object.keys(ui.en)) add(`ui.${k}`, (l) => ui[l][k]);

const tpl = read('data/letter-templates.json').languages;
for (const k of Object.keys(tpl.en)) {
  if (k === 'greeting') for (const g of Object.keys(tpl.en.greeting)) add(`letter.greeting.${g}`, (l) => tpl[l].greeting[g]);
  else add(`letter.${k}`, (l) => tpl[l][k]);
}
for (const c of read('data/concerns.json').concerns) {
  for (const f of ['name', 'in', 'gov', 'ask', 'legal']) add(`concern.${c.code}.${f}`, (l) => c[f][l]);
  c.facts.en.forEach((_, i) => add(`concern.${c.code}.fact${i + 1}`, (l) => c.facts[l][i]));
}
const esc = (s) => `"${String(s).replace(/"/g, '""')}"`;
mkdirSync(new URL('../dist/', import.meta.url), { recursive: true });
writeFileSync(new URL('../dist/i18n-review.csv', import.meta.url), '﻿' + [['key', ...L, 'reviewer_notes'], ...rows].map((r) => r.map(esc).join(',')).join('\n') + '\n');
console.log(`dist/i18n-review.csv: ${rows.length} strings x ${L.length} languages. Placeholders like {n} and {name} must be kept intact.`);
