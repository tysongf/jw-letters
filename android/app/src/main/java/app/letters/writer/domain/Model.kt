package app.letters.writer.domain

import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable

/** Shapes of the `content` table JSON (same files as data/concerns.json and data/letter-templates.json). */
@Serializable data class Source(val label: String, val url: String)

@Serializable
data class Concern(
    val code: String,
    val counts: Map<String, Int> = emptyMap(),
    val name: Map<String, String>,
    val facts: Map<String, List<String>>,
    val legal: Map<String, String>,
    val ask: Map<String, String>,
    val sources: List<Source>,
    @SerialName("in") val inText: Map<String, String>,
    val gov: Map<String, String>,
)

@Serializable data class ConcernsFile(val asOf: String, val concerns: List<Concern>)

@Serializable
data class LangTemplate(
    val subject: String,
    val greeting: Map<String, String>,
    val intro: String,
    val concern: String,
    val ask: String,
    val thanks: String,
    val closing: String,
    val sources: String,
    val recipient: Map<String, String> = emptyMap(),
)

@Serializable data class Templates(val languages: Map<String, LangTemplate>)

@Serializable data class DataSource(val name: String, val url: String, val licence: String)

data class Country(val code: String, val generatedAt: String, val sources: List<DataSource>)
data class Region(val code: String, val name: String, val kind: String)

data class Rep(
    val id: String, val level: String, val category: String, val body: String, val role: String,
    val name: String, val familyName: String?, val gender: String?, val party: String?, val district: String?,
    val email: String?, val website: String?, val contactUrl: String?,
)

data class Sender(val name: String, val email: String = "", val phone: String = "")
data class RepForLetter(
    val name: String, val familyName: String?, val gender: String?,
    val category: String? = null, val level: String? = null,
)

@Serializable
data class Letter(
    val subject: String, val greeting: String, val paragraphs: List<String>, val closing: String,
    val signature: List<String>, val sources: List<Source>, val sourcesLabel: String, val text: String,
)

@Serializable
data class SavedRep(
    val id: String,
    val name: String,
    val role: String,
    val body: String,
    val email: String? = null,
    val website: String? = null,
    val contactUrl: String? = null,
)

@Serializable
data class SavedLetter(
    val id: String,
    val savedAt: Long,
    val lang: String,
    val country: String,
    val concernCode: String,
    val concernName: String,
    val rep: SavedRep,
    val letter: Letter,
)
