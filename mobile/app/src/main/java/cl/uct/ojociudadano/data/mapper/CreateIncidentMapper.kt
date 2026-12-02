package cl.uct.ojociudadano.data.mapper

import cl.uct.ojociudadano.data.model.CreateIncidentInput
import cl.uct.ojociudadano.data.remote.dto.CreateIncidentRequestDto
import cl.uct.ojociudadano.data.remote.dto.LocationRequestDto

internal const val ARAUCANIA_REGION_CANONICAL = "La Araucanía"

fun CreateIncidentInput.toRequestDto(reporterUserId: String): CreateIncidentRequestDto {
    return CreateIncidentRequestDto(
        titulo = title.trim(),
        descripcion = description.trim(),
        categoriaId = categoryId.trim(),
        usuarioReportaId = reporterUserId.trim(),
        ubicacion = LocationRequestDto(
            latitud = location.latitude,
            longitud = location.longitude,
            direccionReferencia = location.referenceAddress.trim(),
            comuna = location.commune.trim(),
            region = location.region.normalizeAraucaniaRegion(),
            sector = location.sector.trim()
        )
    )
}

/**
 * El backend valida la región contra un catálogo estricto de La Araucanía.
 * El geocodificador Android puede devolver variantes como "Araucanía",
 * "Región de La Araucanía" o "IX Región de La Araucanía"; se normalizan
 * al valor canónico aceptado por el contrato.
 */
internal fun String.normalizeAraucaniaRegion(): String {
    val trimmed = trim()
    if (trimmed.isEmpty()) return trimmed

    val normalized = trimmed
        .lowercase()
        .normalizeAccents()
        .replace(Regex("\\s+"), " ")

    val isAraucania = normalized == "araucania" ||
        normalized == "la araucania" ||
        normalized == "region de la araucania" ||
        normalized == "region de araucania" ||
        normalized == "ix region de la araucania" ||
        normalized == "ix region de araucania" ||
        normalized.contains("araucania")

    return if (isAraucania) ARAUCANIA_REGION_CANONICAL else trimmed
}

private fun String.normalizeAccents(): String = buildString(length) {
    for (char in java.text.Normalizer.normalize(this@normalizeAccents, java.text.Normalizer.Form.NFD)) {
        if (java.lang.Character.getType(char) != java.lang.Character.NON_SPACING_MARK.toInt()) {
            append(char)
        }
    }
}
