#!/usr/bin/env node
// Usage: node data/scripts/validate.mjs data/reps/CA.json [...]
import { readFileSync } from 'node:fs';

const LEVELS = new Set(['national', 'regional']);
const CATS = new Set(['legislator', 'executive']);
const STR = ['id', 'country', 'level', 'category', 'body', 'role', 'name', 'source', 'retrievedAt'];
const NULLABLE = ['region', 'regionServed', 'givenName', 'familyName', 'gender', 'party', 'district',
  'email', 'phone', 'website', 'contactUrl', 'postalAddress'];
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

let failed = false;
for (const file of process.argv.slice(2)) {
  const errs = [];
  const d = JSON.parse(readFileSync(file, 'utf8'));
  if (!d.meta || !d.regions || !d.reps) errs.push('missing meta/regions/reps');
  const regionCodes = new Set((d.regions || []).map((r) => r.code));
  if (regionCodes.size !== (d.regions || []).length) errs.push('duplicate region codes');
  for (const r of d.regions || []) {
    if (!r.code || !r.name || !r.kind) errs.push(`bad region ${JSON.stringify(r)}`);
  }
  const ids = new Set();
  const stats = { total: 0, email: 0, phone: 0, web: 0, executive: 0, byRegion: {} };
  for (const r of d.reps || []) {
    stats.total++;
    for (const k of STR) if (typeof r[k] !== 'string' || !r[k]) errs.push(`${r.id}: ${k} required string`);
    for (const k of NULLABLE) if (!(k in r)) errs.push(`${r.id}: ${k} missing (use null)`);
    if (ids.has(r.id)) errs.push(`duplicate id ${r.id}`);
    ids.add(r.id);
    if (!LEVELS.has(r.level)) errs.push(`${r.id}: bad level`);
    if (!CATS.has(r.category)) errs.push(`${r.id}: bad category`);
    if (r.region && !regionCodes.has(r.region)) errs.push(`${r.id}: unknown region ${r.region}`);
    if (r.regionServed && !regionCodes.has(r.regionServed)) errs.push(`${r.id}: unknown regionServed ${r.regionServed}`);
    if (r.email && !EMAIL.test(r.email)) errs.push(`${r.id}: bad email ${r.email}`);
    if (r.gender && !['F', 'M'].includes(r.gender)) errs.push(`${r.id}: bad gender`);
    if (r.email) stats.email++;
    if (r.phone) stats.phone++;
    if (r.website || r.contactUrl) stats.web++;
    if (r.category === 'executive') stats.executive++;
    const k = r.region || '(all)';
    stats.byRegion[k] = (stats.byRegion[k] || 0) + 1;
  }
  if (stats.executive < 2) errs.push('need at least head of government + foreign minister');
  const pct = (n) => (stats.total ? Math.round((100 * n) / stats.total) : 0);
  console.log(`${file}: ${stats.total} reps | email ${pct(stats.email)}% | phone ${pct(stats.phone)}% | web/contact ${pct(stats.web)}% | executives ${stats.executive}`);
  console.log('  by region:', JSON.stringify(stats.byRegion));
  if (errs.length) {
    failed = true;
    console.error(`  ${errs.length} problem(s):`);
    for (const e of errs.slice(0, 40)) console.error('   -', e);
  } else console.log('  OK');
}
process.exit(failed ? 1 : 0);
