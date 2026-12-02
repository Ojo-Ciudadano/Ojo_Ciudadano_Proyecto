package cl.uct.ojociudadano.data.mapper

import cl.uct.ojociudadano.data.model.Incident
import cl.uct.ojociudadano.data.model.Category
import cl.uct.ojociudadano.data.model.IncidentLocation
import cl.uct.ojociudadano.data.model.IncidentStatus
import cl.uct.ojociudadano.data.remote.dto.IncidentDto

fun IncidentDto.toDomain(): Incident {
    return Incident(
        id = id,
        title = titulo,
        description = descripcion,
        category = categoria?.toDomain() ?: Category("", "Sin categoría", "", 0, false, null),
        status = IncidentStatus(
            id = estado?.id.orEmpty(),
            name = estado?.nombre.orEmpty(),
            order = estado?.orden ?: 0
        ),
        location = IncidentLocation(
            id = ubicacion?.id.orEmpty(),
            latitude = ubicacion?.latitud ?: Double.NaN,
            longitude = ubicacion?.longitud ?: Double.NaN,
            referenceAddress = ubicacion?.direccionReferencia.orEmpty(),
            commune = ubicacion?.comuna.orEmpty(),
            region = ubicacion?.region.orEmpty(),
            sector = ubicacion?.sector.orEmpty()
        ),
        reporterUserId = usuarioReportaId,
        priorityLevel = nivelPrioridad,
        createdAt = fechaCreacion,
        updatedAt = fechaActualizacion,
        history = historial?.map { it.toDomain() } ?: emptyList(),
        activeAssignment = asignacionActiva?.toDomain(),
        evidences = evidencias.orEmpty().map { it.toDomain() }
    )
}
