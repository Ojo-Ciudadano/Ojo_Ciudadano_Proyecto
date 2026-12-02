package cl.uct.ojociudadano.ui.admin

import cl.uct.ojociudadano.data.mapper.toDomain
import cl.uct.ojociudadano.data.model.Category
import cl.uct.ojociudadano.data.model.CandidateUser
import cl.uct.ojociudadano.data.model.CreateIncidentInput
import cl.uct.ojociudadano.data.model.Incident
import cl.uct.ojociudadano.data.model.IncidentAssignment
import cl.uct.ojociudadano.data.model.IncidentFilters
import cl.uct.ojociudadano.data.model.IncidentLocation
import cl.uct.ojociudadano.data.model.IncidentStateHistory
import cl.uct.ojociudadano.data.model.Paginated
import cl.uct.ojociudadano.data.model.IncidentStatus
import cl.uct.ojociudadano.data.remote.error.ApiException
import cl.uct.ojociudadano.data.repository.IncidentRepository
import cl.uct.ojociudadano.domain.model.Evidence
import java.io.File
import java.io.IOException
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.test.StandardTestDispatcher
import kotlinx.coroutines.test.resetMain
import kotlinx.coroutines.test.runCurrent
import kotlinx.coroutines.test.runTest
import kotlinx.coroutines.test.setMain
import okhttp3.ResponseBody
import org.junit.After
import org.junit.Assert.*
import org.junit.Before
import org.junit.Test

@OptIn(ExperimentalCoroutinesApi::class)
class AdminStatisticsViewModelTest {
    @Before fun setUp() { Dispatchers.setMain(StandardTestDispatcher()) }
    @After fun tearDown() { Dispatchers.resetMain() }

    @Test fun completeSummaryDeduplicatesAndIncludesMissingValues() {
        val missing = incident.copy(id = "missing", category = incident.category.copy(name = ""),
            status = incident.status.copy(name = ""), location = incident.location.copy(commune = "  "))
        val summary = summarizeIncidents(listOf(incident, incident, missing))
        assertEquals(2, summary.total)
        assertEquals(mapOf("Nuevo" to 1, "Estado no disponible" to 1), summary.states)
        assertEquals(mapOf("Alumbrado" to 1, "Sin información" to 1), summary.categories)
        assertEquals(mapOf("Temuco" to 1, "Sin información" to 1), summary.communes)
        assertEquals(summary.total, summary.states.values.sum())
        assertEquals(summary.total, summary.categories.values.sum())
        assertEquals(summary.total, summary.communes.values.sum())
    }

    @Test fun missingRelationsAndCommuneFromJsonRemainCounted() {
        val json = """{"id":"id","titulo":"Título","descripcion":"Texto","usuarioReportaId":"user", "fechaCreacion":"date", "fechaActualizacion":"date", "categoria":{}, "estado":{}, "ubicacion":{}}"""
        val dto = com.google.gson.Gson().fromJson(json, cl.uct.ojociudadano.data.remote.dto.IncidentDto::class.java)
        val summary = summarizeIncidents(listOf(dto.toDomain()))
        assertEquals(1, summary.total)
        assertEquals(mapOf("Estado no disponible" to 1), summary.states)
        assertEquals(mapOf("Sin información" to 1), summary.categories)
        assertEquals(mapOf("Sin información" to 1), summary.communes)
        val absent = com.google.gson.Gson().fromJson(json.replace("\"categoria\":{}", "\"categoria\":null").replace("\"estado\":{}", "\"estado\":null").replace("\"ubicacion\":{}", "\"ubicacion\":null"), cl.uct.ojociudadano.data.remote.dto.IncidentDto::class.java)
        assertEquals(1, summarizeIncidents(listOf(absent.toDomain())).total)
    }

    @Test fun emptySummaryHasNoInventedGroups() {
        assertEquals(IncidentStatistics(0, emptyMap(), emptyMap(), emptyMap()), summarizeIncidents(emptyList()))
    }

    @Test fun loadRefreshFailureAndManualRetryDoNotExposeOldCounts() = runTest {
        val repository = Repository()
        val vm = AdminStatisticsViewModel(repository)
        runCurrent()
        assertEquals(1, (vm.state.value as AdminStatisticsState.Ready).summary.total)
        assertEquals(listOf(IncidentFilters()), repository.requestedFilters)
        repository.failure = IOException("private server")
        vm.refresh()
        assertEquals(AdminStatisticsState.Loading, vm.state.value)
        runCurrent()
        assertTrue(vm.state.value is AdminStatisticsState.Error)
        assertFalse((vm.state.value as AdminStatisticsState.Error).message.contains("private server"))
        repository.failure = null
        repository.rows = emptyList()
        vm.refresh()
        runCurrent()
        assertEquals(0, (vm.state.value as AdminStatisticsState.Ready).summary.total)
    }

    @Test fun repeatedRefreshDuringLoadUsesOneRequest() = runTest {
        val pending = CompletableDeferred<List<Incident>>()
        val repository = Repository().apply { response = pending }
        val vm = AdminStatisticsViewModel(repository)
        repeat(4) { vm.refresh() }
        runCurrent()
        assertEquals(1, repository.calls)
        pending.complete(listOf(incident))
        runCurrent()
        assertTrue(vm.state.value is AdminStatisticsState.Ready)
    }

    private class Repository : IncidentRepository {
        override suspend fun updateStatus(incidentId: String, status: String, observation: String): cl.uct.ojociudadano.data.model.Incident = error("Unused")

        var calls = 0
        var rows = listOf(incident)
        var failure: Exception? = null
        var response: CompletableDeferred<List<Incident>>? = null
        var cancelled = false
        val requestedFilters = mutableListOf<IncidentFilters>()
        override suspend fun getIncidents(filters: IncidentFilters): List<Incident> {
            calls++
            requestedFilters += filters
            failure?.let { throw it }
            return try {
                response?.await() ?: rows
            } catch (exception: kotlin.coroutines.cancellation.CancellationException) {
                cancelled = true
                throw exception
            }
        }
        override suspend fun getCurrentUserIncidents(): List<Incident> = error("Must not query own incidents")
        override suspend fun getIncidentById(id: String): Incident = error("Must not query detail")
        override suspend fun createIncident(input: CreateIncidentInput): Incident = error("Unused")
        override suspend fun uploadEvidence(incidenteId: String, file: File, mimeType: String): Evidence = error("Unused")
        override suspend fun getEvidencesByIncident(incidenteId: String): List<Evidence> = error("Must not query photos")
        override suspend fun getEvidenceById(id: String): Evidence = error("Unused")
        override suspend fun downloadEvidenceFile(id: String): ResponseBody = error("Unused")

        override suspend fun getIncidentHistory(incidentId: String): List<IncidentStateHistory> = error("Unused")

        override suspend fun assignResponsible(
            incidentId: String,
            assignedUserId: String
        ): IncidentAssignment = error("Unused")

        override suspend fun updatePriority(incidentId: String, priorityLevel: Int): Incident = error("Unused")

        override suspend fun getCandidates(page: Int?, limit: Int?): Paginated<CandidateUser> = error("Unused")
    }

    private companion object {
        val incident = Incident(
            "real-id", "Luminaria", "Sin iluminación",
            Category("category", "Alumbrado", "", 1, false, null),
            IncidentStatus("status", "Nuevo", 1),
            IncidentLocation("location", -38.7, -72.5, "Plaza", "Temuco", "Araucanía", "Centro"),
            "another-citizen", null, "2026-11-02T12:00:00Z", "2026-11-02T12:00:00Z"
        )
    }
}
