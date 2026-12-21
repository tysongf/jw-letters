# Contributing

Thank you for helping maintain **Letters for Religious Freedom**. This guide covers the conventions that keep the codebase approachable, consistent, and safe for users.

## Core principles

1. **Readability over cleverness.** The codebase is intentionally written in plain JavaScript (with JSDoc annotations) and straightforward Kotlin so new maintainers can understand any file in a few minutes. Do not introduce TypeScript, extra build frameworks, or unnecessary abstractions.
2. **Privacy is non-negotiable.** Never add analytics, tracking pixels, cookies, write endpoints, third-party runtime requests, local storage (`localStorage`, `sessionStorage`, `IndexedDB`), or Android `INTERNET` permission.
3. **Keep web and Android in sync.** Letter text and country/language detection must match byte for byte between JavaScript and Kotlin via `data/golden/`.

## Vue component conventions

- **Always place `<template>` before `<script setup>`** in every `.vue` file.
- Keep components focused and modular (each wizard step lives in its own file under `client/src/components/`).
- Use clear, full English variable, prop, and handler names (for example, `selectedRepresentative` instead of `selRep`, `filteredRepresentatives` instead of `fReps`).
- Keep styles cleanly formatted, multi-line, and section-commented in `client/src/style.css` using `--color-*` custom properties.

## JavaScript & Kotlin conventions

- Add concise JSDoc comments on exported JavaScript functions and KDoc comments on Kotlin classes/helpers.
- Prefer pure functions in `client/src/lib/` and `android/.../domain/` so they stay easy to test.
- When changing letter wording or detection logic:
  1. Edit `client/src/lib/letter.js` or `client/src/lib/detect.js` first.
  2. Regenerate the golden vectors: `npm run golden -w client`.
  3. Update `android/app/src/main/java/app/letters/writer/domain/LetterBuilder.kt` or `Detect.kt` to match.
  4. Verify both `npm test` and `./gradlew testDebugUnitTest` pass.

## Translations (i18n) rules

- All four locale files (`client/src/locales/{en,fr,de,es}.json`) must contain the exact same keys and `{placeholder}` names (`i18n.test.js` enforces this).
- **No em dashes (`\u2014`)** anywhere in `client/src/locales/*.json`, `client/*.html`, or `client/src/pages/*.js`. Use commas, colons, periods, or parentheses instead (`i18n.test.js` enforces this).
- Never edit `android/app/src/main/res/values*/strings.xml` directly. After changing any locale JSON file, run:

  ```bash
  npm run android:strings
  ```

- To produce a spreadsheet for native-speaker reviewers, run `npm run i18n:export`.

## Hard privacy & schema invariants

Tests will fail if any of these are broken:

- SQLite output contains **only** these 5 tables: `content`, `countries`, `meta`, `regions`, `reps`.
- `client/public/_headers` retains strict CSP (`script-src 'self'`, `style-src 'self'`, `form-action 'none'`, `Referrer-Policy: no-referrer`).
- Android manifest declares **no `INTERNET` permission** and keeps `allowBackup="false"`.
- No personal server hosts, IPs, SSH key paths, or keystores are ever committed to git (use `.env.deploy` and `android/keystore.properties`, both gitignored).

## Pull request verification checklist

Run these commands before opening a PR or releasing:

```bash
npm run android:strings
npm run data:validate
npm test
npm run test:e2e
cd android && ./gradlew testDebugUnitTest assembleDebug
```

