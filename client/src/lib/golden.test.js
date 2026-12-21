import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { generate } from '../../scripts/golden.mjs';

function readGoldenFile(fileName) {
  return JSON.parse(readFileSync(new URL(`../../../data/golden/${fileName}`, import.meta.url), 'utf8'));
}

test('golden vectors are up to date (run `npm run golden -w client` after changing letter text or logic)', () => {
  const generated = generate();
  assert.deepEqual(readGoldenFile('letters.json'), generated.letters);
  assert.deepEqual(readGoldenFile('detection.json'), generated.detection);
});
