package cl.uct.ojociudadano.ui.admin

import android.content.ContentResolver
import android.net.Uri
import java.io.IOException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

/** The URI is chosen by the user through CreateDocument; no storage permission is needed. */
internal suspend fun saveStatisticsCsv(resolver: ContentResolver, uri: Uri, csv: String) {
    withContext(Dispatchers.IO) {
        val stream = resolver.openOutputStream(uri, "wt") ?: throw IOException("No output stream")
        stream.bufferedWriter(Charsets.UTF_8).use { it.write(csv) }
    }
}
