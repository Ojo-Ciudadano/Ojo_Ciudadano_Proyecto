package cl.uct.ojociudadano.ui.map

import cl.uct.ojociudadano.domain.model.GeoCoordinate
import org.osmdroid.util.GeoPoint
import org.osmdroid.views.MapView

/**
 * Petición para centrar la cámara del mapa en un incidente concreto.
 *
 * [focusRequestId] cambia cada vez que se solicita el enfoque, de modo que la
 * pantalla puede animar la cámara incluso si dos peticiones apuntan a la misma
 * coordenada.
 */
data class MapIncidentFocus(
    val incidentId: String,
    val coordinate: GeoCoordinate,
    val focusRequestId: Long
)

/** Nivel de acercamiento usado al abrir el mapa desde el detalle de un incidente. */
internal const val INCIDENT_FOCUS_ZOOM = 17.0

internal const val INCIDENT_FOCUS_DURATION_MILLIS = 800L

/**
 * Anima la cámara hacia el incidente indicado con un zoom cercano.
 *
 * Solo se ejecuta para coordenadas válidas y no inicia ningún seguimiento
 * continuo: es un único desplazamiento disparado al abrir el mapa.
 */
internal fun animateMapToIncident(
    mapView: MapView,
    coordinate: GeoCoordinate
) {
    if (!coordinate.isValid) return

    mapView.controller.animateTo(
        GeoPoint(coordinate.latitude, coordinate.longitude),
        INCIDENT_FOCUS_ZOOM,
        INCIDENT_FOCUS_DURATION_MILLIS
    )
}
