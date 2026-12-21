// Rebuilds the SQLite reference database from the JSON files in `/data`.
// Safe to run repeatedly: deletes any previous database file before seeding.
import { existsSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DB_PATH, SCHEMA, SCHEMA_VERSION, openDb } from './db.js';

const sourceDirectory = dirname(fileURLToPath(import.meta.url));
const dataDirectory = resolve(sourceDirectory, '../../data');
const collator = new Intl.Collator('en');

function readJsonFile(relativePath) {
  return JSON.parse(readFileSync(resolve(dataDirectory, relativePath), 'utf8'));
}

function removeExistingDatabaseFiles() {
  for (const suffix of ['', '-wal', '-shm', '-journal']) {
    const filePath = DB_PATH + suffix;
    if (existsSync(filePath)) {
      rmSync(filePath);
    }
  }
}

/**
 * Computes sort priority so executives appear first, then national legislators, then regional legislators.
 * Within each group, representatives are ordered by legislative body, family name, full name, and ID.
 */
function sortRepresentativesForDisplay(representatives) {
  const categoryRank = (rep) => (rep.category === 'executive' ? 0 : 1);
  const levelRank = (rep) => (rep.level === 'national' ? 0 : 1);

  return [...representatives].sort(
    (a, b) =>
      categoryRank(a) - categoryRank(b) ||
      levelRank(a) - levelRank(b) ||
      collator.compare(a.body, b.body) ||
      collator.compare(a.familyName || a.name, b.familyName || b.name) ||
      collator.compare(a.name, b.name) ||
      collator.compare(a.id, b.id),
  );
}

removeExistingDatabaseFiles();
const database = openDb();
database.exec(SCHEMA);

const insertCountry = database.prepare(
  'INSERT INTO countries VALUES (@code, @generated_at, @notes, @sources_json)',
);
const insertRegion = database.prepare(
  'INSERT INTO regions VALUES (@country, @code, @name, @kind)',
);
const insertRepresentative = database.prepare(`
  INSERT INTO reps VALUES (
    @id, @country, @level, @category, @region, @region_served, @body, @role,
    @name, @given_name, @family_name, @gender, @party, @district, @email,
    @phone, @website, @contact_url, @postal_address, @source, @retrieved_at, @ord
  )
`);
const insertContent = database.prepare('INSERT INTO content VALUES (?, ?)');
const insertMetadata = database.prepare('INSERT INTO meta VALUES (?, ?)');

const datasetFiles = readdirSync(resolve(dataDirectory, 'reps'))
  .filter((fileName) => /^[A-Z]{2}\.json$/.test(fileName))
  .sort();

let totalRepresentatives = 0;

database.transaction(() => {
  for (const fileName of datasetFiles) {
    const dataset = readJsonFile(`reps/${fileName}`);
    const countryCode = dataset.meta.country;

    insertCountry.run({
      code: countryCode,
      generated_at: dataset.meta.generatedAt,
      notes: dataset.meta.notes ?? null,
      sources_json: JSON.stringify(dataset.meta.sources ?? []),
    });

    for (const region of dataset.regions) {
      insertRegion.run({ country: countryCode, ...region });
    }

    const orderedReps = sortRepresentativesForDisplay(dataset.reps);
    orderedReps.forEach((rep, displayOrder) => {
      insertRepresentative.run({
        id: rep.id,
        country: rep.country,
        level: rep.level,
        category: rep.category,
        region: rep.region,
        region_served: rep.regionServed,
        body: rep.body,
        role: rep.role,
        name: rep.name,
        given_name: rep.givenName,
        family_name: rep.familyName,
        gender: rep.gender,
        party: rep.party,
        district: rep.district,
        email: rep.email,
        phone: rep.phone,
        website: rep.website,
        contact_url: rep.contactUrl,
        postal_address: rep.postalAddress,
        source: rep.source,
        retrieved_at: rep.retrievedAt,
        ord: displayOrder,
      });
      totalRepresentatives++;
    });

    console.log(`  ${countryCode}: ${dataset.regions.length} regions, ${dataset.reps.length} reps`);
  }

  insertContent.run('concerns', JSON.stringify(readJsonFile('concerns.json')));
  insertContent.run('templates', JSON.stringify(readJsonFile('letter-templates.json')));
  insertMetadata.run('schemaVersion', String(SCHEMA_VERSION));
  insertMetadata.run('builtAt', new Date().toISOString());
})();

database.pragma(`user_version = ${SCHEMA_VERSION}`);
database.close();

console.log(`Seeded ${datasetFiles.length} countries, ${totalRepresentatives} representatives -> ${DB_PATH}`);
if (datasetFiles.length === 0) {
  console.warn('No data/reps/<CC>.json files found yet.');
}
