// Rebuilds the SQLite database from /data. Safe to re-run: it recreates the file.
import { readFileSync, readdirSync, rmSync, existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openDb, DB_PATH, SCHEMA, SCHEMA_VERSION } from './db.js';

const here = dirname(fileURLToPath(import.meta.url));
const dataDir = resolve(here, '../../data');
const read = (p) => JSON.parse(readFileSync(resolve(dataDir, p), 'utf8'));

for (const suffix of ['', '-wal', '-shm', '-journal']) {
  if (existsSync(DB_PATH + suffix)) rmSync(DB_PATH + suffix);
}
const db = openDb();
db.exec(SCHEMA);

const insCountry = db.prepare('INSERT INTO countries VALUES (@code,@generated_at,@notes,@sources_json)');
const insRegion = db.prepare('INSERT INTO regions VALUES (@country,@code,@name,@kind)');
const insRep = db.prepare(`INSERT INTO reps VALUES (@id,@country,@level,@category,@region,@region_served,@body,@role,
  @name,@given_name,@family_name,@gender,@party,@district,@email,@phone,@website,@contact_url,@postal_address,@source,@retrieved_at,@ord)`);
const insContent = db.prepare('INSERT INTO content VALUES (?,?)');

let total = 0;
const files = readdirSync(resolve(dataDir, 'reps')).filter((f) => /^[A-Z]{2}\.json$/.test(f)).sort();
db.transaction(() => {
  for (const f of files) {
    const d = read(`reps/${f}`);
    const code = d.meta.country;
    insCountry.run({
      code,
      generated_at: d.meta.generatedAt,
      notes: d.meta.notes ?? null,
      sources_json: JSON.stringify(d.meta.sources ?? []),
    });
    for (const r of d.regions) insRegion.run({ country: code, ...r });
    const collator = new Intl.Collator('en');
    const rank = (r) => [r.category === 'executive' ? 0 : 1, r.level === 'national' ? 0 : 1];
    const sorted = [...d.reps].sort((a, b) =>
      rank(a)[0] - rank(b)[0] || rank(a)[1] - rank(b)[1] || collator.compare(a.body, b.body) ||
      collator.compare(a.familyName || a.name, b.familyName || b.name) || collator.compare(a.name, b.name) ||
      collator.compare(a.id, b.id));
    sorted.forEach((r, ord) => {
      insRep.run({
        id: r.id, country: r.country, level: r.level, category: r.category,
        region: r.region, region_served: r.regionServed, body: r.body, role: r.role, name: r.name,
        given_name: r.givenName, family_name: r.familyName, gender: r.gender, party: r.party,
        district: r.district, email: r.email, phone: r.phone, website: r.website,
        contact_url: r.contactUrl, postal_address: r.postalAddress, source: r.source,
        retrieved_at: r.retrievedAt, ord,
      });
      total++;
    });
    console.log(`  ${code}: ${d.regions.length} regions, ${d.reps.length} reps`);
  }
  insContent.run('concerns', JSON.stringify(read('concerns.json')));
  insContent.run('templates', JSON.stringify(read('letter-templates.json')));
  db.prepare('INSERT INTO meta VALUES (?,?)').run('schemaVersion', String(SCHEMA_VERSION));
  db.prepare('INSERT INTO meta VALUES (?,?)').run('builtAt', new Date().toISOString());
})();
db.pragma(`user_version = ${SCHEMA_VERSION}`);
db.close();
console.log(`Seeded ${files.length} countries, ${total} representatives -> ${DB_PATH}`);
if (!files.length) console.warn('No data/reps/<CC>.json files found yet.');
