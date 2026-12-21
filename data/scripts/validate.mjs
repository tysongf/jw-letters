#!/usr/bin/env node
// Validates representative dataset files against the contract documented in `data/SCHEMA.md`.
// Usage: node data/scripts/validate.mjs data/reps/CA.json [...]
import { readFileSync } from 'node:fs';

const VALID_LEVELS = new Set(['national', 'regional']);
const VALID_CATEGORIES = new Set(['legislator', 'executive']);
const REQUIRED_STRING_FIELDS = [
  'id', 'country', 'level', 'category', 'body', 'role', 'name', 'source', 'retrievedAt',
];
const NULLABLE_FIELDS = [
  'region', 'regionServed', 'givenName', 'familyName', 'gender', 'party',
  'district', 'email', 'phone', 'website', 'contactUrl', 'postalAddress',
];
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function formatPercent(count, total) {
  return total ? Math.round((100 * count) / total) : 0;
}

function validateDatasetFile(filePath) {
  const errors = [];
  const dataset = JSON.parse(readFileSync(filePath, 'utf8'));

  if (!dataset.meta || !dataset.regions || !dataset.reps) {
    errors.push('missing meta/regions/reps');
  }

  const regions = dataset.regions || [];
  const regionCodes = new Set(regions.map((region) => region.code));
  if (regionCodes.size !== regions.length) {
    errors.push('duplicate region codes');
  }
  for (const region of regions) {
    if (!region.code || !region.name || !region.kind) {
      errors.push(`bad region ${JSON.stringify(region)}`);
    }
  }

  const seenIds = new Set();
  const stats = { total: 0, email: 0, phone: 0, web: 0, executive: 0, byRegion: {} };

  for (const rep of dataset.reps || []) {
    stats.total++;
    for (const field of REQUIRED_STRING_FIELDS) {
      if (typeof rep[field] !== 'string' || !rep[field]) {
        errors.push(`${rep.id}: ${field} required string`);
      }
    }
    for (const field of NULLABLE_FIELDS) {
      if (!(field in rep)) {
        errors.push(`${rep.id}: ${field} missing (use null)`);
      }
    }
    if (seenIds.has(rep.id)) {
      errors.push(`duplicate id ${rep.id}`);
    }
    seenIds.add(rep.id);

    if (!VALID_LEVELS.has(rep.level)) errors.push(`${rep.id}: bad level`);
    if (!VALID_CATEGORIES.has(rep.category)) errors.push(`${rep.id}: bad category`);
    if (rep.region && !regionCodes.has(rep.region)) errors.push(`${rep.id}: unknown region ${rep.region}`);
    if (rep.regionServed && !regionCodes.has(rep.regionServed)) {
      errors.push(`${rep.id}: unknown regionServed ${rep.regionServed}`);
    }
    if (rep.email && !EMAIL_PATTERN.test(rep.email)) errors.push(`${rep.id}: bad email ${rep.email}`);
    if (rep.gender && !['F', 'M'].includes(rep.gender)) errors.push(`${rep.id}: bad gender`);

    if (rep.email) stats.email++;
    if (rep.phone) stats.phone++;
    if (rep.website || rep.contactUrl) stats.web++;
    if (rep.category === 'executive') stats.executive++;

    const regionBucket = rep.region || '(all)';
    stats.byRegion[regionBucket] = (stats.byRegion[regionBucket] || 0) + 1;
  }

  if (stats.executive < 2) {
    errors.push('need at least head of government + foreign minister');
  }

  console.log(
    `${filePath}: ${stats.total} reps | email ${formatPercent(stats.email, stats.total)}% | ` +
    `phone ${formatPercent(stats.phone, stats.total)}% | web/contact ${formatPercent(stats.web, stats.total)}% | ` +
    `executives ${stats.executive}`,
  );
  console.log('  by region:', JSON.stringify(stats.byRegion));

  if (errors.length > 0) {
    console.error(`  ${errors.length} problem(s):`);
    for (const error of errors.slice(0, 40)) {
      console.error('   -', error);
    }
    return false;
  }

  console.log('  OK');
  return true;
}

const filePaths = process.argv.slice(2);
const allValid = filePaths.map(validateDatasetFile).every(Boolean);
process.exit(allValid ? 0 : 1);
