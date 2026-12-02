package cl.uct.ojociudadano.ui.report

import cl.uct.ojociudadano.domain.model.LocationResult

/**
 * Mensajes que explican por qué el formulario no puede asociar una ubicación
 * GPS válida al incidente.
 */
object CreateReportLocationErrors {

    const val NOT_AVAILABLE =
        "La ubicación del dispositivo está desactivada. Actívala para continuar."

    const val MISSING_PERMISSIONS =
        "Se requieren permisos de ubicación para crear el reporte. " +
            "Si el sistema no vuelve a solicitarlos, habilítalos desde Ajustes."

    const val UNKNOWN =
        "No fue posible obtener tu ubicación. Inténtalo nuevamente."

    const val INVALID_COORDINATES =
        "Las coordenadas seleccionadas no son válidas. Elige otro punto en el mapa."

    const val OUTSIDE_ARAUCANIA =
        "La ubicación seleccionada está fuera de La Araucanía. " +
            "Mueve el mapa o activa el GPS dentro de la región para continuar."

    fun messageFor(result: LocationResult): String? = when (result) {
        is LocationResult.Success -> null
        is LocationResult.Error -> result.message.ifBlank { UNKNOWN }
        LocationResult.MissingPermissions -> MISSING_PERMISSIONS
        LocationResult.NotAvailable -> NOT_AVAILABLE
    }
}
