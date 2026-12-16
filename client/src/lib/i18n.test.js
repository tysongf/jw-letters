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

test('info pages have fr/de/es translations and no em dashes', async () => {
  for (const name of ['privacy', 'terms', 'support', 'sources']) {
    const html = readFileSync(new URL(`../../${name}.html`, import.meta.url), 'utf8');
    assert.doesNotMatch(html, /\u2014/, `${name}.html contains an em dash`);
    const mod = (await import(`../pages/${name}.js`)).default;
    for (const l of ['fr', 'de', 'es']) {
      const p = mod[l];
      assert.ok(p, `${name}.${l} missing`);
      for (const field of ['docTitle', 'title', 'tagline', 'body']) {
        assert.ok(p[field]?.trim(), `${name}.${l}.${field} empty`);
        assert.doesNotMatch(p[field], /\u2014/, `${name}.${l}.${field} contains an em dash`);
      }
      if (name === 'privacy' || name === 'terms') {
        assert.ok(p.updated?.trim(), `${name}.${l}.updated empty`);
      }
    }
  }
});
