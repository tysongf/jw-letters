import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { LANGS } from './letter.js';

const locale = (l) => JSON.parse(readFileSync(new URL(`../locales/${l}.json`, import.meta.url), 'utf8'));
const placeholders = (s) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(',');

test('every locale has exactly the keys of English, with the same placeholders, and no empty values', () => {
  const en = locale('en');
  for (const l of LANGS.filter((x) => x !== 'en')) {
    const other = locale(l);
    assert.deepEqual(Object.keys(other).sort(), Object.keys(en).sort(), `${l}: key mismatch`);
    for (const k of Object.keys(en)) {
      assert.ok(other[k].trim(), `${l}.${k} empty`);
      assert.equal(placeholders(other[k]), placeholders(en[k]), `${l}.${k}: placeholders differ`);
    }
  }
});

test('no em dashes anywhere in user-facing copy', () => {
  for (const l of LANGS) assert.doesNotMatch(JSON.stringify(locale(l)), /\u2014/, `${l} contains an em dash`);
});
