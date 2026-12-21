// Exports the seeded SQLite database into the artifacts consumed by both apps:
//   - client/public/data/v1/   Static JSON files (per-region slices keep web downloads small)
//   - dist/android/            Read-only VACUUMed SQLite database + manifest with SHA-256 checksum
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SCHEMA_VERSION, openDb } from './db.js';

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const webOutputDirectory = join(repoRoot, 'client/public/data/v1');
const androidOutputDirectory = join(repoRoot, 'dist/android');
const SAFE_CODE_PATTERN = /^[A-Za-z0-9-]+$/;

const REPRESENTATIVE_COLUMNS = `
  id, country, level, category, region, region_served AS regionServed, body, role, name,
  given_name AS givenName, family_name AS familyName, gender, party, district, email, phone,
  website, contact_url AS contactUrl, postal_address AS postalAddress, source, retrieved_at AS retrievedAt
`;

function writeWebJson(relativePath, value) {
  const fullPath = join(webOutputDirectory, relativePath);
  mkdirSync(dirname(fullPath), { recursive: true });
  writeFileSync(fullPath, JSON.stringify(value));
}

function listFilesRecursively(directory) {
  return readdirSync(directory).flatMap((entryName) => {
    const fullPath = join(directory, entryName);
    return statSync(fullPath).isDirectory() ? listFilesRecursively(fullPath) : [fullPath];
  });
}

function computeDirectoryVersionHash(directory) {
  const hasher = createHash('sha256');
  for (const filePath of listFilesRecursively(directory).sort()) {
    hasher.update(relative(directory, filePath)).update(readFileSync(filePath));
  }
  return hasher.digest('hex').slice(0, 12);
}

const database = openDb({ readonly: true });

rmSync(webOutputDirectory, { recursive: true, force: true });
mkdirSync(webOutputDirectory, { recursive: true });

const countries = database
  .prepare('SELECT code, generated_at AS generatedAt, notes, sources_json FROM countries ORDER BY code')
  .all();
const regionsQuery = database.prepare('SELECT code, name, kind FROM regions WHERE country = ? ORDER BY name');
const representativesQuery = database.prepare(
  `SELECT ${REPRESENTATIVE_COLUMNS} FROM reps WHERE country = ? AND (region = ? OR region IS NULL) ORDER BY ord`,
);

let exportedFileCount = 0;
let exportedRepresentativeRows = 0;

writeWebJson(
  'countries.json',
  countries.map(({ sources_json: sourcesJson, ...country }) => ({
    ...country,
    sources: JSON.parse(sourcesJson),
    regions: regionsQuery.all(country.code),
  })),
);
exportedFileCount++;

for (const country of countries) {
  if (!SAFE_CODE_PATTERN.test(country.code)) {
    throw new Error(`Unsafe country code: ${country.code}`);
  }
  for (const region of regionsQuery.all(country.code)) {
    if (!SAFE_CODE_PATTERN.test(region.code)) {
      throw new Error(`Unsafe region code: ${region.code}`);
    }
    const regionReps = representativesQuery.all(country.code, region.code);
    writeWebJson(`reps/${country.code}/${region.code}.json`, regionReps);
    exportedFileCount++;
    exportedRepresentativeRows += regionReps.length;
  }
}

const contentBundle = Object.fromEntries(
  database
    .prepare('SELECT key, json FROM content')
    .all()
    .map((row) => [row.key, JSON.parse(row.json)]),
);
writeWebJson('content.json', contentBundle);
exportedFileCount++;

const dataVersion = computeDirectoryVersionHash(webOutputDirectory);
const sharedManifest = {
  format: SCHEMA_VERSION,
  dataVersion,
  generatedAt: new Date().toISOString(),
  countries: countries.map((country) => country.code),
  repCount: database.prepare('SELECT COUNT(*) AS count FROM reps').get().count,
};
writeFileSync(join(webOutputDirectory, 'manifest.json'), JSON.stringify(sharedManifest));

// Build compact read-only SQLite artifact for the Android app.
rmSync(androidOutputDirectory, { recursive: true, force: true });
mkdirSync(androidOutputDirectory, { recursive: true });
const androidDbPath = join(androidOutputDirectory, 'jw-letters.db');
database.exec(`VACUUM INTO '${androidDbPath.replace(/'/g, "''")}'`);
database.close();

const androidDbBytes = readFileSync(androidDbPath);
const androidManifest = {
  ...sharedManifest,
  dbSha256: createHash('sha256').update(androidDbBytes).digest('hex'),
  dbBytes: androidDbBytes.length,
};
writeFileSync(join(androidOutputDirectory, 'manifest.json'), JSON.stringify(androidManifest, null, 2));

console.log(`Exported ${exportedFileCount} web files (${exportedRepresentativeRows} rep rows incl. shared executives), dataVersion ${dataVersion}`);
console.log(`Android DB: ${androidDbPath} (${(androidDbBytes.length / 1048576).toFixed(1)} MB)`);
