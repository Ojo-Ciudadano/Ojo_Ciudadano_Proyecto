package cl.uct.ojociudadano.data.remote.dto

import com.google.gson.annotations.SerializedName

class UpdatePasswordRequestDto(
    @SerializedName("passwordActual") private val currentPassword: String,
    @SerializedName("nuevaPassword") private val newPassword: String
)

class UpdatePasswordResponseDto(
    @SerializedName("message") val message: String
)
