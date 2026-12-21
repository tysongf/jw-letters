# Letters for Religious Freedom

**[Write a letter at jwletters.com &rarr;](https://jwletters.com)**

A privacy-first web and Android tool that helps people write a short, respectful letter to an elected representative about Jehovah's Witnesses imprisoned for their faith or conscience.

Licensed under the [MIT License](LICENSE). Any organization is welcome to fork, maintain, self-host, or adopt this project directly.

## What it does

A 5-step single-recipient wizard guides the writer from start to finish:

1. **Choose location:** language (`en`, `fr`, `de`, `es`), country (`CA`, `US`, `GB`, `DE`, `AU`), and region. Language and country are suggested from browser/device settings only; region is always chosen manually.
2. **Choose a country of concern:** Russia, Crimea, Eritrea, Singapore, or Ukraine.
3. **Choose one representative:** searchable, responsive list grouped with government executives first, then national and regional legislators.
4. **Add sender details:** name (required), email and phone (optional).
5. **Review and send:** view the finished formal letter, download a PDF (web), open a prefilled `mailto:` link, copy to clipboard, or open the representative's official contact form. Click **Write another letter** to loop back to Step 3 and address another representative without retyping your details.

## Privacy guarantee

This tool is built so it holds nothing about its users:

- **Zero runtime backend:** no server logic, no write endpoints, no cookies, no sessions, no analytics, and no newsletter.
- **Zero local storage:** nothing the user types is saved to `localStorage`, `sessionStorage`, `IndexedDB`, or Android disk storage. All form state lives strictly in memory.
- **Read-only reference database:** SQLite contains only 5 public reference tables (`countries`, `regions`, `reps`, `content`, `meta`). Automated tests enforce this invariant.
- **No `INTERNET` permission on Android:** the app ships with `allowBackup="false"`, `FLAG_SECURE`, and stores its read-only database copy in `noBackupFilesDir`.
- **Share the tool, never the letter:** social share buttons share only the public site URL.
- **Strict security headers:** `client/public/_headers` enforces `script-src 'self'`, `style-src 'self'`, `form-action 'none'`, and `Referrer-Policy: no-referrer`.

## Tech stack

- **Data pipeline (`pipeline/`):** Node.js and SQLite (`better-sqlite3`). Converts `data/*.json` into static JSON for the web and a read-only SQLite file for Android.
- **Web app (`client/`):** Vue 3 (`<template>` before `<script setup>`), Vite, `vue-i18n`, `jsPDF`. Plain JavaScript with JSDoc annotations (no TypeScript).
- **Android app (`android/`):** Kotlin + Jetpack Compose (`com.jwletters.app`), Material 3 light/dark theme, Gradle 8.11.1 wrapper, no network libraries.
- **Central config (`project.config.json`):** Single source of truth for `siteUrl`, `repoUrl`, and `androidPackageId`.

## Quick start

```bash
npm install
npm run dev            # Builds reference data, then starts Vite on http://localhost:5173
npm run build          # Builds reference data, then client/dist (deploy to any static host)
npm run data:validate  # Validates data/reps/*.json against data/SCHEMA.md
npm test               # Runs pipeline artifact tests and client unit tests
npm run test:e2e       # Runs Playwright browser tests (privacy, WCAG 2.1 AA, keyboard, print, mobile)
```

For Android builds and signing, see [android/README.md](android/README.md).

## Documentation

| Document | Audience & purpose |
| --- | --- |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | System diagram, data flow, and complete directory map |
| [docs/HANDOVER.md](docs/HANDOVER.md) | Step-by-step playbook for an organization taking over this repo |
| [CONTRIBUTING.md](CONTRIBUTING.md) | Code conventions, i18n rules, privacy invariants, and PR checklist |
| [android/README.md](android/README.md) | Building, testing, signing, and publishing the Android app |
| [data/SCHEMA.md](data/SCHEMA.md) | Dataset contract for representative JSON files |
| [LICENSE](LICENSE) | MIT License |

## Known items to verify before wider distribution

- **Translations (FR, DE, ES):** draft translations need native-speaker review, especially formal register and legal citations. Run `npm run i18n:export` to generate a review CSV.
- **About independence statement:** states the tool is independent and not affiliated with any government, political party, or religious organization. Update it if an organization adopts the tool directly (see [docs/HANDOVER.md](docs/HANDOVER.md)).
- **Legal citations:** confirm ICCPR Article 18, UDHR Article 18, UN Human Rights Committee General Comment No. 22 paragraph 11, and treaty party statuses against primary sources.
- **Prisoner counts:** live in `data/concerns.json` (`counts`, `asOf`) and change regularly. Update on a schedule and regenerate golden test vectors (`npm run golden -w client`).
- **Crimea wording:** currently described as "under Russian control" (following USCIRF). Adjust if needed for your audience.
- **Representative contact gaps:** US Congress and most German MPs publish contact forms instead of email addresses; Australian federal legislators currently lack contact details (`aph.gov.au` blocks automated access); nine German Landtage have names only; Yukon legislators are missing. See `meta.notes` in each `data/reps/<CC>.json`.
- **Very long `mailto:` URLs:** some desktop email clients truncate long bodies; copy-to-clipboard and PDF download are always available as fallbacks.
