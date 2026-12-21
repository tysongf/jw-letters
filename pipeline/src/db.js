// SQLite database schema and connection helper.
// The database holds public reference data only. Nothing about letter writers is ever stored.
import Database from 'better-sqlite3';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const sourceDirectory = dirname(fileURLToPath(import.meta.url));

/** Bump on any breaking change to tables or columns; stored in `PRAGMA user_version`. */
export const SCHEMA_VERSION = 1;

export const DB_PATH = process.env.DB_PATH || resolve(sourceDirectory, '../data/jw-letters.db');

/**
 * Opens the SQLite reference database. Creates parent directories when opening for writing.
 * @param {{ readonly?: boolean }} [options]
 */
export function openDb({ readonly = false } = {}) {
  if (!readonly) {
    mkdirSync(dirname(DB_PATH), { recursive: true });
  }
  return new Database(DB_PATH, { readonly, fileMustExist: readonly });
}

export const SCHEMA = `
CREATE TABLE countries (
  code         TEXT PRIMARY KEY,   -- ISO 3166-1 alpha-2 country code (e.g. CA, US, GB, DE, AU)
  generated_at TEXT NOT NULL,      -- ISO 8601 UTC timestamp of when the dataset was built
  notes        TEXT,               -- Optional coverage notes or known data gaps
  sources_json TEXT NOT NULL       -- JSON array of { name, url, licence } attributions
);

CREATE TABLE regions (
  country TEXT NOT NULL REFERENCES countries(code),
  code    TEXT NOT NULL,
  name    TEXT NOT NULL,
  kind    TEXT NOT NULL,
  PRIMARY KEY (country, code)
);

CREATE TABLE reps (
  id             TEXT PRIMARY KEY,
  country        TEXT NOT NULL REFERENCES countries(code),
  level          TEXT NOT NULL CHECK (level IN ('national', 'regional')),
  category       TEXT NOT NULL CHECK (category IN ('legislator', 'executive')),
  region         TEXT,              -- NULL means shown to every user in that country (executives)
  region_served  TEXT,
  body           TEXT NOT NULL,
  role           TEXT NOT NULL,
  name           TEXT NOT NULL,
  given_name     TEXT,
  family_name    TEXT,
  gender         TEXT CHECK (gender IN ('F', 'M')),
  party          TEXT,
  district       TEXT,
  email          TEXT,
  phone          TEXT,
  website        TEXT,
  contact_url    TEXT,
  postal_address TEXT,
  source         TEXT NOT NULL,
  retrieved_at   TEXT NOT NULL,
  ord            INTEGER NOT NULL   -- Precomputed display order: executives, national, regional, body, name
);

CREATE INDEX reps_country_region ON reps(country, region, ord);

CREATE TABLE meta (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE content (              -- Serialized JSON for concern facts and letter templates
  key  TEXT PRIMARY KEY,
  json TEXT NOT NULL
);
`;
