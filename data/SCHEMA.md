# Representative dataset contract

One file per supported user country: `data/reps/<CC>.json` (ISO 3166-1 alpha-2: CA, US, GB, DE, AU).
Each is produced by a re-runnable script `data/scripts/build-<cc>.mjs` (Node 24, ESM, no deps beyond
what is in the root package.json; use global `fetch`). Raw downloads go in `data/.cache/<cc>/` (git-ignored).

```jsonc
{
  "meta": {
    "country": "CA",
    "generatedAt": "2026-12-15T00:00:00Z",       // ISO 8601 UTC
    "sources": [ { "name": "Open North Represent", "url": "https://..." } ],
    "notes": "free text: coverage gaps, bodies skipped and why"
  },
  "regions": [
    // The things a user picks in the "region" dropdown. Choose granularity so a region's list is
    // usable (<= ~150 reps typical). UK: 9 English regions + Scotland, Wales, Northern Ireland.
    { "code": "ON", "name": "Ontario", "kind": "province" }
  ],
  "reps": [
    {
      "id": "CA-ON-...",            // stable, unique, built from source ids where possible
      "country": "CA",
      "level": "national|regional",  // national = country-wide parliament/government; regional = province/state/Land/devolved
      "category": "legislator|executive",
      "region": "ON",                // region code this rep belongs to; null => shown to EVERY user in the country
                                     // (use null for the head of government and foreign minister, and for
                                     //  senators/members whose seat is not tied to one region)
      "regionServed": "ON",          // region whose residents they represent (usually same as region)
      "body": "House of Commons",
      "role": "Member of Parliament",   // English, as officially titled
      "name": "Full Name",              // display order: given names then family name
      "givenName": "Full",              // nullable
      "familyName": "Name",             // nullable
      "gender": "F|M|null",             // only if the source states it; never infer from the name
      "party": "string|null",
      "district": "constituency/riding/electorate or null",
      "email": "string|null",           // ONLY official addresses found in the source. Never guess a pattern.
      "phone": "string|null",
      "website": "https://...|null",
      "contactUrl": "https://...|null", // web contact form, if no email
      "postalAddress": "string|null",   // single line, official mailing address of the office
      "source": "https://... where this record came from",
      "retrievedAt": "2026-12-15"
    }
  ]
}
```

Hard rules
1. NEVER invent or pattern-guess a value. If the source does not provide it, use `null`.
2. Executives (`category: "executive"`): include head of government and the minister responsible for foreign
   affairs (Foreign Minister / Secretary of State / Foreign Secretary), `region: null`. Verify who currently holds
   the office on an official government site as of the run date, and record that URL as `source`.
   Do not rely on memory: office-holders change.
3. Official government/parliament sources only for contact data (or open datasets derived from them).
4. Deduplicate by `id`. Sort output by country-level, region, then family name for stable diffs.
5. Run `node data/scripts/validate.mjs data/reps/<CC>.json` until it passes. It prints coverage stats (% with email).
6. Be polite to servers: cache downloads, sleep >= 300 ms between requests to the same host, identify with a generic
   User-Agent ("jw-letters-data-builder"). No personal details in requests.
