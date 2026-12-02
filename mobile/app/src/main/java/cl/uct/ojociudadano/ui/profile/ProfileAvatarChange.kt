package cl.uct.ojociudadano.ui.profile

import java.io.File

internal sealed interface ProfileAvatarChange {
    data class Idle(val error: String? = null) : ProfileAvatarChange
    data class Selecting(val token: String) : ProfileAvatarChange
    data class Preparing(val token: String) : ProfileAvatarChange
    data class Preview(
        val file: File,
        val mimeType: String,
        val error: String? = null
    ) : ProfileAvatarChange
    data class Uploading(val preview: Preview) : ProfileAvatarChange
}
