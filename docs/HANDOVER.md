# Organization Handover Playbook

This document walks an organization through taking ownership of **Letters for Religious Freedom**, rebranding or updating configuration, maintaining data and translations, hosting the web app, and publishing the Android app.

## 1. Update central project settings

Edit [project.config.json](../project.config.json) at the repository root:

```json
{
  "siteUrl": "https://your-organization-domain.org",
  "repoUrl": "https://github.com/your-org/jw-letters",
  "androidPackageId": "org.yourorg.letters"
}
```

Both the web app (`client/src/config.js`) and Android app (`android/app/build.gradle.kts`) read from this file automatically.

## 2. Review the independence & legal copy

If your organization adopts this tool officially (rather than operating it as an independent volunteer project), update:

- The **About / independence** string (`aboutIndependent`) in all four locale files under `client/src/locales/{en,fr,de,es}.json`.
- Legal/contact details in `client/src/pages/` (`privacy.js`, `terms.js`, `support.js`, `sources.js`).
- Remember: **no em dashes (`\u2014`)** in locale files, HTML files, or page modules.
- Regenerate Android strings afterward: `npm run android:strings`.

## 3. Update prisoner counts & letter wording

Counts of imprisoned Witnesses and factual statements live in `data/concerns.json` (`counts` and `asOf`). The formal letter skeleton lives in `data/letter-templates.json`.

Whenever either file changes:

1. Edit `data/concerns.json` and/or `data/letter-templates.json`.
2. Regenerate shared golden vectors:

   ```bash
   npm run golden -w client
   ```

3. Rebuild and verify both platforms:

   ```bash
   npm run build:data
   npm test
   cd android && ./gradlew testDebugUnitTest
   ```

## 4. Refresh representative datasets

Each country dataset in `data/reps/<CC>.json` has a re-runnable builder script in `data/scripts/`:

```bash
node data/scripts/build-ca.mjs   # Also: build-us.mjs, build-gb.mjs, build-de.mjs, build-au.mjs
npm run data:validate
npm run build:data
```

Dates retrieved are displayed automatically to users on Step 3 and in the footer/About section. Check `meta.notes` inside each `data/reps/<CC>.json` for known upstream gaps (for example, `aph.gov.au` blocks automated requests for Australian federal contacts).

## 5. Add a new country or language

- **New country:** write a script that emits JSON conforming to [data/SCHEMA.md](../data/SCHEMA.md) and save it to `data/reps/<CC>.json`. Run `npm run data:validate` and `npm run build:data`. Optionally run `node data/scripts/build-flags.mjs` to add flat SVG flags.
- **New language:**
  1. Add `client/src/locales/<lang>.json` with exact key and placeholder parity.
  2. Add the language block to `data/letter-templates.json` and all localized fields to `data/concerns.json`.
  3. Add the language code to `LANGS` in `client/src/lib/letter.js` and `android/.../domain/LetterBuilder.kt`, plus `LANGUAGE_NAMES` / `LANGUAGE_FLAG_CODES` in `client/src/config.js` and `android/.../ui/LettersApp.kt`.
  4. Run `npm run golden -w client`, `npm run android:strings`, `npm test`, and `./gradlew testDebugUnitTest`.

## 6. Review translations

Export a reviewer-friendly CSV containing every UI string, letter template sentence, and country-of-concern field side by side:

```bash
npm run i18n:export
```

The file is written to `dist/i18n-review.csv`.

## 7. Host the web app (privacy-safe)

Run `npm run build` to produce static files in `client/dist/`. Host them on any static CDN or reverse proxy:

- **Cloudflare Pages / Netlify:** point the publish directory to `client/dist/`. Both platforms read `client/public/_headers` automatically.
- **Caddy (self-hosted):** adapt [deploy/Caddyfile.jwletters](../deploy/Caddyfile.jwletters) for your domain. Keep TLS enabled and **access logs disabled** (`log { output discard }` or omitted).
- **Optional rsync deploy script:** copy `deploy/deploy.env.example` to gitignored `.env.deploy`, fill in `DEPLOY_HOST`, `REMOTE_DIR`, and optional `SSH_KEY`, then run `npm run deploy`.

No personal server hosts, IPs, or SSH key paths are stored in tracked files.

## 8. Build, transfer, or publish the Android app

1. Verify `androidPackageId` and `siteUrl` in `project.config.json`.
2. Generate or securely receive the **upload keystore** (never commit `.jks` or `keystore.properties`).
   - If taking over an existing Google Play listing, either use Google Play App Signing's **upload key reset** flow or transfer the existing keystore via an encrypted channel.
   - If publishing under a new organization listing (or F-Droid), generate a fresh upload key and update `androidPackageId` in `project.config.json`.
3. Follow [android/README.md](../android/README.md) to build and verify `app-release.aab`.
4. Confirm in the Play Console Data Safety form that **no data is collected or shared** and that the app declares **no `INTERNET` permission**.

## 9. Brand assets

To update the icon/logo across both web and Android, replace `docs/jwletters_icon.jpeg` and re-run `scripts/brand-icons.py`.
