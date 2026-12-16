import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { generate } from '../../scripts/golden.mjs';

const read = (f) => JSON.parse(readFileSync(new URL(`../../../data/golden/${f}`, import.meta.url), 'utf8'));

test('golden vectors are up to date (run `npm run golden -w client` after changing letter text or logic)', () => {
  const g = generate();
  assert.deepEqual(read('letters.json'), g.letters);
  assert.deepEqual(read('detection.json'), g.detection);
});
