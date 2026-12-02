package cl.uct.ojociudadano.ui.reports

import androidx.activity.ComponentActivity
import androidx.compose.runtime.remember
import androidx.compose.ui.test.*
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import cl.uct.ojociudadano.data.model.*
import cl.uct.ojociudadano.data.remote.error.ApiException
import cl.uct.ojociudadano.data.repository.CategoryRepository
import cl.uct.ojociudadano.data.repository.IncidentRepository
import cl.uct.ojociudadano.domain.model.Evidence
import cl.uct.ojociudadano.ui.admin.AdminIncidentsScreen
import cl.uct.ojociudadano.ui.admin.AdminIncidentsViewModel
import cl.uct.ojociudadano.ui.theme.OjoCiudadanoTheme
import java.time.Instant
import org.junit.Assert.assertEquals
import org.junit.Rule
import org.junit.Test

class IncidentBrowsingTest {
    @get:Rule val compose = createAndroidComposeRule<ComponentActivity>()
    private val repository = Repository()
    private val categories = object : CategoryRepository {
        override suspend fun getCategories() = listOf(category)
    }
    private lateinit var reportsModel: ReportsViewModel

    private fun show(onOpen: (String) -> Unit = {}, onBack: () -> Unit = {}) {
        compose.setContent {
            reportsModel = remember { ReportsViewModel(repository, categories) }
            OjoCiudadanoTheme { ReportsScreen(onBack = onBack, onIncidentClick = onOpen, reportsViewModel = reportsModel) }
        }
    }

    @Test fun refreshLoadsReportsCreatedSinceOpeningTheList() {
        show()
        compose.onNodeWithText("Todos los incidentes").performClick()
        compose.onNodeWithText("No hay incidentes en esta sección.").assertIsDisplayed()
        compose.runOnIdle { repository.other = true }
        compose.onNodeWithText("Actualizar").performClick()
        compose.onNodeWithText("Luminaria de prueba").assertIsDisplayed()
    }

    @Test fun emptyAndErrorKeepTabsRetryAndBackAvailable() {
        repository.failAll = true
        var backs = 0
        show(onBack = { backs++ })
        compose.onNodeWithText("No hay incidentes en esta sección.").assertIsDisplayed()
        compose.onNodeWithText("Todos los incidentes").performClick()
        compose.onNodeWithText("El servicio de incidentes no está disponible (HTTP 503). Intenta más tarde.").assertIsDisplayed()
        compose.onNodeWithText("No hay incidentes en esta sección.").assertDoesNotExist()
        repository.failAll = false
        compose.onNodeWithText("Reintentar").performScrollTo().performClick()
        compose.onNodeWithText("No hay incidentes en esta sección.").assertIsDisplayed()
        compose.onNodeWithText("Mis incidentes").performClick()
        compose.onNodeWithContentDescription("Volver").performClick()
        assertEquals(1, backs)
    }

    @Test fun authorizedOtherCitizenReportOpensSelectedDetailAndDisappearsInMine() {
        repository.other = true
        var opened = ""
        show(onOpen = { opened = it })
        compose.onNodeWithText("Todos los incidentes").performClick()
        compose.onNodeWithText("Luminaria de prueba").performScrollTo().performClick()
        assertEquals("test-incident", opened)
        compose.onNodeWithText("Mis incidentes").performClick()
        compose.onNodeWithText("Luminaria de prueba").assertDoesNotExist()
    }

    @Test fun pullRefreshWorksWithEmptyMineAndShortAllList() {
        show()
        compose.onNodeWithText("No hay incidentes en esta sección.").assertIsDisplayed()
        val beforeMine = repository.mineCalls
        compose.onNodeWithTag("reports_refresh").performTouchInput { swipeDown() }
        compose.waitForIdle()
        assertEquals(beforeMine + 1, repository.mineCalls)
        compose.onNodeWithText("Todos los incidentes").performClick()
        compose.runOnIdle { repository.other = true }
        compose.onNodeWithTag("reports_refresh").performTouchInput { swipeDown() }
        compose.onNodeWithText("Luminaria de prueba").assertIsDisplayed()
        val beforeAll = repository.allCalls
        compose.onNodeWithTag("reports_refresh").performTouchInput { swipeDown() }
        compose.waitForIdle()
        assertEquals(beforeAll + 1, repository.allCalls)
    }

    @Test fun citizenFindsMineOutsideFirstBlockWithFiltersAndCanScrollAfterClearing() {
        repository.rows = paginationRows() + incident.copy(id = "other-match", title = "Coincidencia ajena")
        show()
        waitForText("Incidente 0")
        compose.onNodeWithText("Filtrar").performClick()
        selectOption("Categorías", "Alumbrado")
        selectOption("Más recientes", "Última semana")

        searchFor("coincidencia")
        waitForText("Coincidencia distante")
        compose.onNodeWithText("Coincidencia ajena").assertDoesNotExist()
        val before = repository.mineCalls
        compose.onNodeWithTag("reports_refresh").performTouchInput { swipeDown() }
        compose.waitUntil(5_000) { repository.mineCalls == before + 1 }
        waitForText("Coincidencia distante")

        compose.onNodeWithText("Limpiar").performClick()
        waitForText("Incidente 0")
        compose.onNodeWithText("Última semana").assertIsDisplayed()
        compose.onNodeWithTag("incident_list").performScrollToIndex(INCIDENT_PAGE_SIZE)
        compose.waitUntil(5_000) { reportsModel.listing.value.incidents.size == INCIDENT_PAGE_SIZE + 1 }
        compose.onNodeWithTag("incident_list").performScrollToNode(hasText("Coincidencia distante"))
        compose.onNodeWithText("Coincidencia distante").assertIsDisplayed()
    }

    @Test fun emptySearchUsesTheStandardStateAndResetsItsFilters() {
        repository.rows = paginationRows()
        show()
        waitForText("Incidente 0")

        searchFor("sin coincidencias")
        waitForText("No se encontraron incidentes con esta búsqueda.")
        compose.onNodeWithText("Restablecer filtros").performScrollTo().performClick()

        waitForText("Incidente 0")
        compose.onNodeWithText("No se encontraron incidentes con esta búsqueda.").assertDoesNotExist()
    }

    @Test fun administratorSearchAndClearPreserveFiltersAndLoadAnotherBlock() {
        repository.rows = paginationRows() + incident.copy(
            id = "outside-commune", title = "Coincidencia en otra comuna",
            location = incident.location.copy(commune = "Villarrica")
        )
        lateinit var model: AdminIncidentsViewModel
        compose.setContent {
            model = remember { AdminIncidentsViewModel(repository, categories) }
            OjoCiudadanoTheme { AdminIncidentsScreen({}, {}, adminIncidentsViewModel = model) }
        }
        waitForText("Incidente 0")
        compose.onNodeWithText("Filtrar por estado, categoría o comuna").performScrollTo().performClick()
        selectOption("Estado", "Nuevo", scroll = true)
        selectOption("Categoría", "Alumbrado", scroll = true)
        selectOption("Comuna", "Temuco", scroll = true)

        searchFor("coincidencia")
        waitForText("Coincidencia distante")
        compose.onNodeWithText("Coincidencia en otra comuna").assertDoesNotExist()
        compose.onNodeWithText("Limpiar").performClick()
        waitForText("Incidente 0")
        val filters = IncidentFilters("status", "category", "Temuco")
        compose.runOnIdle { assertEquals(filters, model.state.value.filters) }
        compose.onNodeWithTag("incident_list").performScrollToIndex(INCIDENT_PAGE_SIZE - 1)
        compose.waitUntil(5_000) { model.state.value.listing.incidents.size == INCIDENT_PAGE_SIZE + 1 }
        compose.onNodeWithTag("incident_list").performScrollToNode(hasText("Coincidencia distante"))
        compose.onNodeWithText("Coincidencia distante").assertIsDisplayed()
    }

    private fun selectOption(label: String, option: String, scroll: Boolean = false) {
        val selector = compose.onNode(hasText(label) and hasClickAction())
        if (scroll) selector.performScrollTo()
        selector.performClick()
        compose.onNode(hasText(option) and hasAnyAncestor(isPopup())).performClick()
    }

    private fun searchFor(text: String) {
        val searchField = compose.onNode(hasText("Buscar incidentes") and hasSetTextAction())
        searchField.performTextInput(text)
        searchField.performImeAction()
    }

    private fun waitForText(text: String) {
        compose.waitUntil(5_000) { compose.onAllNodesWithText(text).fetchSemanticsNodes().isNotEmpty() }
        compose.onNodeWithText(text).assertIsDisplayed()
    }

    private fun paginationRows(): List<Incident> {
        val now = Instant.now().toString()
        return List(INCIDENT_PAGE_SIZE) { index ->
            incident.copy(id = "incident-$index", title = "Incidente $index", reporterUserId = "current-citizen", createdAt = now)
        } + incident.copy(id = "distant", title = "Coincidencia distante", reporterUserId = "current-citizen", createdAt = now)
    }

    private class Repository : IncidentRepository {
        override suspend fun updateStatus(incidentId: String, status: String, observation: String): cl.uct.ojociudadano.data.model.Incident = error("Unused")

        @Volatile var failAll = false
        var other = false
        var rows: List<Incident>? = null
        @Volatile
        var mineCalls = 0
        var allCalls = 0
        override suspend fun getCurrentUserIncidents(): List<Incident> {
            mineCalls++
            return rows.orEmpty().filter { it.reporterUserId == "current-citizen" }
        }
        override suspend fun getIncidents(filters: IncidentFilters): List<Incident> {
            allCalls++
            if (failAll) throw ApiException.Http(503, emptyList(), null, null)
            val visible = rows ?: if (other) listOf(incident) else emptyList()
            return visible.filter {
                (filters.estadoId == null || it.status.id == filters.estadoId) &&
                    (filters.categoriaId == null || it.category.id == filters.categoriaId) &&
                    (filters.comuna == null || it.location.commune == filters.comuna)
            }
        }
        override suspend fun getIncidentById(id: String): Incident = error("Unused")
        override suspend fun createIncident(input: CreateIncidentInput): Incident = error("Unused")
        override suspend fun uploadEvidence(incidenteId: String, file: java.io.File, mimeType: String): Evidence = error("Unused")
        override suspend fun getEvidencesByIncident(incidenteId: String) = emptyList<Evidence>()
        override suspend fun getEvidenceById(id: String): Evidence = error("Unused")
        override suspend fun downloadEvidenceFile(id: String): okhttp3.ResponseBody = error("Unused")
        override suspend fun getIncidentHistory(incidentId: String): List<IncidentStateHistory> = error("Unused")
        override suspend fun assignResponsible(incidentId: String, assignedUserId: String): IncidentAssignment = error("Unused")
        override suspend fun updatePriority(incidentId: String, priorityLevel: Int): Incident = error("Unused")
        override suspend fun getCandidates(page: Int?, limit: Int?): Paginated<CandidateUser> = error("Unused")
    }

    private companion object {
        val category = Category("category", "Alumbrado", "", 1, false, null)
        val incident = Incident(
            "test-incident", "Luminaria de prueba", "Evidencia utilizada exclusivamente en pruebas",
            category, IncidentStatus("status", "Nuevo", 1),
            IncidentLocation("location", -38.7, -72.5, "Plaza", "Temuco", "Araucanía", "Centro"),
            "another-citizen", null, "2026-10-28T12:00:00Z", "2026-10-28T12:00:00Z"
        )
    }
}
