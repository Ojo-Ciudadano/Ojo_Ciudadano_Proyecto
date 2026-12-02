package cl.uct.ojociudadano.ui.admin

import cl.uct.ojociudadano.data.model.IncidentStatusTransitions

/** Existing canonical transitions define the states; unknown states are never assumed open. */
enum class AdminIncidentScope(val label: String, val explanation: String) {
    ALL("Todos", "Todos los estados de la consulta."),
    OPEN("Abiertos", "Abiertos: Nuevo, En revisión y En atención."),
    FINISHED("Finalizados", "Finalizados: Resuelto y Cerrado. Un reporte resuelto puede reabrirse.");

    fun includes(status: String): Boolean = when (this) {
        ALL -> true
        OPEN -> IncidentStatusTransitions.isCanonical(status) && status != "Resuelto" && status != "Cerrado"
        FINISHED -> status == "Resuelto" || status == "Cerrado"
    }
}
