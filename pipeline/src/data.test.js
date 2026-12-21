// Verifies the built artifacts consumed by both the web and Android apps.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { test, before } from 'node:test';
import { fileURLToPath } from 'node:url';
import Database from 'better-sqlite3';
import { SCHEMA_VERSION } from './db.js';

const sourceDirectory = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(sourceDirectory, '../..');
const webDataDirectory = resolve(repoRoot, 'client/public/data/v1');
const androidArtifactDirectory = resolve(repoRoot, 'dist/android');

const readJsonFile = (filePath) => JSON.parse(readFileSync(filePath, 'utf8'));

const EXPECTED_REPRESENTATIVE_FIELDS = [
  'id', 'country', 'level', 'category', 'region', 'regionServed', 'body', 'role',
  'name', 'givenName', 'familyName', 'gender', 'party', 'district', 'email',
  'phone', 'website', 'contactUrl', 'postalAddress', 'source', 'retrievedAt',
].sort();

before(() => {
  execFileSync('node', [resolve(sourceDirectory, 'seed.js')], { stdio: 'ignore' });
  execFileSync('node', [resolve(sourceDirectory, 'export.js')], { stdio: 'ignore' });
});

test('source datasets pass the contract validator', () => {
  const datasetPaths = ['AU', 'CA', 'DE', 'GB', 'US'].map((countryCode) =>
    resolve(repoRoot, `data/reps/${countryCode}.json`),
  );
  execFileSync('node', [resolve(repoRoot, 'data/scripts/validate.mjs'), ...datasetPaths], {
    stdio: 'ignore',
  });
});

test('every region file exists, is ordered, includes the shared executives, and only that region', () => {
  const countries = readJsonFile(`${webDataDirectory}/countries.json`);
  assert.ok(countries.length >= 5);

  for (const country of countries) {
    assert.ok(country.regions.length > 0, `${country.code} has regions`);
    for (const region of country.regions) {
      const regionFilePath = `${webDataDirectory}/reps/${country.code}/${region.code}.json`;
      assert.ok(existsSync(regionFilePath), regionFilePath);

      const representatives = readJsonFile(regionFilePath);
      const executives = representatives.filter((rep) => rep.category === 'executive' && rep.region === null);
      assert.ok(executives.length >= 2, `${country.code}/${region.code}: missing executives`);
      assert.ok(
        representatives.every((rep) => rep.region === null || rep.region === region.code),
        `${country.code}/${region.code}: foreign region leaked in`,
      );
      assert.ok(representatives.every((rep) => rep.country === country.code));

      const firstLegislatorIndex = representatives.findIndex((rep) => rep.category !== 'executive');
      assert.ok(
        representatives.slice(firstLegislatorIndex).every((rep) => rep.category !== 'executive'),
        `${country.code}/${region.code}: executives not sorted first`,
      );

      for (const rep of representatives) {
        assert.deepEqual(Object.keys(rep).sort(), EXPECTED_REPRESENTATIVE_FIELDS, 'exact public field set');
      }
    }
  }
});

test('every country carries licence/source attribution and a retrieval date', () => {
  for (const country of readJsonFile(`${webDataDirectory}/countries.json`)) {
    assert.ok(country.sources.length > 0, `${country.code} sources`);
    assert.match(country.generatedAt, /^\d{4}-\d{2}-\d{2}T/);
  }
});

test('android artifact: schema version, ordering column, checksum, same data version as web', () => {
  const androidManifest = readJsonFile(`${androidArtifactDirectory}/manifest.json`);
  const webManifest = readJsonFile(`${webDataDirectory}/manifest.json`);
  assert.equal(androidManifest.dataVersion, webManifest.dataVersion);
  assert.equal(androidManifest.format, SCHEMA_VERSION);

  const dbBytes = readFileSync(`${androidArtifactDirectory}/jw-letters.db`);
  assert.equal(createHash('sha256').update(dbBytes).digest('hex'), androidManifest.dbSha256);

  const database = new Database(`${androidArtifactDirectory}/jw-letters.db`, { readonly: true });
  assert.equal(database.pragma('user_version', { simple: true }), SCHEMA_VERSION);
  assert.equal(database.prepare('SELECT COUNT(*) AS count FROM reps').get().count, androidManifest.repCount);

  // Confirm the documented Android query matches the exported web file order byte for byte.
  const androidIds = database
    .prepare("SELECT id FROM reps WHERE country = 'CA' AND (region = 'ON' OR region IS NULL) ORDER BY ord")
    .all()
    .map((row) => row.id);
  const webIds = readJsonFile(`${webDataDirectory}/reps/CA/ON.json`).map((rep) => rep.id);
  assert.deepEqual(androidIds, webIds);
  database.close();
});

test('no sender data columns exist anywhere in the database', () => {
  const database = new Database(`${androidArtifactDirectory}/jw-letters.db`, { readonly: true });
  const tableNames = database
    .prepare("SELECT name FROM sqlite_master WHERE type = 'table'")
    .all()
    .map((table) => table.name)
    .sort();
  assert.deepEqual(tableNames, ['content', 'countries', 'meta', 'regions', 'reps']);
  database.close();
});
