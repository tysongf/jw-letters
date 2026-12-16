# Letters: Android app (scaffold)

Native Kotlin + Jetpack Compose app. It uses the same data and letter logic as the web app and keeps the same privacy promise.

**Status: scaffold, not yet built.** It was written without an Android SDK or Gradle available, so nothing here has been compiled or run. Expect a few compile fixes on first sync. Versions in `gradle/libs.versions.toml` were chosen offline: bump them to current stable.

## Decisions
- Kotlin + Compose, `minSdk 24`, `targetSdk 35`. Distribution: Play Store and F-Droid (no proprietary SDKs, no network libraries, so a reproducible/F-Droid build is straightforward).
- v1 = web parity **minus PDF**: language, country and region, concern, recipients, your details, letter draft, copy, email, contact-form links, share, About and attributions, flat flags (Crimea shows a pin, never a flag).
- No `INTERNET` permission, no analytics or crash SDKs, `allowBackup=false`, backups and device transfer excluded, `FLAG_SECURE` on the window, neutral name ("Letters") and icon. Nothing the user types is persisted.

## Build
```bash
npm run build:data        # repo root: builds dist/android/jw-letters.db + manifest.json
npm run android:strings   # regenerates res/values*/strings.xml from client/src/locales/*.json
cd android
gradle wrapper            # once; there is no wrapper jar in the repo yet
./gradlew testDebugUnitTest         # golden letter + detection tests (data/golden/*.json)
./gradlew assembleDebug -PshareUrl=https://your-public-web-address   # shareUrl optional: blank hides the share button
```
`app/build.gradle.kts` copies the database, manifest and `client/public/flags` into the APK assets at build time (task `syncData`).

## Layout
- `domain/LetterBuilder.kt`, `domain/Detect.kt`: pure ports of `client/src/lib/letter.js` and `detect.js`. `GoldenTest` checks them against `data/golden/` byte for byte. Change the web version first, run `npm run golden -w client`, then match it here.
- `data/RefData.kt`: read-only SQLite from assets (copied once to `noBackupFilesDir`, `PRAGMA user_version` checked against the manifest). `FlagIndex` reads `flags/index.json`.
- `ui/`: single-activity Compose UI; the language picker swaps resources in-app without persisting anything.
- Strings are generated, never edited by hand.

## Open items
- Add the Gradle wrapper, an adaptive launcher icon, and a CI job (`./gradlew testDebugUnitTest`).
- TalkBack and large-font pass on a device; dark theme.
- PDF (later), calendar reminder (`CalendarContract` insert intent, no permission), and checking long `mailto:` bodies in real mail apps.
- Android uses Resvg-rendered PNGs for the largest flags and SVG for the rest, via Coil's SVG decoder.
