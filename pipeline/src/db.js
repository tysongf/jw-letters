import Database from 'better-sqlite3';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
export const SCHEMA_VERSION = 1; // bump on any breaking change to tables/columns; stored in PRAGMA user_version
export const DB_PATH = process.env.DB_PATH || resolve(here, '../data/jw-letters.db');

export function openDb({ readonly = false } = {}) {
  if (!readonly) mkdirSync(dirname(DB_PATH), { recursive: true });
  return new Database(DB_PATH, { readonly, fileMustExist: readonly });
}

// Reference data only. Nothing about the people who write letters is ever stored.
export const SCHEMA = `
CREATE TABLE countries (
  code         TEXT PRIMARY KEY,   -- ISO 3166-1 alpha-2
  generated_at TEXT NOT NULL,
  notes        TEXT,
  sources_json TEXT NOT NULL
);
CREATE TABLE regions (
  country TEXT NOT NULL REFERENCES countries(code),
  code    TEXT NOT NULL,
  name    TEXT NOT NULL,
  kind    TEXT NOT NULL,
  PRIMARY KEY (country, code)
);
CREATE TABLE reps (
  id            TEXT PRIMARY KEY,
  country       TEXT NOT NULL REFERENCES countries(code),
  level         TEXT NOT NULL CHECK (level IN ('national','regional')),
  category      TEXT NOT NULL CHECK (category IN ('legislator','executive')),
  region        TEXT,              -- NULL => shown to every user in the country
  region_served TEXT,
  body          TEXT NOT NULL,
  role          TEXT NOT NULL,
  name          TEXT NOT NULL,
  given_name    TEXT,
  family_name   TEXT,
  gender        TEXT CHECK (gender IN ('F','M')),
  party         TEXT,
  district      TEXT,
  email         TEXT,
  phone         TEXT,
  website       TEXT,
  contact_url   TEXT,
  postal_address TEXT,
  source        TEXT NOT NULL,
  retrieved_at  TEXT NOT NULL,
  ord           INTEGER NOT NULL   -- display order within the country: executives, national, regional, then body and name
);
CREATE INDEX reps_country_region ON reps(country, region, ord);
CREATE TABLE meta (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
CREATE TABLE content (            -- letter templates and concern texts, as JSON
  key  TEXT PRIMARY KEY,
  json TEXT NOT NULL
);
`;
