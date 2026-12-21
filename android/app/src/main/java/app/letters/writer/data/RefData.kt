package app.letters.writer.data

import android.content.Context
import android.database.Cursor
import android.database.sqlite.SQLiteDatabase
import app.letters.writer.domain.ConcernsFile
import app.letters.writer.domain.Country
import app.letters.writer.domain.DataSource
import app.letters.writer.domain.Region
import app.letters.writer.domain.Rep
import app.letters.writer.domain.Templates
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.int
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import java.io.File

/**
 * Read-only access to the bundled reference SQLite database (countries, regions,
 * representatives, and letter content). No user or sender data is ever written here.
 */
class RefData private constructor(private val database: SQLiteDatabase) : AutoCloseable {
    private val json = Json { ignoreUnknownKeys = true }

    fun countries(): List<Country> = database
        .rawQuery("SELECT code, generated_at, sources_json FROM countries ORDER BY code", null)
        .use { cursor ->
            buildList {
                while (cursor.moveToNext()) {
                    add(
                        Country(
                            code = cursor.getString(0),
                            generatedAt = cursor.getString(1),
                            sources = json.decodeFromString<List<DataSource>>(cursor.getString(2)),
                        ),
                    )
                }
            }
        }

    fun regions(countryCode: String): List<Region> = database
        .rawQuery(
            "SELECT code, name, kind FROM regions WHERE country = ? ORDER BY name",
            arrayOf(countryCode),
        )
        .use { cursor ->
            buildList {
                while (cursor.moveToNext()) {
                    add(
                        Region(
                            code = cursor.getString(0),
                            name = cursor.getString(1),
                            kind = cursor.getString(2),
                        ),
                    )
                }
            }
        }

    /** Returns executives first, then national, then regional. `ord` is precomputed; do not re-sort. */
    fun reps(countryCode: String, regionCode: String): List<Rep> = database
        .rawQuery(
            """SELECT id, level, category, body, role, name, family_name, gender, party, district, email, website, contact_url
               FROM reps WHERE country = ? AND (region = ? OR region IS NULL) ORDER BY ord""",
            arrayOf(countryCode, regionCode),
        )
        .use { cursor ->
            buildList {
                while (cursor.moveToNext()) {
                    add(
                        Rep(
                            id = cursor.getString(0),
                            level = cursor.getString(1),
                            category = cursor.getString(2),
                            body = cursor.getString(3),
                            role = cursor.getString(4),
                            name = cursor.getString(5),
                            familyName = cursor.getStringOrNull(6),
                            gender = cursor.getStringOrNull(7),
                            party = cursor.getStringOrNull(8),
                            district = cursor.getStringOrNull(9),
                            email = cursor.getStringOrNull(10),
                            website = cursor.getStringOrNull(11),
                            contactUrl = cursor.getStringOrNull(12),
                        ),
                    )
                }
            }
        }

    private fun readContentJson(key: String): String = database
        .rawQuery("SELECT json FROM content WHERE key = ?", arrayOf(key))
        .use { cursor ->
            check(cursor.moveToFirst()) { "missing content: $key" }
            cursor.getString(0)
        }

    fun concerns(): ConcernsFile = json.decodeFromString(readContentJson("concerns"))

    fun templates(): Templates = json.decodeFromString(readContentJson("templates"))

    override fun close() = database.close()

    companion object {
        private fun Cursor.getStringOrNull(columnIndex: Int): String? =
            if (isNull(columnIndex)) null else getString(columnIndex)

        /**
         * Copies the bundled database out of assets once per data version.
         * Storing it in `noBackupFilesDir` ensures Android never uploads it to backups.
         */
        fun open(context: Context): RefData {
            val manifestText = context.assets.open("manifest.json").bufferedReader().use { it.readText() }
            val manifest = Json.parseToJsonElement(manifestText).jsonObject
            val dbSha256 = manifest.getValue("dbSha256").jsonPrimitive.content
            val expectedFormatVersion = manifest.getValue("format").jsonPrimitive.int

            val storageDir = context.noBackupFilesDir
            val databaseFile = File(storageDir, "jw-letters-$dbSha256.db")
            if (!databaseFile.exists()) {
                storageDir.listFiles { file -> file.name.startsWith("jw-letters-") }?.forEach { it.delete() }
                val tempFile = File(storageDir, "jw-letters.tmp")
                context.assets.open("jw-letters.db").use { input ->
                    tempFile.outputStream().use { output -> input.copyTo(output) }
                }
                check(tempFile.renameTo(databaseFile)) { "could not install reference data" }
            }

            val database = SQLiteDatabase.openDatabase(databaseFile.path, null, SQLiteDatabase.OPEN_READONLY)
            check(database.version == expectedFormatVersion) {
                "schema ${database.version} does not match manifest format $expectedFormatVersion"
            }
            return RefData(database)
        }
    }
}

/**
 * Lookup index for bundled SVG flag assets (`flags/index.json`, generated by `data/scripts/build-flags.mjs`).
 * Disputed territories such as Crimea intentionally have no entry here.
 */
class FlagIndex(
    private val countryCodes: Set<String>,
    private val regionFilesByCountry: Map<String, List<String>>,
) {
    fun country(countryCode: String): String? =
        if (countryCode in countryCodes) "flags/$countryCode.svg" else null

    fun region(countryCode: String, regionCode: String): String? =
        regionFilesByCountry[countryCode]
            ?.firstOrNull { fileName -> fileName.substringBeforeLast('.') == regionCode }
            ?.let { fileName -> "flags/$countryCode/$fileName" }

    companion object {
        fun load(context: Context): FlagIndex = runCatching {
            val indexText = context.assets.open("flags/index.json").bufferedReader().use { it.readText() }
            val indexObject = Json.parseToJsonElement(indexText).jsonObject
            val countries = (indexObject.getValue("countries") as JsonArray)
                .map { it.jsonPrimitive.content }
                .toSet()
            val regions = indexObject.getValue("regions").jsonObject
                .mapValues { (_, files) -> (files as JsonArray).map { it.jsonPrimitive.content } }
            FlagIndex(countries, regions)
        }.getOrDefault(FlagIndex(emptySet(), emptyMap()))
    }
}
