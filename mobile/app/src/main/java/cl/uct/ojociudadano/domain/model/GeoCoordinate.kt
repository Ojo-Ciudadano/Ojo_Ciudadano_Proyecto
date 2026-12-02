package cl.uct.ojociudadano.domain.model

/**
 * Coordenada geográfica expresada en grados decimales.
 *
 * No normaliza ni corrige los valores recibidos: [isValid] permite distinguir
 * una coordenada utilizable de una lectura inválida del mapa o del GPS.
 */
data class GeoCoordinate(
    val latitude: Double,
    val longitude: Double
) {

    val isValid: Boolean
        get() = isValidGeographicCoordinate(latitude, longitude)

    /** Indica si la coordenada cae dentro del área operativa de La Araucanía. */
    val isWithinAraucania: Boolean
        get() = isWithinAraucaniaBounds(latitude, longitude)
}

/**
 * Verifica que ambos valores sean finitos y estén dentro de los rangos
 * geográficos admitidos: latitud [-90, 90] y longitud [-180, 180].
 */
fun isValidGeographicCoordinate(latitude: Double, longitude: Double): Boolean {
    if (!latitude.isFinite() || !longitude.isFinite()) return false
    return latitude in -90.0..90.0 && longitude in -180.0..180.0
}

/**
 * Límites geográficos de La Araucanía usados por el backend para validar reportes.
 * Deben mantenerse alineados con el contrato de `POST /incidentes`.
 */
object AraucaniaBounds {
    const val MIN_LATITUDE = -39.7
    const val MAX_LATITUDE = -37.4
    const val MIN_LONGITUDE = -73.9
    const val MAX_LONGITUDE = -71.0
}

/** Verifica que la coordenada sea geográficamente válida y esté dentro de La Araucanía. */
fun isWithinAraucaniaBounds(latitude: Double, longitude: Double): Boolean {
    if (!isValidGeographicCoordinate(latitude, longitude)) return false
    return latitude in AraucaniaBounds.MIN_LATITUDE..AraucaniaBounds.MAX_LATITUDE &&
        longitude in AraucaniaBounds.MIN_LONGITUDE..AraucaniaBounds.MAX_LONGITUDE
}
