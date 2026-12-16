import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  STORAGE_KEY,
  makeSavedId,
  loadSavedLetters,
  saveLetter,
  deleteSavedLetter,
  clearSavedLetters,
} from './storage.js';

function mockStorage(initial = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (k) => (data.has(k) ? data.get(k) : null),
    setItem: (k, v) => { data.set(k, String(v)); },
    removeItem: (k) => { data.delete(k); },
  };
}

const sample = (id, name = 'Rep Name') => ({
  id,
  savedAt: '2026-12-16T00:00:00.000Z',
  lang: 'en',
  country: 'US',
  concernCode: 'RU',
  concernName: 'Russia',
  rep: { id: id.split(':')[0], name, role: 'Senator', body: 'Senate', email: 'rep@example.org', contactUrl: null, website: null, postalAddress: null },
  letter: { subject: 'Subject', greeting: 'Dear Rep', paragraphs: ['Body'], closing: 'Sincerely,', signature: ['Sender'], sources: [], sourcesLabel: 'Sources', text: 'Full text' },
});

test('makeSavedId builds deterministic composite key', () => {
  assert.equal(makeSavedId({ id: 'rep-1' }, 'RU', 'fr'), 'rep-1:RU:fr');
});

test('loadSavedLetters handles empty, corrupt, and valid storage', () => {
  assert.deepEqual(loadSavedLetters(mockStorage()), []);
  assert.deepEqual(loadSavedLetters(mockStorage({ [STORAGE_KEY]: '{not-json' })), []);
  assert.deepEqual(loadSavedLetters(mockStorage({ [STORAGE_KEY]: JSON.stringify({ bad: true }) })), []);

  const entry = sample('r1:RU:en');
  assert.deepEqual(loadSavedLetters(mockStorage({ [STORAGE_KEY]: JSON.stringify([entry, { bad: true }]) })), [entry]);
});

test('saveLetter upserts newest first, deleteSavedLetter removes one, clearSavedLetters clears all', () => {
  const store = mockStorage();
  const first = sample('r1:RU:en', 'First');
  const second = sample('r2:RU:en', 'Second');
  const updatedFirst = sample('r1:RU:en', 'First Updated');

  let list = saveLetter([], first, store);
  list = saveLetter(list, second, store);
  assert.deepEqual(list.map((x) => x.id), ['r2:RU:en', 'r1:RU:en']);

  list = saveLetter(list, updatedFirst, store);
  assert.deepEqual(list.map((x) => x.id), ['r1:RU:en', 'r2:RU:en']);
  assert.equal(list[0].rep.name, 'First Updated');
  assert.deepEqual(loadSavedLetters(store), list);

  list = deleteSavedLetter(list, 'r2:RU:en', store);
  assert.deepEqual(list.map((x) => x.id), ['r1:RU:en']);
  assert.deepEqual(loadSavedLetters(store), list);

  list = clearSavedLetters(store);
  assert.deepEqual(list, []);
  assert.equal(store.getItem(STORAGE_KEY), null);
  assert.deepEqual(loadSavedLetters(store), []);
});

