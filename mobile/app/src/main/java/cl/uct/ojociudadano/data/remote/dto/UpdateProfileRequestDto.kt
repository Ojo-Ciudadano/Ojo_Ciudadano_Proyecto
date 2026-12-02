package cl.uct.ojociudadano.data.remote.dto

import com.google.gson.annotations.SerializedName

class UpdateProfileRequestDto(
    @SerializedName("nombre") private val name: String?,
    @SerializedName("telefono") private val phone: String?
)
