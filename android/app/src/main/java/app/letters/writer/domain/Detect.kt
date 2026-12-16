package app.letters.writer.domain

/** Port of client/src/lib/detect.js. Uses only the device language list and time zone; the region is never guessed. */
object Detect {
    private val CA_ZONES = Regex(
        "^America/(Toronto|Vancouver|Edmonton|Winnipeg|Halifax|St_Johns|Regina|Montreal|Moncton|Glace_Bay|Whitehorse|Yellowknife|" +
            "Iqaluit|Rankin_Inlet|Cambridge_Bay|Thunder_Bay|Nipigon|Dawson|Dawson_Creek|Fort_Nelson|Swift_Current|Inuvik|Goose_Bay|" +
            "Pangnirtung|Rainy_River|Resolute|Atikokan|Blanc-Sablon|Creston)$",
    )

    fun language(tags: List<String>): String {
        for (tag in tags) {
            val base = tag.lowercase().substringBefore('-')
            if (base in LetterBuilder.LANGS) return base
        }
        return "en"
    }

    fun country(tags: List<String>, timeZone: String?, supported: List<String>): String? {
        for (tag in tags) {
            val region = tag.split('-').getOrNull(1)?.uppercase() // mirrors JS: tag.split('-')[1]
            if (!region.isNullOrEmpty() && region in supported) return region
        }
        val tz = timeZone ?: ""
        val guess = when {
            CA_ZONES.matches(tz) -> "CA"
            tz.startsWith("Australia/") -> "AU"
            tz == "Europe/London" -> "GB"
            tz == "Europe/Berlin" -> "DE"
            tz.startsWith("America/") || tz.startsWith("Pacific/Honolulu") -> "US"
            else -> null
        }
        return guess?.takeIf { it in supported }
    }
}
