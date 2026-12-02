package cl.uct.ojociudadano.data.repository

import cl.uct.ojociudadano.data.mapper.toProfile
import cl.uct.ojociudadano.data.media.AvatarMultipartFactory
import cl.uct.ojociudadano.data.model.UserProfile
import cl.uct.ojociudadano.data.remote.ApiService
import cl.uct.ojociudadano.data.remote.dto.UpdatePasswordRequestDto
import cl.uct.ojociudadano.data.remote.dto.UpdateProfileRequestDto
import cl.uct.ojociudadano.data.remote.error.executeApiCall
import cl.uct.ojociudadano.data.session.SessionIdentity
import cl.uct.ojociudadano.data.session.SessionManager
import cl.uct.ojociudadano.data.session.SessionRequiredException
import cl.uct.ojociudadano.data.session.requireIdentity
import java.io.File

/**
 * Consulta `/api/v1/usuarios/me` con el token de la sesión vigente.
 *
 * El endpoint no recibe un identificador de usuario: el backend lo resuelve
 * del claim `sub` del JWT, por lo que esta capa no puede consultar el perfil
 * de otra persona.
 */
class RemoteProfileRepository(
    private val apiService: ApiService,
    private val sessionManager: SessionManager
) : ProfileRepository {

    override suspend fun getProfile(): UserProfile = withCurrentIdentity { identity ->
        apiService.getMyProfile(expectedSession = identity.token).toProfile()
    }

    override suspend fun updateProfile(
        expectedIdentity: SessionIdentity,
        name: String?,
        phone: String?
    ): UserProfile {
        val profile = executeApiCall {
            apiService.updateMyProfile(UpdateProfileRequestDto(name, phone), expectedIdentity.token)
                .toProfile()
        }
        check(profile.id == expectedIdentity.userId) { "El perfil recibido pertenece a otra cuenta" }
        sessionManager.updatePersonalData(expectedIdentity, profile.name, profile.phone)
        return profile
    }

    override suspend fun changePassword(currentPassword: String, newPassword: String) {
        withCurrentIdentity { identity ->
            apiService.updateMyPassword(
                UpdatePasswordRequestDto(currentPassword, newPassword),
                expectedSession = identity.token
            )
        }
    }

    override suspend fun downloadAvatar(expectedUserId: String): okhttp3.ResponseBody =
        withCurrentIdentity { identity ->
            if (identity.userId != expectedUserId) throw SessionRequiredException()
            apiService.downloadMyAvatar(identity.token)
        }

    override suspend fun uploadAvatar(file: File, mimeType: String): UserProfile =
        withCurrentIdentity { identity ->
            val part = AvatarMultipartFactory.create(file, mimeType)
            val uploadResponse = apiService.uploadMyAvatar(
                avatar = part,
                expectedSession = identity.token
            )
            val refreshedProfile = apiService.getMyProfile(expectedSession = identity.token).toProfile()
            refreshedProfile.copy(
                avatarUrl = refreshedProfile.avatarUrl ?: uploadResponse.avatar.takeIf { it.isNotBlank() }
            )
        }

    private suspend fun <T> withCurrentIdentity(block: suspend (SessionIdentity) -> T): T {
        val identity = sessionManager.requireIdentity()
        val result = executeApiCall { block(identity) }
        // A late response must not be published into another user's session.
        if (runCatching { sessionManager.requireIdentity() }.getOrNull() != identity) {
            (result as? okhttp3.ResponseBody)?.close()
            throw SessionRequiredException()
        }
        return result
    }
}
