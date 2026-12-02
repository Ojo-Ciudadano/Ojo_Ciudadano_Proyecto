package cl.uct.ojociudadano.ui.components

import cl.uct.ojociudadano.ui.admin.AdminIncidentScope
import org.junit.Assert.*
import org.junit.Test

class IncidentPresentationTest {
    @Test fun queryGroupsCoverTheCanonicalStatesWithoutTreatingUnknownAsOpenOrFinished() {
        assertEquals(listOf("Todos", "Abiertos", "Finalizados"), AdminIncidentScope.entries.map { it.label })
        for (name in listOf("Nuevo", "En revisión", "En atención")) {
            assertTrue(AdminIncidentScope.OPEN.includes(name))
            assertFalse(AdminIncidentScope.FINISHED.includes(name))
        }
        for (name in listOf("Resuelto", "Cerrado")) {
            assertTrue(AdminIncidentScope.FINISHED.includes(name))
            assertFalse(AdminIncidentScope.OPEN.includes(name))
        }
        for (name in listOf("", "Desconocido", "Todos", "Abiertos", "Sin clasificar", "Finalizados")) {
            assertTrue(AdminIncidentScope.ALL.includes(name))
            assertFalse(AdminIncidentScope.OPEN.includes(name))
            assertFalse(AdminIncidentScope.FINISHED.includes(name))
            assertEquals("Estado no disponible", incidentStatusLabel(name))
        }
    }
}
