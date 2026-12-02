package cl.uct.ojociudadano.data.media

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.rules.TemporaryFolder

class AvatarMultipartFactoryTest {

    @get:Rule
    val tempFolder = TemporaryFolder()

    @Test
    fun `create builds multipart with avatar field and coherent extension`() {
        val file = tempFolder.newFile("mi foto.png").apply { writeBytes(byteArrayOf(1, 2, 3, 4)) }

        val part = AvatarMultipartFactory.create(file, "image/jpeg; charset=utf-8")
        val disposition = part.headers?.get("Content-Disposition").orEmpty()

        assertTrue(disposition.contains("""name="${AvatarMultipartFactory.FIELD_NAME}""""))
        assertTrue(disposition.contains("""filename="mi_foto.jpg""""))
        assertEquals("image/jpeg", part.body.contentType().toString())
    }

    @Test(expected = IllegalArgumentException::class)
    fun `create rejects empty file`() {
        val emptyFile = tempFolder.newFile("vacio.png")
        AvatarMultipartFactory.create(emptyFile, "image/png")
    }

    @Test(expected = IllegalArgumentException::class)
    fun `create rejects unsupported mime type`() {
        val file = tempFolder.newFile("doc.gif").apply { writeBytes(byteArrayOf(1, 2, 3)) }
        AvatarMultipartFactory.create(file, "image/gif")
    }

    @Test(expected = IllegalArgumentException::class)
    fun `create rejects file larger than 5MB`() {
        val bigFile = tempFolder.newFile("grande.jpg").apply {
            writeBytes(ByteArray((AvatarMultipartFactory.MAX_FILE_SIZE_BYTES + 1).toInt()))
        }
        AvatarMultipartFactory.create(bigFile, "image/jpeg")
    }
}
