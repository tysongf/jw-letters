export const STORAGE_KEY = 'jw-letters:saved:v1';

export const makeSavedId = (rep, concernCode, lang) => `${rep.id}:${concernCode}:${lang}`;

function getStore(store) {
  try {
    return store ?? globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

export function loadSavedLetters(store) {
  const s = getStore(store);
  if (!s) return [];
  try {
    const raw = s.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((item) => item && typeof item.id === 'string' && item.letter && item.rep) : [];
  } catch {
    return [];
  }
}

function writeSavedLetters(list, store) {
  const s = getStore(store);
  if (!s) return list;
  try {
    s.setItem(STORAGE_KEY, JSON.stringify(list));
  } catch {
    // Ignore quota or storage errors; return in-memory list.
  }
  return list;
}

export function saveLetter(list, entry, store) {
  const next = [entry, ...list.filter((item) => item.id !== entry.id)];
  return writeSavedLetters(next, store);
}

export function deleteSavedLetter(list, id, store) {
  const next = list.filter((item) => item.id !== id);
  return writeSavedLetters(next, store);
}

export function clearSavedLetters(store) {
  const s = getStore(store);
  if (s) {
    try {
      s.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage errors.
    }
  }
  return [];
}

