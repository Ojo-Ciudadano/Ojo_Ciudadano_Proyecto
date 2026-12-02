package cl.uct.ojociudadano.ui.components

import cl.uct.ojociudadano.data.model.IncidentStatusTransitions

fun incidentStatusLabel(name: String): String =
    name.takeIf(IncidentStatusTransitions::isCanonical) ?: "Estado no disponible"

fun incidentStatusExplanation(name: String): String = when (name) {
    "Nuevo" -> "Recibimos el reporte. Está pendiente de revisión."
    "En revisión" -> "Estamos revisando los antecedentes del reporte."
    "En atención" -> "El incidente está siendo atendido."
    "Resuelto" -> "La atención terminó. Puede confirmarse el cierre o retomarse si es necesario."
    "Cerrado" -> "El reporte completó su seguimiento y quedó cerrado."
    else -> "Aún no hay información disponible sobre el estado de este reporte."
}

fun incidentTransitionExplanation(destination: String): String = when (destination) {
    "En revisión" -> "Comenzar la revisión de los antecedentes."
    "En atención" -> "Iniciar o retomar la atención del incidente."
    "Resuelto" -> "Registrar que la atención se completó."
    "Cerrado" -> "Confirmar la resolución y finalizar el seguimiento."
    else -> ""
}
