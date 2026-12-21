package app.letters.writer.domain

/**
 * Pure Kotlin port of `client/src/lib/letter.js`.
 * Must reproduce `data/golden/letters.json` byte for byte (verified by `GoldenTest`).
 * Update the web implementation first, regenerate the golden files, then match it here.
 */
object LetterBuilder {
    val LANGS = listOf("en", "fr", "de", "es")
    private val PLACEHOLDER_PATTERN = Regex("\\{(\\w+)\\}")
    private const val HEX_DIGITS = "0123456789ABCDEF"

    private fun interpolate(template: String, values: Map<String, String>): String =
        PLACEHOLDER_PATTERN.replace(template) { match ->
            // Unknown placeholders are left unchanged so missing keys stay visible during review.
            values[match.groupValues[1]] ?: match.value
        }

    fun greetingFor(template: LangTemplate, rep: RepForLetter, lang: String): String {
        val genderKey = when (rep.gender) {
            "F" -> "F"
            "M" -> "M"
            else -> "N"
        }
        // English uses the full name; French, German, and Spanish use the family name after the honorific.
        val recipientName = if (lang == "en") {
            rep.name
        } else {
            rep.familyName?.takeIf { it.isNotEmpty() } ?: rep.name
        }
        return interpolate(template.greeting.getValue(genderKey), mapOf("name" to recipientName))
    }

    /** Mirrors `recipientKind()` in `client/src/lib/letter.js`. Returns null when no category is set. */
    fun recipientKind(rep: RepForLetter): String? = when (rep.category) {
        "executive" -> "executive"
        "legislator" -> if (rep.level == "regional") "regional" else "national"
        else -> null
    }

    private fun recipientAsk(template: LangTemplate, rep: RepForLetter): String? =
        recipientKind(rep)?.let { kind -> template.recipient[kind] }

    fun build(
        templates: Templates,
        concern: Concern,
        lang: String,
        rep: RepForLetter,
        sender: Sender,
        regionName: String,
        countryName: String,
    ): Letter {
        val resolvedLang = if (templates.languages.containsKey(lang)) lang else "en"
        val template = templates.languages.getValue(resolvedLang)
        val variables = mapOf(
            "region" to regionName,
            "country" to countryName,
            "in" to concern.inText.getValue(resolvedLang),
            "gov" to concern.gov.getValue(resolvedLang),
            "ask" to concern.ask.getValue(resolvedLang),
        )
        val formattedCounts = concern.counts.mapValues { (_, count) -> count.toString() }

        val paragraphs = buildList {
            add("${interpolate(template.intro, variables)} ${interpolate(template.concern, variables)}")
            concern.facts.getValue(resolvedLang).forEach { fact ->
                add(interpolate(fact, formattedCounts))
            }
            add(concern.legal.getValue(resolvedLang))
            add(interpolate(recipientAsk(template, rep) ?: template.ask, variables))
            add(template.thanks)
        }

        val signature = buildList {
            add(sender.name.trim())
            if (sender.email.trim().isNotEmpty()) add(sender.email.trim())
            if (sender.phone.trim().isNotEmpty()) add(sender.phone.trim())
        }

        val greeting = greetingFor(template, rep, resolvedLang)
        val subject = interpolate(template.subject, variables)
        val sources = concern.sources.map { Source(it.label, it.url) }
        val plainText = buildList {
            add(greeting)
            add("")
            paragraphs.forEach { paragraph ->
                add(paragraph)
                add("")
            }
            add(template.closing)
            addAll(signature)
            add("")
            add(template.sources)
            sources.forEach { source -> add("- ${source.label}: ${source.url}") }
        }.joinToString("\n")

        return Letter(
            subject = subject,
            greeting = greeting,
            paragraphs = paragraphs,
            closing = template.closing,
            signature = signature,
            sources = sources,
            sourcesLabel = template.sources,
            text = plainText,
        )
    }

    /**
     * Matches JavaScript `encodeURIComponent`: leaves `A-Z a-z 0-9 - _ . ! ~ * ' ( )` unescaped
     * and encodes all other UTF-8 bytes as upper-case `%XX`.
     */
    fun encodeUriComponent(value: String): String {
        val builder = StringBuilder()
        for (byte in value.toByteArray(Charsets.UTF_8)) {
            val unsigned = byte.toInt() and 0xFF
            val character = unsigned.toChar()
            if (character in 'A'..'Z' || character in 'a'..'z' || character in '0'..'9' || character in "-_.!~*'()") {
                builder.append(character)
            } else {
                builder.append('%')
                    .append(HEX_DIGITS[unsigned shr 4])
                    .append(HEX_DIGITS[unsigned and 0x0F])
            }
        }
        return builder.toString()
    }

    fun mailtoUrl(to: String, subject: String, body: String): String =
        "mailto:${encodeUriComponent(to).replace("%40", "@")}" +
            "?subject=${encodeUriComponent(subject)}" +
            "&body=${encodeUriComponent(body)}"
}
