package cl.uct.ojociudadano.data.repository

import cl.uct.ojociudadano.data.model.UserProfile
import cl.uct.ojociudadano.data.session.SessionIdentity
import java.io.File

/**
 * Acceso al perfil del usuario autenticado. La identidad (y por lo tanto el
 * JWT) la resuelve la implementación a partir de la sesión vigente: la UI no
 * puede pedir el perfil de otro usuario.
 */
interface ProfileRepository {
    suspend fun getProfile(): UserProfile

    suspend fun updateProfile(expectedIdentity: SessionIdentity, name: String?, phone: String?): UserProfile

    suspend fun changePassword(currentPassword: String, newPassword: String)

    suspend fun downloadAvatar(expectedUserId: String): okhttp3.ResponseBody =
        throw UnsupportedOperationException("Avatar download unavailable")

    /** Devuelve la ruta del avatar confirmado por el servidor. */
    suspend fun uploadAvatar(file: File, mimeType: String): String
}
