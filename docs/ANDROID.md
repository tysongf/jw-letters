# Building the native Android app on the same data

A Kotlin + Compose scaffold lives in [`/android`](../android/README.md) and implements the contract below.

The web app and the Android app consume one versioned artifact, built by `npm run build:data`:

| File | Purpose |
|---|---|
| `dist/android/jw-letters.db` | SQLite, ~5 MB, read-only reference data. Bundle it in `assets/`. |
| `dist/android/manifest.json` | `format` (schema version), `dataVersion`, `generatedAt`, `repCount`, `dbSha256`, `dbBytes`. |
| `data/golden/letters.json` | 180 reference letters: 120 (4 languages x 5 concerns x 3 genders x 2 sender shapes) plus 60 for the three recipient kinds (executive, national and regional legislators). Each has exact expected text and `mailto:` URLs. |
| `data/golden/detection.json` | Reference outputs for language and country detection. |

Check `PRAGMA user_version` equals `manifest.format` when opening. Open the database read-only with the platform `SQLiteDatabase`, or copy it out of assets once and open it with any SQLite library. Room's prepackaged-database loader expects Room's own metadata table, so plain SQLite is simpler.

## Tables

- `countries(code, generated_at, notes, sources_json)`: `sources_json` is a JSON array of `{name, url, licence}`. **Show the attributions** (an About screen is enough). Some sources require it.
- `regions(country, code, name, kind)`: what the user picks as their region.
- `reps(...)`: one row per representative. `region IS NULL` means shown to every user in that country (head of government, foreign minister). Columns match `data/SCHEMA.md`.
- `content(key, json)`: key `concerns` (facts, counts, legal text, asks, sources per language) and key `templates` (letter skeletons per language).
- `meta(key, value)`: `schemaVersion`, `builtAt`.

Representatives for a user's region, in display order (executives first, then national, then regional):

```sql
SELECT * FROM reps WHERE country = ? AND (region = ? OR region IS NULL) ORDER BY ord;
```

`ord` is precomputed. Do not re-sort.

## Letter generation (must match the web app)

Source of truth: `client/src/lib/letter.js`. Reproduce it exactly, then check every case in `data/golden/letters.json` byte for byte.

1. `{name}`-style placeholders are replaced from a vars map. Unknown placeholders are left as they are.
2. Vars: `region`, `country` (localised country name), `in`, `gov`, `ask` (from the concern, in the letter language). Concern `counts` fill `{n}`, `{p}`, `{usc}` inside facts only.
3. Greeting key is `F` or `M` from `rep.gender`, otherwise `N`. English uses the full name, other languages use `familyName`, falling back to `name`.
4. The ask paragraph is `templates.recipient[kind]` when the rep has a category, otherwise `templates.ask`. `kind` is `executive` for category `executive`, `regional` for a legislator with level `regional`, and `national` for any other legislator. With no category (the preview placeholder) use `templates.ask`. See `recipientKind` in `client/src/lib/letter.js`.
5. Paragraph order: intro + one space + concern; each fact; legal; ask paragraph; thanks. Then closing, signature (name, then email and phone only if non-blank after trimming), then the sources block (`label: url`).
6. `mailto:` is built with percent-encoding of subject and body; the address keeps a literal `@`.

Language detection and country detection follow `client/src/lib/detect.js`. On Android use `LocaleList` and `TimeZone.getDefault().id` (same IANA ids). Never guess the region.

## PDF

Mirror `client/src/lib/pdf.js`: one page per recipient, A4 except US and CA which use Letter, sender block top-left, date, recipient block, subject in bold, body, closing, signature, then the sources in small grey type. Android's Roboto covers all four languages, so the quote normalisation in the web version is not needed.

## Privacy rules (same promise as the web app)

- Do not declare the `INTERNET` permission. The app can then technically never send anything, which is the strongest claim you can make in the store listing.
- No analytics or crash-reporting SDKs. Play Console data-safety form: "no data collected".
- Never persist the user's name, email, phone or letter. Set `android:allowBackup="false"`. Consider `FLAG_SECURE` on the letter screen.
- Neutral launcher name and icon (agreed framing), which is also safer for users in countries where Witnesses are banned.
- Sharing sends the tool's link only, never the letter. Without `INTERNET`, opening contact forms and sources needs a browser intent (`ACTION_VIEW`), which is fine.
- Email: `ACTION_SENDTO` with a `mailto:` Uri, then `EXTRA_SUBJECT` and `EXTRA_TEXT`. Very long bodies can be cut by some mail clients, so also offer copy to clipboard.
- Follow-up reminder: `CalendarContract.Events.CONTENT_URI` insert intent. No calendar permission is needed.

## Updating data

Representatives change. Ship a fresh `jw-letters.db` with each app release (or add an opt-in signed download later, which would need `INTERNET` and therefore weaken the claim above). `generated_at` per country is shown to the user so they know how fresh the contacts are.
