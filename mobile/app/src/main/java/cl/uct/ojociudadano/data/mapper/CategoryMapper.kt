package cl.uct.ojociudadano.data.mapper

import cl.uct.ojociudadano.data.model.Category
import cl.uct.ojociudadano.data.remote.dto.CategoryDto

fun CategoryDto.toDomain(): Category {
    return Category(
        id = id.orEmpty(),
        name = nombre.orEmpty(),
        description = descripcion.orEmpty(),
        basePriority = prioridadBase,
        isCriticalEmergency = esEmergenciaCritica,
        officialContactChannel = canalOficialContacto
    )
}
