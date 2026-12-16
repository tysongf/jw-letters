package app.letters.writer.data

import android.content.Context
import android.database.sqlite.SQLiteDatabase
import app.letters.writer.domain.*
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.int
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import java.io.File

/**
 * Read-only reference data (countries, regions, representatives, letter content) from the bundled SQLite file.
 * Nothing about the person writing is ever stored here or anywhere else.
 */
class RefData private constructor(private val db: SQLiteDatabase) : AutoCloseable {
    private val json = Json { ignoreUnknownKeys = true }

    fun countries(): List<Country> = db.rawQuery("SELECT code, generated_at, sources_json FROM countries ORDER BY code", null).use { c ->
        buildList {
            while (c.moveToNext()) add(
                Country(c.getString(0), c.getString(1), json.decodeFromString<List<DataSource>>(c.getString(2))),
            )
        }
    }

    fun regions(country: String): List<Region> = db.rawQuery(
        "SELECT code, name, kind FROM regions WHERE country = ? ORDER BY name", arrayOf(country),
    ).use { c -> buildList { while (c.moveToNext()) add(Region(c.getString(0), c.getString(1), c.getString(2))) } }

    /** Executives first, then national, then regional: `ord` is precomputed, do not re-sort. */
    fun reps(country: String, region: String): List<Rep> = db.rawQuery(
        """SELECT id, level, category, body, role, name, family_name, gender, party, district, email, website, contact_url
           FROM reps WHERE country = ? AND (region = ? OR region IS NULL) ORDER BY ord""",
        arrayOf(country, region),
    ).use { c ->
        buildList {
            while (c.moveToNext()) add(
                Rep(
                    c.getString(0), c.getString(1), c.getString(2), c.getString(3), c.getString(4), c.getString(5),
                    c.getStringOrNull(6), c.getStringOrNull(7), c.getStringOrNull(8), c.getStringOrNull(9),
                    c.getStringOrNull(10), c.getStringOrNull(11), c.getStringOrNull(12),
                ),
            )
        }
    }

    private fun content(key: String): String = db.rawQuery("SELECT json FROM content WHERE key = ?", arrayOf(key)).use {
        check(it.moveToFirst()) { "missing content: $key" }; it.getString(0)
    }

    fun concerns(): ConcernsFile = json.decodeFromString(content("concerns"))
    fun templates(): Templates = json.decodeFromString(content("templates"))

    override fun close() = db.close()

    companion object {
        private fun android.database.Cursor.getStringOrNull(i: Int): String? = if (isNull(i)) null else getString(i)

        /** Copies the bundled database out of assets once per data version (files in noBackupFilesDir are never backed up). */
        fun open(context: Context): RefData {
            val manifest = Json.parseToJsonElement(context.assets.open("manifest.json").bufferedReader().use { it.readText() }).jsonObject
            val sha = manifest.getValue("dbSha256").jsonPrimitive.content
            val format = manifest.getValue("format").jsonPrimitive.int
            val dir = context.noBackupFilesDir
            val file = File(dir, "jw-letters-$sha.db")
            if (!file.exists()) {
                dir.listFiles { f -> f.name.startsWith("jw-letters-") }?.forEach { it.delete() }
                val tmp = File(dir, "jw-letters.tmp")
                context.assets.open("jw-letters.db").use { i -> tmp.outputStream().use { o -> i.copyTo(o) } }
                check(tmp.renameTo(file)) { "could not install reference data" }
            }
            val db = SQLiteDatabase.openDatabase(file.path, null, SQLiteDatabase.OPEN_READONLY)
            check(db.version == format) { "schema ${db.version} does not match manifest format $format" }
            return RefData(db)
        }
    }
}

/** Which flag files exist (flags/index.json, written by data/scripts/build-flags.mjs). Crimea has none on purpose. */
class FlagIndex(private val countries: Set<String>, private val regions: Map<String, List<String>>) {
    fun country(cc: String): String? = if (cc in countries) "flags/$cc.svg" else null
    fun region(cc: String, code: String): String? =
        regions[cc]?.firstOrNull { it.substringBeforeLast('.') == code }?.let { "flags/$cc/$it" }

    companion object {
        fun load(context: Context): FlagIndex = runCatching {
            val o = Json.parseToJsonElement(context.assets.open("flags/index.json").bufferedReader().use { it.readText() }).jsonObject
            FlagIndex(
                (o.getValue("countries") as kotlinx.serialization.json.JsonArray).map { it.jsonPrimitive.content }.toSet(),
                (o.getValue("regions").jsonObject).mapValues { (_, v) -> (v as kotlinx.serialization.json.JsonArray).map { it.jsonPrimitive.content } },
            )
        }.getOrDefault(FlagIndex(emptySet(), emptyMap()))
    }
}
