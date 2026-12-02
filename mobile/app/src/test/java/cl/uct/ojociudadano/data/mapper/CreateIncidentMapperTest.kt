package cl.uct.ojociudadano.data.mapper

import cl.uct.ojociudadano.data.model.CreateIncidentInput
import cl.uct.ojociudadano.data.model.CreateIncidentLocationInput
import org.junit.Assert.assertEquals
import org.junit.Test

class CreateIncidentMapperTest {

    @Test
    fun `toRequestDto trims fields and normalizes araucania region variants`() {
        val input = CreateIncidentInput(
            title = "  Poste caído ",
            description = "  Descripción  ",
            categoryId = " 11111111-1111-1111-1111-111111111111 ",
            location = CreateIncidentLocationInput(
                latitude = -38.7359,
                longitude = -72.5904,
                referenceAddress = " Frente a la plaza ",
                commune = " Temuco ",
                region = " IX Región de La Araucanía ",
                sector = " Centro "
            )
        )

        val dto = input.toRequestDto(" a0000000-0000-4000-8000-000000000001 ")

        assertEquals("Poste caído", dto.titulo)
        assertEquals("Descripción", dto.descripcion)
        assertEquals("11111111-1111-1111-1111-111111111111", dto.categoriaId)
        assertEquals("a0000000-0000-4000-8000-000000000001", dto.usuarioReportaId)
        assertEquals("Frente a la plaza", dto.ubicacion.direccionReferencia)
        assertEquals("Temuco", dto.ubicacion.comuna)
        assertEquals("La Araucanía", dto.ubicacion.region)
        assertEquals("Centro", dto.ubicacion.sector)
    }

    @Test
    fun `normalizeAraucaniaRegion keeps non araucania values`() {
        assertEquals("Otra Región", " Otra Región ".normalizeAraucaniaRegion())
        assertEquals("La Araucanía", "araucania".normalizeAraucaniaRegion())
        assertEquals("La Araucanía", "Región de la Araucanía".normalizeAraucaniaRegion())
    }
}
