package cl.uct.ojociudadano.ui.reports

import cl.uct.ojociudadano.ui.home.HomeViewModel
import cl.uct.ojociudadano.data.remote.error.ApiException
import cl.uct.ojociudadano.data.model.Category
import cl.uct.ojociudadano.data.model.CreateIncidentInput
import cl.uct.ojociudadano.data.model.CandidateUser
import cl.uct.ojociudadano.data.model.Incident
import cl.uct.ojociudadano.data.model.IncidentAssignment
import cl.uct.ojociudadano.data.model.IncidentFilters
import cl.uct.ojociudadano.data.model.IncidentLocation
import cl.uct.ojociudadano.data.model.IncidentStatus
import cl.uct.ojociudadano.data.model.IncidentStateHistory
import cl.uct.ojociudadano.data.model.Paginated
import cl.uct.ojociudadano.data.repository.CategoryRepository
import cl.uct.ojociudadano.data.repository.IncidentRepository
import cl.uct.ojociudadano.data.session.SessionRequiredException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.test.UnconfinedTestDispatcher
import kotlinx.coroutines.test.advanceTimeBy
import kotlinx.coroutines.test.resetMain
import kotlinx.coroutines.test.runCurrent
import kotlinx.coroutines.test.runTest
import kotlinx.coroutines.test.setMain
import org.junit.After
import org.junit.Assert.*
import org.junit.Before
import org.junit.Test

@OptIn(ExperimentalCoroutinesApi::class)
class ReportsViewModelTest {
    @Before fun setUp() { Dispatchers.setMain(UnconfinedTestDispatcher()) }
    @After fun tearDown() { Dispatchers.resetMain() }

    @Test
    fun `my reports uses current user query and preserves filters`() = runTest {
        val repository = FakeIncidents()
        val viewModel = viewModel(repository)

        assertEquals(1, repository.userQueryCount)
        assertEquals(listOf(incident), viewModel.listing.value.incidents)
        assertEquals(IncidentsUiState.Success, viewModel.listing.value.status)
        viewModel.filterIncidents(category.id, DateFilter.RECENT)
        assertEquals(listOf(incident), viewModel.listing.value.incidents)
    }

    @Test
    fun `session failure clears previously loaded incidents and filter source`() = runTest {
        val repository = FakeIncidents()
        val viewModel = viewModel(repository)
        repository.failure = SessionRequiredException()

        viewModel.loadIncidents()

        assertTrue(viewModel.listing.value.incidents.isEmpty())
        assertEquals(IncidentsUiState.Error(repository.failure!!.incidentMessage()), viewModel.listing.value.status)
        viewModel.filterIncidents(null, DateFilter.RECENT)
        assertTrue(viewModel.listing.value.incidents.isEmpty())
    }

    @Test
    fun `no incidents for current user produces empty state`() = runTest {
        val viewModel = viewModel(FakeIncidents(emptyList()))
        assertEquals(IncidentsUiState.Empty, viewModel.listing.value.status)
        assertTrue(viewModel.listing.value.incidents.isEmpty())
    }

    @Test fun `all and mine switch endpoints and never retain other scope rows`() = runTest {
        val repository = FakeIncidents()
        val model = viewModel(repository)
        model.selectScope(IncidentScope.ALL)
        assertEquals(1, repository.allQueryCount)
        assertEquals(2, model.listing.value.incidents.size)
        model.selectScope(IncidentScope.MINE)
        assertEquals(listOf(incident), model.listing.value.incidents)
        repository.failure = ApiException.Http(403, emptyList(), null, null)
        model.selectScope(IncidentScope.ALL)
        assertTrue(model.listing.value.incidents.isEmpty())
        assertTrue(model.listing.value.status is IncidentsUiState.Error)
    }

    @Test fun `changing scope cancels pending load and removes previous rows while loading`() = runTest {
        val repository = FakeIncidents()
        val model = viewModel(repository)
        val pending = kotlinx.coroutines.CompletableDeferred<List<Incident>>()
        repository.pendingAll = pending
        model.selectScope(IncidentScope.ALL)
        assertEquals(IncidentsUiState.Loading, model.listing.value.status)
        assertTrue(model.listing.value.incidents.isEmpty())
        model.selectScope(IncidentScope.MINE)
        pending.complete(listOf(incident.copy(reporterUserId = "other-user")))
        assertEquals(listOf(incident), model.listing.value.incidents)
        assertEquals(IncidentsUiState.Success, model.listing.value.status)
    }

    @Test fun `network and server failures never become empty results on home or lists`() = runTest {
        val failures = listOf(
            ApiException.Network(java.io.IOException()),
            ApiException.Http(401, emptyList(), null, null),
            ApiException.Http(403, emptyList(), null, null),
            ApiException.Http(500, listOf("private database host"), null, null),
            ApiException.Http(503, emptyList(), null, null),
            ApiException.Unexpected(IllegalStateException("invalid JSON")),
            SessionRequiredException()
        )
        failures.forEach { failure ->
            val repository = FakeIncidents().apply { this.failure = failure }
            val model = viewModel(repository)
            val home = HomeViewModel(repository)
            assertEquals(IncidentsUiState.Error(failure.incidentMessage()), model.listing.value.status)
            assertEquals(IncidentsUiState.Error(failure.incidentMessage()), home.uiState.value)
            assertTrue(home.incidents.value.isEmpty())
            assertFalse(failure.incidentMessage().contains("private database host"))
        }
    }

    @Test fun `home only queries own incidents and distinguishes successful empty response`() = runTest {
        val repository = FakeIncidents(emptyList())
        val home = HomeViewModel(repository)
        assertEquals(1, repository.userQueryCount)
        assertEquals(0, repository.allQueryCount)
        assertEquals(IncidentsUiState.Empty, home.uiState.value)
    }

    @Test fun `detail loads selected incident and clears it on failure`() = runTest {
        val repository = FakeIncidents()
        val detail = IncidentDetailViewModel(repository, "selected-id")
        assertEquals("selected-id", detail.state.value.incident?.id)
        assertEquals(1, repository.detailQueryCount)
        repository.failure = ApiException.Http(404, emptyList(), null, null)
        detail.load()
        assertNull(detail.state.value.incident)
        assertTrue(detail.state.value.status is IncidentsUiState.Error)
        assertEquals(2, repository.detailQueryCount)
    }

    @Test fun `detail rejects a blank incident identifier without querying the backend`() = runTest {
        val repository = FakeIncidents()

        val detail = IncidentDetailViewModel(repository, "   ")

        assertNull(detail.state.value.incident)
        assertEquals(
            IncidentsUiState.Error(INVALID_INCIDENT_ID_MESSAGE),
            detail.state.value.status
        )
        assertEquals(0, repository.detailQueryCount)
    }

    @Test fun `invalid date cannot crash filtering and filters survive reload`() = runTest {
        val model = viewModel(FakeIncidents(listOf(incident.copy(createdAt = "invalid"))))
        model.filterIncidents(category.id, DateFilter.TODAY)
        assertTrue(model.listing.value.incidents.isEmpty())
        model.loadIncidents()
        assertTrue(model.listing.value.incidents.isEmpty())
        model.filterIncidents(null, DateFilter.RECENT)
        assertEquals(1, model.listing.value.incidents.size)
    }

    @Test fun `mine search combines category and date over the entire authorized response`() = runTest {
        val today = java.time.Instant.now().toString()
        val firstPage = List(INCIDENT_PAGE_SIZE) { incident.copy(id = "row-$it", createdAt = today) }
        val matching = incident.copy(id = "match", description = "Bache en el acceso", createdAt = today)
        val otherCategory = matching.copy(id = "category", category = category.copy(id = "another"))
        val old = matching.copy(id = "old", createdAt = "2020-01-01T00:00:00Z")
        val repository = FakeIncidents(firstPage + listOf(otherCategory, old, matching))
        val model = viewModel(repository)

        model.filterIncidents(category.id, DateFilter.WEEK)
        model.changeSearch("bache")
        advanceTimeBy(SEARCH_DEBOUNCE_MS)
        runCurrent()
        assertEquals(listOf(matching), model.listing.value.incidents)
        assertEquals(1, repository.userQueryCount)
        assertEquals(0, repository.allQueryCount)

        model.refresh()
        assertEquals(listOf(matching), model.listing.value.incidents)
        assertEquals("bache", model.listing.value.searchText)
        assertEquals(2, repository.userQueryCount)
        model.clearSearch()
        assertEquals(firstPage, model.listing.value.incidents)
        model.loadNextPage()
        assertEquals(firstPage + matching, model.listing.value.incidents)
    }

    @Test fun `manual refresh keeps mine scope and category date filters after failure and retry`() = runTest {
        val repository = FakeIncidents()
        val model = viewModel(repository)
        model.filterIncidents(category.id, DateFilter.TODAY)
        repository.failure = ApiException.Network(java.io.IOException())
        model.refresh()
        assertTrue(model.listing.value.status is IncidentsUiState.Error)
        assertFalse(model.listing.value.isRefreshing)
        assertTrue(model.listing.value.incidents.isEmpty())
        repository.failure = null
        model.refresh()
        assertEquals(3, repository.userQueryCount)
        assertEquals(0, repository.allQueryCount)
        assertEquals(IncidentScope.MINE, model.scope.value)
        assertTrue(model.listing.value.incidents.isEmpty())
        model.filterIncidents(category.id, DateFilter.RECENT)
        assertEquals(listOf(incident), model.listing.value.incidents)
    }

    @Test fun `repeated refreshes keep rows and a scope change supersedes pending response`() = runTest {
        val repository = FakeIncidents()
        val model = viewModel(repository)
        model.selectScope(IncidentScope.ALL)
        val rows = model.listing.value.incidents
        val pending = kotlinx.coroutines.CompletableDeferred<List<Incident>>()
        repository.pendingAll = pending
        repeat(4) { model.refresh() }
        assertEquals(2, repository.allQueryCount)
        assertEquals(rows, model.listing.value.incidents)
        assertTrue(model.listing.value.isRefreshing)
        model.selectScope(IncidentScope.MINE)
        pending.complete(listOf(incident.copy(id = "stale")))
        assertEquals(listOf(incident), model.listing.value.incidents)
        assertFalse(model.listing.value.isRefreshing)
    }

    @Test fun `refresh failure retains visible content and retry replaces it`() = runTest {
        val repository = FakeIncidents()
        val model = viewModel(repository)
        repository.failure = ApiException.Network(java.io.IOException())
        model.refresh()
        assertEquals(listOf(incident), model.listing.value.incidents)
        assertTrue(model.listing.value.status is IncidentsUiState.Error)
        assertFalse(model.listing.value.isRefreshing)
        repository.failure = null
        model.refresh()
        assertEquals(IncidentsUiState.Success, model.listing.value.status)
    }

    @Test fun `filters selected during refresh are applied to the new backend response`() = runTest {
        val repository = FakeIncidents()
        val model = viewModel(repository)
        model.selectScope(IncidentScope.ALL)
        val pending = kotlinx.coroutines.CompletableDeferred<List<Incident>>()
        repository.pendingAll = pending
        model.refresh()
        model.filterIncidents(category.id, DateFilter.TODAY)
        pending.complete(listOf(incident, incident.copy(id = "today", createdAt = java.time.Instant.now().toString()),
            incident.copy(id = "other-category", category = category.copy(id = "other"), createdAt = java.time.Instant.now().toString())))
        assertEquals(listOf("today"), model.listing.value.incidents.map { it.id })
        assertFalse(model.listing.value.isRefreshing)
    }

    @Test fun `late non cooperative response cannot overwrite new scope`() = runTest {
        val repository = FakeIncidents()
        val model = viewModel(repository)
        val pending = kotlinx.coroutines.CompletableDeferred<List<Incident>>()
        repository.pendingAll = pending
        repository.ignoreCancellation = true
        model.selectScope(IncidentScope.ALL)
        model.selectScope(IncidentScope.MINE)
        pending.complete(listOf(incident.copy(id = "stale")))
        assertEquals(listOf(incident), model.listing.value.incidents)
        assertEquals(IncidentScope.MINE, model.scope.value)
    }

    @Test fun `older detail success cannot replace a newer refresh`() = runTest {
        val pending = kotlinx.coroutines.CompletableDeferred<Incident>()
        val repository = FakeIncidents().apply { pendingDetail = pending }
        val model = IncidentDetailViewModel(repository, "selected-id")
        repository.pendingDetail = null
        repository.failure = ApiException.Http(404, emptyList(), null, null)
        model.load()
        pending.complete(incident.copy(id = "stale"))
        assertNull(model.state.value.incident)
        assertTrue(model.state.value.status is IncidentsUiState.Error)
    }

    @Test fun `older detail error cannot replace a newer successful refresh`() = runTest {
        val pending = kotlinx.coroutines.CompletableDeferred<Incident>()
        val repository = FakeIncidents().apply { pendingDetail = pending }
        val model = IncidentDetailViewModel(repository, "selected-id")
        repository.pendingDetail = null
        model.load()
        pending.completeExceptionally(java.io.IOException("old request failed"))
        assertEquals("selected-id", model.state.value.incident?.id)
        assertEquals(IncidentsUiState.Success, model.state.value.status)
    }

    @Test fun `older home response cannot replace a newer refresh`() = runTest {
        val pending = kotlinx.coroutines.CompletableDeferred<List<Incident>>()
        val repository = FakeIncidents().apply { pendingMine = pending }
        val model = HomeViewModel(repository)
        repository.pendingMine = null
        model.loadIncidents()
        pending.complete(listOf(incident.copy(id = "stale")))
        assertEquals(listOf(incident), model.incidents.value)
    }

    @Test fun `older home error cannot remove a newer successful refresh`() = runTest {
        val pending = kotlinx.coroutines.CompletableDeferred<List<Incident>>()
        val repository = FakeIncidents().apply { pendingMine = pending }
        val model = HomeViewModel(repository)
        repository.pendingMine = null
        model.loadIncidents()
        pending.completeExceptionally(java.io.IOException("old request failed"))
        assertEquals(listOf(incident), model.incidents.value)
        assertEquals(IncidentsUiState.Success, model.uiState.value)
    }

    private fun viewModel(repository: IncidentRepository) = ReportsViewModel(
        repository,
        object : CategoryRepository {
            override suspend fun getCategories() = listOf(category)
        },
        worker = Dispatchers.Main.immediate
    )

    private class FakeIncidents(val incidents: List<Incident> = listOf(incident)) : IncidentRepository {
        override suspend fun updateStatus(incidentId: String, status: String, observation: String): cl.uct.ojociudadano.data.model.Incident = error("Unused")

        override suspend fun uploadEvidence(incidenteId: String, file: java.io.File, mimeType: String): cl.uct.ojociudadano.domain.model.Evidence = error("Unused")
        override suspend fun getEvidencesByIncident(incidenteId: String): List<cl.uct.ojociudadano.domain.model.Evidence> = error("Unused")
        override suspend fun getEvidenceById(id: String): cl.uct.ojociudadano.domain.model.Evidence = error("Unused")
        override suspend fun downloadEvidenceFile(id: String): okhttp3.ResponseBody = error("Unused")
        var pendingMine: kotlinx.coroutines.CompletableDeferred<List<Incident>>? = null
        var pendingDetail: kotlinx.coroutines.CompletableDeferred<Incident>? = null
        var userQueryCount = 0
        var failure: Exception? = null
        override suspend fun getCurrentUserIncidents(): List<Incident> {
            userQueryCount++
            pendingMine?.let { pending ->
                return kotlinx.coroutines.withContext(kotlinx.coroutines.NonCancellable) { pending.await() }
            }
            failure?.let { throw it }
            return incidents
        }
        var allQueryCount = 0
        var ignoreCancellation = false
        var pendingAll: kotlinx.coroutines.CompletableDeferred<List<Incident>>? = null
        override suspend fun getIncidents(filters: IncidentFilters): List<Incident> {
            allQueryCount++
            pendingAll?.let { pending ->
                return if (ignoreCancellation) kotlinx.coroutines.withContext(kotlinx.coroutines.NonCancellable) { pending.await() }
                else pending.await()
            }
            failure?.let { throw it }
            return incidents + incident.copy(id = "other", reporterUserId = "other-user")
        }
        var detailQueryCount = 0
        override suspend fun getIncidentById(id: String): Incident {
            detailQueryCount++
            pendingDetail?.let { pending ->
                return kotlinx.coroutines.withContext(kotlinx.coroutines.NonCancellable) { pending.await() }
            }
            failure?.let { throw it }
            return incident.copy(id = id)
        }
        override suspend fun createIncident(input: CreateIncidentInput): Incident = error("Unused")

        override suspend fun getIncidentHistory(incidentId: String): List<IncidentStateHistory> {
            throw NotImplementedError()
        }

        override suspend fun assignResponsible(
            incidentId: String,
            assignedUserId: String
        ): IncidentAssignment {
            throw NotImplementedError()
        }

        override suspend fun updatePriority(incidentId: String, priorityLevel: Int): Incident {
            throw NotImplementedError()
        }

        override suspend fun getCandidates(page: Int?, limit: Int?): Paginated<CandidateUser> {
            throw NotImplementedError()
        }
    }

    private companion object {
        val category = Category("category", "Alumbrado", "", 1, false, null)
        val incident = Incident(
            id = "incident", title = "Poste", description = "Poste caído", category = category,
            status = IncidentStatus("status", "Nuevo", 1),
            location = IncidentLocation("location", -38.7, -72.5, "Plaza", "Temuco", "Araucanía", "Centro"),
            reporterUserId = "a0000000-0000-4000-8000-000000000001", priorityLevel = null,
            createdAt = "2026-10-26T00:00:00Z", updatedAt = "2026-10-26T00:00:00Z"
        )
    }
}
