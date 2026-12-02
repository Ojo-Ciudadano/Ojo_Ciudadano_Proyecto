package cl.uct.ojociudadano.data.remote.dto

data class IncidentDto(
    val id: String,
    val titulo: String,
    val descripcion: String,
    val categoriaId: String,
    val estadoId: String,
    val ubicacionId: String,
    val usuarioReportaId: String,
    val nivelPrioridad: Int?,
    val fechaCreacion: String,
    val fechaActualizacion: String,
    val categoria: CategoryDto? = null,
    val estado: IncidentStatusDto? = null,
    val ubicacion: IncidentLocationDto? = null,
    val historial: List<HistorialEstadoDto>? = null,
    val asignacionActiva: AsignacionDto? = null,
    val evidencias: List<EvidenceDto>? = null
)
