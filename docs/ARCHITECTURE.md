# Architecture

**Letters for Religious Freedom** uses a single static data pipeline to power both a zero-backend web app and an offline-first Android app. There is no application server at runtime.

## Data and build flow

```mermaid
flowchart LR
  Data["data/ (concerns.json, letter-templates.json, reps/*.json)"] --> Seed["pipeline/src/seed.js"]
  Seed --> SQLite["SQLite Reference DB (5 read-only tables)"]
  SQLite --> Export["pipeline/src/export.js"]
  Export --> WebJSON["client/public/data/*.json"]
  Export --> AndroidDB["dist/android/jw-letters.db + manifest.json"]
  Locales["client/src/locales/{en,fr,de,es}.json"] --> Strings["scripts/android-strings.mjs"]
  Strings --> AndroidXML["android/app/src/main/res/values*/strings.xml"]
  WebJSON --> WebApp["client/ (Vue 3 static build -> client/dist)"]
  AndroidDB --> AndroidApp["android/ (Kotlin + Compose APK/AAB)"]
  AndroidXML --> AndroidApp
```

## Runtime privacy boundary

- All user-entered data (name, email, phone, selected representative, assembled letter text) exists **exclusively in memory** in the user's browser tab or Android activity.
- The web app makes only same-origin `GET` requests for static JSON files and flag SVGs.
- The Android app makes **zero** network requests (no `INTERNET` permission); external links open only when the user explicitly taps them.
- `data/golden/` acts as a shared contract verifying that the web (`letter.js`, `detect.js`) and Android (`LetterBuilder.kt`, `Detect.kt`) implementations produce byte-for-byte identical letters and detection results.

## Directory map

```text
.
├── project.config.json        # Central config: siteUrl, repoUrl, androidPackageId
├── LICENSE                    # MIT License
├── README.md                  # Project overview and quick start
├── CONTRIBUTING.md            # Conventions, i18n rules, and PR checklist
├── deploy/
│   ├── Caddyfile.jwletters    # Reference Caddy config blocks (headers, TLS, no access logs)
│   └── deploy.env.example     # Template for gitignored .env.deploy
├── docs/
│   ├── ARCHITECTURE.md        # This file
│   ├── HANDOVER.md            # Operational playbook for org takeover
│   ├── ANDROID.md             # Earlier Android design notes
│   └── jwletters_icon.jpeg    # Master brand artwork
├── data/
│   ├── SCHEMA.md              # Contract for reps/<CC>.json datasets
│   ├── concerns.json          # Facts, counts, legal citations, asks, sources (4 languages)
│   ├── letter-templates.json  # Formal letter skeleton per language
│   ├── reps/<CC>.json         # Generated representative datasets (CA, US, GB, DE, AU)
│   ├── golden/                # Shared letter and detection test vectors (web + Android)
│   └── scripts/
│       ├── build-*.mjs        # Live country scrapers and flag builder
│       └── validate.mjs       # Validates reps/<CC>.json against SCHEMA.md
├── pipeline/
│   └── src/
│       ├── db.js              # SQLite schema definition (5 tables only)
│       ├── seed.js            # Loads data/*.json into SQLite
│       ├── export.js          # Exports web static JSON and Android DB + manifest
│       └── data.test.js       # Verifies schema, privacy invariants, and exported artifacts
├── scripts/
│   ├── android-strings.mjs    # Converts web locale JSONs to Android strings.xml
│   ├── brand-icons.py         # Generates web favicons, Android adaptive icons, Play Store art
│   ├── deploy.sh              # Optional rsync deploy script reading gitignored .env.deploy
│   └── i18n-export.mjs        # Exports side-by-side CSV for native-speaker translation review
├── client/
│   ├── *.html                 # index, privacy, terms, support, sources (all CSP-safe)
│   ├── public/                # _headers (CSP + cache rules), flags/, icons/
│   ├── scripts/golden.mjs     # Regenerates data/golden/*.json from web logic
│   └── src/
│       ├── config.js          # Imports project.config.json and exports shared constants
│       ├── main.js            # Main wizard app entry point
│       ├── page.js            # Entry point for static legal/support pages
│       ├── style.css          # Readable, section-commented stylesheet
│       ├── App.vue            # 5-step wizard orchestrator (<template> before <script setup>)
│       ├── composables/
│       │   └── useFlags.js    # Decorative SVG flag resolution (Crimea pin fallback)
│       ├── components/        # TopBar, AppHeader, WizardStepper, *Step, ShareCard, AppFooter, Icon, FlagSelect
│       ├── lib/               # api.js, detect.js, letter.js, pdf.js, share.js + *.test.js
│       ├── locales/           # en.json, fr.json, de.json, es.json
│       └── pages/             # Content modules for privacy, terms, support, sources
├── e2e/
│   ├── static-server.mjs      # Serves client/dist with real _headers rules
│   └── flow.test.mjs          # Playwright tests: privacy, WCAG 2.1 AA (axe), keyboard, print, mobile
└── android/
    ├── README.md              # Android build, signing, and layout guide
    ├── app/build.gradle.kts   # Reads androidPackageId & siteUrl from project.config.json
    └── app/src/
        ├── main/java/app/letters/writer/
        │   ├── data/RefData.kt
        │   ├── domain/{Detect,LetterBuilder,Model}.kt
        │   └── ui/
        │       ├── MainActivity.kt
        │       ├── LettersApp.kt
        │       ├── theme/LettersTheme.kt
        │       ├── components/
        │       └── steps/
        └── test/java/app/letters/writer/GoldenTest.kt
```

