package cl.uct.ojociudadano.data.media

import okhttp3.MediaType.Companion.toMediaTypeOrNull
import okhttp3.MultipartBody
import okhttp3.RequestBody.Companion.asRequestBody
import java.io.File

/**
 * Construye la parte multipart para `POST /api/v1/usuarios/me/avatar` (#325).
 */
object AvatarMultipartFactory {

    /** Campo multipart/form-data que espera el endpoint de avatar. */
    const val FIELD_NAME = "avatar"

    /** Tamaño máximo permitido por el bucket user-avatars y el backend (5 MB). */
    const val MAX_FILE_SIZE_BYTES = 5L * 1024L * 1024L

    fun create(file: File, mimeType: String): MultipartBody.Part {
        val normalizedMime = validate(file, mimeType)
        val requestBody = file.asRequestBody(normalizedMime.toMediaTypeOrNull())
        val fileName = EvidenceMultipartFactory.fileNameFor(
            baseName = file.name.ifBlank { DEFAULT_BASE_NAME },
            mimeType = normalizedMime
        )

        return MultipartBody.Part.createFormData(FIELD_NAME, fileName, requestBody)
    }

    fun validateSize(file: File) {
        require(file.isFile && file.length() > 0L) {
            "La fotografía de perfil está vacía o no es legible"
        }
        require(file.length() <= MAX_FILE_SIZE_BYTES) {
            "La imagen de avatar supera el tamaño máximo de 5 MB."
        }
    }

    fun validate(file: File, mimeType: String): String {
        validateSize(file)
        val normalizedMime = EvidenceMultipartFactory.normalizedMimeType(mimeType)
        normalizedMime.toMediaTypeOrNull()
            ?: throw IllegalArgumentException(
                "El tipo MIME de la imagen no es válido: $mimeType"
            )
        if (EvidenceMultipartFactory.extensionFor(normalizedMime) == null) {
            throw IllegalArgumentException(
                "Formato de archivo no soportado por el backend. Use JPEG, PNG o WebP"
            )
        }

        return normalizedMime
    }

    private const val DEFAULT_BASE_NAME = "avatar"
}
