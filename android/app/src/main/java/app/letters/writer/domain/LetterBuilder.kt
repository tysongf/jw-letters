package app.letters.writer.domain

/**
 * Pure Kotlin port of client/src/lib/letter.js. Must reproduce data/golden/letters.json byte for byte
 * (see LetterGoldenTest). Change the web version first, regenerate the golden files, then match it here.
 */
object LetterBuilder {
    val LANGS = listOf("en", "fr", "de", "es")
    private val PLACEHOLDER = Regex("\\{(\\w+)\\}")

    private fun fill(s: String, vars: Map<String, String>) =
        PLACEHOLDER.replace(s) { m -> vars[m.groupValues[1]] ?: m.value } // lambda result is literal, unknown names stay

    fun greetingFor(tpl: LangTemplate, rep: RepForLetter, lang: String): String {
        val key = when (rep.gender) { "F" -> "F"; "M" -> "M"; else -> "N" }
        // English uses the full name; the other languages use the family name after Frau/Herr/Madame/señor.
        val name = if (lang == "en") rep.name else rep.familyName?.takeIf { it.isNotEmpty() } ?: rep.name
        return fill(tpl.greeting.getValue(key), mapOf("name" to name))
    }

    /** Same as recipientKind() in client/src/lib/letter.js. Null when the rep has no category. */
    fun recipientKind(rep: RepForLetter): String? = when (rep.category) {
        "executive" -> "executive"
        "legislator" -> if (rep.level == "regional") "regional" else "national"
        else -> null
    }

    private fun recipientAsk(tpl: LangTemplate, rep: RepForLetter): String? =
        recipientKind(rep)?.let { tpl.recipient[it] }

    fun build(
        templates: Templates, concern: Concern, lang: String, rep: RepForLetter, sender: Sender,
        regionName: String, countryName: String,
    ): Letter {
        val l = if (templates.languages.containsKey(lang)) lang else "en"
        val tpl = templates.languages.getValue(l)
        val vars = mapOf(
            "region" to regionName, "country" to countryName,
            "in" to concern.inText.getValue(l), "gov" to concern.gov.getValue(l), "ask" to concern.ask.getValue(l),
        )
        val counts = concern.counts.mapValues { it.value.toString() }
        val paragraphs = buildList {
            add("${fill(tpl.intro, vars)} ${fill(tpl.concern, vars)}")
            concern.facts.getValue(l).forEach { add(fill(it, counts)) }
            add(concern.legal.getValue(l))
            add(fill(recipientAsk(tpl, rep) ?: tpl.ask, vars))
            add(tpl.thanks)
        }
        val signature = buildList {
            add(sender.name.trim())
            if (sender.email.trim().isNotEmpty()) add(sender.email.trim())
            if (sender.phone.trim().isNotEmpty()) add(sender.phone.trim())
        }
        val greeting = greetingFor(tpl, rep, l)
        val subject = fill(tpl.subject, vars)
        val sources = concern.sources.map { Source(it.label, it.url) }
        val text = buildList {
            add(greeting); add("")
            paragraphs.forEach { add(it); add("") }
            add(tpl.closing); addAll(signature); add("")
            add(tpl.sources); sources.forEach { add("- ${it.label}: ${it.url}") }
        }.joinToString("\n")
        return Letter(subject, greeting, paragraphs, tpl.closing, signature, sources, tpl.sources, text)
    }

    /** Same output as JS encodeURIComponent: everything except A-Z a-z 0-9 - _ . ! ~ * ' ( ) is %XX (UTF-8, upper-case hex). */
    fun encodeUriComponent(s: String): String {
        val sb = StringBuilder()
        for (b in s.toByteArray(Charsets.UTF_8)) {
            val c = b.toInt() and 0xFF
            val ch = c.toChar()
            if (ch in 'A'..'Z' || ch in 'a'..'z' || ch in '0'..'9' || ch in "-_.!~*'()") sb.append(ch)
            else sb.append('%').append("0123456789ABCDEF"[c shr 4]).append("0123456789ABCDEF"[c and 15])
        }
        return sb.toString()
    }

    fun mailtoUrl(to: String, subject: String, body: String) =
        "mailto:${encodeUriComponent(to).replace("%40", "@")}?subject=${encodeUriComponent(subject)}&body=${encodeUriComponent(body)}"
}
