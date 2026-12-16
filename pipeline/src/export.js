// SQLite (single source of truth) -> artifacts:
//   client/public/data/v1/   static JSON the web app fetches (per-region rep files keep downloads small)
//   dist/android/            jw-letters.db (VACUUMed copy, PRAGMA user_version) + manifest.json for the native app
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, rmSync, writeFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { dirname, resolve, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openDb, DB_PATH, SCHEMA_VERSION } from './db.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const webDir = join(root, 'client/public/data/v1');
const androidDir = join(root, 'dist/android');
const SAFE = /^[A-Za-z0-9-]+$/;

const COLS = `id, country, level, category, region, region_served AS regionServed, body, role, name,
  given_name AS givenName, family_name AS familyName, gender, party, district, email, phone, website,
  contact_url AS contactUrl, postal_address AS postalAddress, source, retrieved_at AS retrievedAt`;

const db = openDb({ readonly: true });
rmSync(webDir, { recursive: true, force: true });
mkdirSync(webDir, { recursive: true });
const write = (rel, data) => {
  const f = join(webDir, rel);
  mkdirSync(dirname(f), { recursive: true });
  writeFileSync(f, JSON.stringify(data));
};

const countries = db.prepare('SELECT code, generated_at AS generatedAt, notes, sources_json FROM countries ORDER BY code').all();
const regionsQ = db.prepare('SELECT code, name, kind FROM regions WHERE country = ? ORDER BY name');
const repsQ = db.prepare(`SELECT ${COLS} FROM reps WHERE country = ? AND (region = ? OR region IS NULL) ORDER BY ord`);
let files = 0, repCount = 0;

write('countries.json', countries.map(({ sources_json, ...c }) => ({ ...c, sources: JSON.parse(sources_json), regions: regionsQ.all(c.code) })));
files++;
for (const c of countries) {
  if (!SAFE.test(c.code)) throw new Error(`unsafe country code ${c.code}`);
  for (const r of regionsQ.all(c.code)) {
    if (!SAFE.test(r.code)) throw new Error(`unsafe region code ${r.code}`);
    const reps = repsQ.all(c.code, r.code);
    write(`reps/${c.code}/${r.code}.json`, reps);
    files++; repCount += reps.length;
  }
}
const content = Object.fromEntries(db.prepare('SELECT key, json FROM content').all().map((r) => [r.key, JSON.parse(r.json)]));
write('content.json', content);
files++;

// dataVersion = hash of every exported file, so caches invalidate exactly when data changes.
const walk = (d) => readdirSync(d).flatMap((n) => (statSync(join(d, n)).isDirectory() ? walk(join(d, n)) : [join(d, n)]));
const h = createHash('sha256');
for (const f of walk(webDir).sort()) h.update(relative(webDir, f)).update(readFileSync(f));
const dataVersion = h.digest('hex').slice(0, 12);
const manifest = {
  format: SCHEMA_VERSION,
  dataVersion,
  generatedAt: new Date().toISOString(),
  countries: countries.map((c) => c.code),
  repCount: db.prepare('SELECT COUNT(*) n FROM reps').get().n,
};
writeFileSync(join(webDir, 'manifest.json'), JSON.stringify(manifest));

// Android artifact: a compact, read-only copy of the database.
rmSync(androidDir, { recursive: true, force: true });
mkdirSync(androidDir, { recursive: true });
const out = join(androidDir, 'jw-letters.db');
db.exec(`VACUUM INTO '${out.replace(/'/g, "''")}'`);
db.close();
const dbBytes = readFileSync(out);
writeFileSync(join(androidDir, 'manifest.json'), JSON.stringify({
  ...manifest, dbSha256: createHash('sha256').update(dbBytes).digest('hex'), dbBytes: dbBytes.length,
}, null, 2));
console.log(`Exported ${files} web files (${repCount} rep rows incl. shared executives), dataVersion ${dataVersion}`);
console.log(`Android DB: ${out} (${(dbBytes.length / 1048576).toFixed(1)} MB)`);
