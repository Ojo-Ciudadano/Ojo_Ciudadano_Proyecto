package cl.uct.ojociudadano.data.remote.dto

data class AvatarUploadResponseDto(
    val avatar: String,
    val tipoMime: String,
    val tamanoArchivo: Long
)
