// Verifies the built artifacts (what the web and Android apps actually consume).
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import Database from 'better-sqlite3';
import { SCHEMA_VERSION } from './db.js';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '../..');
const web = resolve(root, 'client/public/data/v1');
const android = resolve(root, 'dist/android');
const json = (p) => JSON.parse(readFileSync(p, 'utf8'));
const KEYS = ['id', 'country', 'level', 'category', 'region', 'regionServed', 'body', 'role', 'name', 'givenName', 'familyName',
  'gender', 'party', 'district', 'email', 'phone', 'website', 'contactUrl', 'postalAddress', 'source', 'retrievedAt'].sort();

before(() => {
  execFileSync('node', [resolve(here, 'seed.js')], { stdio: 'ignore' });
  execFileSync('node', [resolve(here, 'export.js')], { stdio: 'ignore' });
});

test('source datasets pass the contract validator', () => {
  execFileSync('node', [resolve(root, 'data/scripts/validate.mjs'), ...['AU', 'CA', 'DE', 'GB', 'US'].map((c) => resolve(root, `data/reps/${c}.json`))], { stdio: 'ignore' });
});

test('every region file exists, is ordered, includes the shared executives, and only that region', () => {
  const countries = json(`${web}/countries.json`);
  assert.ok(countries.length >= 5);
  for (const c of countries) {
    assert.ok(c.regions.length > 0, `${c.code} has regions`);
    for (const r of c.regions) {
      const file = `${web}/reps/${c.code}/${r.code}.json`;
      assert.ok(existsSync(file), file);
      const reps = json(file);
      assert.ok(reps.filter((x) => x.category === 'executive' && x.region === null).length >= 2, `${c.code}/${r.code}: executives`);
      assert.ok(reps.every((x) => x.region === null || x.region === r.code), `${c.code}/${r.code}: foreign region leaked in`);
      assert.ok(reps.every((x) => x.country === c.code));
      const firstLegislator = reps.findIndex((x) => x.category !== 'executive');
      assert.ok(reps.slice(firstLegislator).every((x) => x.category !== 'executive'), `${c.code}/${r.code}: executives not first`);
      for (const x of reps) assert.deepEqual(Object.keys(x).sort(), KEYS, 'exact public field set');
    }
  }
});

test('every country carries licence/source attribution and a retrieval date', () => {
  for (const c of json(`${web}/countries.json`)) {
    assert.ok(c.sources.length > 0, `${c.code} sources`);
    assert.match(c.generatedAt, /^\d{4}-\d{2}-\d{2}T/);
  }
});

test('android artifact: schema version, ordering column, checksum, same data version as web', () => {
  const m = json(`${android}/manifest.json`);
  const wm = json(`${web}/manifest.json`);
  assert.equal(m.dataVersion, wm.dataVersion);
  assert.equal(m.format, SCHEMA_VERSION);
  const bytes = readFileSync(`${android}/jw-letters.db`);
  assert.equal(createHash('sha256').update(bytes).digest('hex'), m.dbSha256);
  const db = new Database(`${android}/jw-letters.db`, { readonly: true });
  assert.equal(db.pragma('user_version', { simple: true }), SCHEMA_VERSION);
  assert.equal(db.prepare('SELECT COUNT(*) n FROM reps').get().n, m.repCount);
  // the documented query must reproduce the web file for a region exactly
  const rows = db.prepare("SELECT id FROM reps WHERE country = 'CA' AND (region = 'ON' OR region IS NULL) ORDER BY ord").all().map((r) => r.id);
  assert.deepEqual(rows, json(`${web}/reps/CA/ON.json`).map((r) => r.id));
  db.close();
});

test('no sender data columns exist anywhere in the database', () => {
  const db = new Database(`${android}/jw-letters.db`, { readonly: true });
  const tables = db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().map((t) => t.name).sort();
  assert.deepEqual(tables, ['content', 'countries', 'meta', 'regions', 'reps']);
  db.close();
});
