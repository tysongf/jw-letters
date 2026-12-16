# Letters for Religious Freedom

A small full-stack tool that helps people write a short, respectful letter to their elected representatives about Jehovah's Witnesses imprisoned for their faith or conscience.

- **Data pipeline:** Node.js and SQLite (better-sqlite3). `data/*.json` is seeded into SQLite, which is the single source of truth, then exported to static JSON for the web and a SQLite file for the native Android app.
- **Web app:** Vue 3, Vite, vue-i18n, jsPDF. English, French, German, Spanish. Fully static: no server logic at runtime.
- **Plain JavaScript** (no TypeScript), npm workspaces (`pipeline`, `client`).

## Run it

```bash
npm install
npm run dev          # builds the data, then Vite on :5173
npm run build        # builds the data, then client/dist (deploy it to any static host)
npm test             # pipeline artifact tests + client unit tests
npm run test:e2e     # builds, then browser tests (privacy, WCAG 2.1 AA via axe, keyboard, print, mobile) under the real CSP
```

Deploy `client/dist` to any static host. `client/public/_headers` holds the CSP and cache rules (Netlify and Cloudflare Pages read it as is; translate it for nginx). Turn off access logs at the host.

## Privacy design (a hard requirement)

Witnesses in some countries face real risk, so the app is built to hold nothing about its users.

- There is **no application server at runtime**: no write endpoints, no cookies, no sessions, no analytics. SQLite holds reference data only, and a test asserts the database has no tables that could hold user data.
- The user's name, email, phone and the letter text exist **only in the browser**. The PDF is generated client-side (jsPDF), and `mailto:` / clipboard / social share are browser actions.
- Social share buttons share a **link to the tool**, never the letter.
- Language and country are suggested from `navigator.languages` and the browser timezone. There is no IP geolocation and no third-party request. Region is always chosen by the user.
- There is no newsletter (removed from scope on purpose).
- Deploy behind TLS and turn off access logs at the reverse proxy.

## How it works

1. User picks language, country, region (language/country prefilled from the browser).
2. User picks the **country of concern** (Russia, Crimea, Eritrea, Singapore, Ukraine).
3. The list of representatives for that country and region is shown: government executives (head of government, foreign minister) first, then national and regional legislators. Multi-select, with search.
4. User enters name (required), email and phone (optional).
5. The letter is assembled in the browser from `data/letter-templates.json` plus the facts in `data/concerns.json`, then exported as: PDF (one page per recipient), `mailto:` link per recipient, copy to clipboard, or a link to the recipient's contact form when no email is published.

## Layout

```
data/
  concerns.json            facts, counts, legal citation, ask, sources per country of concern (4 languages)
  letter-templates.json    the basic letter skeleton per language (edit this to improve efficacy)
  reps/<CC>.json           generated representative datasets (CA US GB DE AU)
  scripts/build-<cc>.mjs   re-runnable builders that regenerate reps/<CC>.json from open data
  scripts/validate.mjs     checks a dataset against SCHEMA.md and prints coverage
  golden/                  reference letters and detection outputs for porting to other platforms
  SCHEMA.md                the dataset contract
pipeline/src/              db.js (schema) seed.js (JSON -> SQLite) export.js (SQLite -> web JSON + Android db)
client/src/                App.vue, lib/{letter,pdf,detect,share,api}.js, locales/*.json
client/public/_headers     CSP and cache headers for static hosts
e2e/                       browser tests (serve dist with the real headers)
docs/ANDROID.md            how the native Android app consumes the same data
scripts/i18n-export.mjs    writes dist/i18n-review.csv for native-speaker reviewers
```

## Maintaining the data

- **Representatives change.** Re-run a builder (`node data/scripts/build-ca.mjs`), then `npm run data:validate`, then `npm run build:data`. Dates retrieved are shown to users.
- **Counts of imprisoned people** live in `data/concerns.json` (`counts`, `asOf`). They are mostly self-reported on jw.org and change often. Update them on a schedule. If letter text changes, run `npm run golden -w client` (a test fails when the golden files are stale). Russia and Eritrea are corroborated by USCIRF's 2026 annual report (approximately 190 in Russia in 2025 under all forms of detention or forced labour; 64 detained in Eritrea). Ukraine, Singapore and Crimea currently rest on jw.org alone.
- **Adding a country** needs a builder that emits the `SCHEMA.md` format. Nothing else changes.
- **Adding a language** needs `client/src/locales/<l>.json`, a block in `letter-templates.json`, and the four text fields per concern in `concerns.json`. Add the code to `LANGS` in `client/src/lib/letter.js`.

## Known limits and things to verify before launch

- **Translations (FR, DE, ES) were written by an AI and need native-speaker review**, especially the formal register and the legal sentences. `npm run i18n:export` writes a side-by-side CSV for reviewers.
- The About text states the tool is independent and not affiliated with any government, political party or religious organisation. Keep it true if that ever changes.
- **Legal citations are unverified against primary sources:** ICCPR Article 18, UDHR Article 18, UN Human Rights Committee General Comment No. 22 paragraph 11, and the statements that Russia, Eritrea and Ukraine are ICCPR parties. They are standard, but confirm them before wider distribution.
- Crimea is described as "under Russian control" (following USCIRF's "Russian-occupied Crimea"). Decide whether that wording suits your audience.
- Members of the US Congress publish contact forms, not emails; most German MPs likewise. The UI then links to the form and offers copy-to-clipboard.
- Gaps in the data: Australian federal members and senators have no contact details (aph.gov.au blocks automated access; ingest official files you download by hand), nine German Landtage have names only, and Yukon legislators are missing. See `meta.notes` in each `data/reps/<CC>.json`.
- Very long `mailto:` links can be truncated by some desktop email clients; copy-to-clipboard is the fallback.
- Regions are coarse (a Canadian province, a US state). Representatives within the region are chosen by the user from a searchable list. Postal-code lookup is a natural next step.
- Letters are intentionally basic (as scoped). Efficacy work goes in `data/letter-templates.json` and `data/concerns.json`.

## Icons and flags

Icons are inline SVG (`client/src/components/Icon.vue`), decorative and always paired with text. Country and language options carry a flag emoji before the name; the name is always there too, so nothing depends on the flag rendering (Windows shows letters instead of emoji flags).
