package app.letters.writer.data

import android.content.Context
import app.letters.writer.domain.SavedLetter
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json
import java.io.File

/**
 * Local-only persistence for letters the user explicitly chooses to save.
 * Stored in noBackupFilesDir so Android cloud backups and device transfers never read it.
 */
class SavedLettersStore(context: Context) {
    private val file = File(context.noBackupFilesDir, "saved-letters.json")
    private val tmp = File(context.noBackupFilesDir, "saved-letters.tmp")
    private val json = Json { ignoreUnknownKeys = true }

    fun load(): List<SavedLetter> = runCatching {
        if (!file.exists()) return emptyList()
        json.decodeFromString<List<SavedLetter>>(file.readText())
    }.getOrDefault(emptyList())

    private fun write(items: List<SavedLetter>): List<SavedLetter> {
        runCatching {
            tmp.writeText(json.encodeToString(items))
            if (!tmp.renameTo(file)) {
                file.writeText(json.encodeToString(items))
                tmp.delete()
            }
        }
        return items
    }

    fun save(current: List<SavedLetter>, entry: SavedLetter): List<SavedLetter> =
        write(listOf(entry) + current.filterNot { it.id == entry.id })

    fun delete(current: List<SavedLetter>, id: String): List<SavedLetter> =
        write(current.filterNot { it.id == id })

    fun clear(): List<SavedLetter> {
        runCatching {
            file.delete()
            tmp.delete()
        }
        return emptyList()
    }
}

