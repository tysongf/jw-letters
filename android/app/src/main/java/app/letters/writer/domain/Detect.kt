package app.letters.writer.domain

/**
 * Pure Kotlin port of `client/src/lib/detect.js`.
 * Uses only the device language list and time zone; the user's region is never guessed.
 */
object Detect {
    private val CANADIAN_TIME_ZONES = Regex(
        "^America/(Toronto|Vancouver|Edmonton|Winnipeg|Halifax|St_Johns|Regina|Montreal|Moncton|Glace_Bay|Whitehorse|Yellowknife|" +
            "Iqaluit|Rankin_Inlet|Cambridge_Bay|Thunder_Bay|Nipigon|Dawson|Dawson_Creek|Fort_Nelson|Swift_Current|Inuvik|Goose_Bay|" +
            "Pangnirtung|Rainy_River|Resolute|Atikokan|Blanc-Sablon|Creston)$",
    )

    fun language(tags: List<String>): String {
        for (tag in tags) {
            val baseLanguage = tag.lowercase().substringBefore('-')
            if (baseLanguage in LetterBuilder.LANGS) return baseLanguage
        }
        return "en"
    }

    fun country(tags: List<String>, timeZone: String?, supported: List<String>): String? {
        for (tag in tags) {
            // Mirrors JavaScript: tag.split('-')[1]
            val regionCode = tag.split('-').getOrNull(1)?.uppercase()
            if (!regionCode.isNullOrEmpty() && regionCode in supported) return regionCode
        }
        val zoneId = timeZone ?: ""
        val inferredCountry = when {
            CANADIAN_TIME_ZONES.matches(zoneId) -> "CA"
            zoneId.startsWith("Australia/") -> "AU"
            zoneId == "Europe/London" -> "GB"
            zoneId == "Europe/Berlin" -> "DE"
            zoneId.startsWith("America/") || zoneId.startsWith("Pacific/Honolulu") -> "US"
            else -> null
        }
        return inferredCountry?.takeIf { it in supported }
    }
}
