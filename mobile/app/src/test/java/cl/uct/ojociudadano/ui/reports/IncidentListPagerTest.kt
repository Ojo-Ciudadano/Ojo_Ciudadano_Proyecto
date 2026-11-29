package cl.uct.ojociudadano.ui.reports

import cl.uct.ojociudadano.data.model.Category
import cl.uct.ojociudadano.data.model.Incident
import cl.uct.ojociudadano.data.model.IncidentLocation
import cl.uct.ojociudadano.data.model.IncidentStatus
import java.io.IOException
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.NonCancellable
import kotlinx.coroutines.test.StandardTestDispatcher
import kotlinx.coroutines.test.advanceTimeBy
import kotlinx.coroutines.test.runCurrent
import kotlinx.coroutines.test.runTest
import kotlinx.coroutines.withContext
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

@OptIn(ExperimentalCoroutinesApi::class)
class IncidentListPagerTest {
    @Test fun `search debounces and checks title description and sector beyond the first page`() = runTest {
        val pager = IncidentListPager(backgroundScope, StandardTestDispatcher(testScheduler))
        val original = List(INCIDENT_PAGE_SIZE) { incident(it) }
        val title = incident(20).copy(title = "Árbol caído")
        val description = incident(21).copy(description = "Ramas del árbol")
        val sector = incident(22).copy(location = title.location.copy(sector = "Parque del Árbol"))
        var fetches = 0
        pager.load(refresh = false) { fetches++; original + listOf(title, description, sector) }
        runCurrent()
        assertEquals(original, pager.state.value.incidents)

        pager.changeSearch("ar")
        advanceTimeBy(SEARCH_DEBOUNCE_MS / 2)
        pager.changeSearch(" ARBOL ")
        advanceTimeBy(SEARCH_DEBOUNCE_MS - 1)
        assertEquals(IncidentsUiState.Loading, pager.state.value.status)
        advanceTimeBy(1)
        runCurrent()
        assertEquals(listOf(title, description, sector), pager.state.value.incidents)
        assertNull(pager.state.value.nextPage)

        pager.changeSearch("ninguna coincidencia")
        advanceTimeBy(SEARCH_DEBOUNCE_MS)
        runCurrent()
        assertEquals(IncidentsUiState.Empty, pager.state.value.status)
        pager.changeSearch("", immediately = true)
        runCurrent()
        assertEquals(original, pager.state.value.incidents)
        assertEquals(2, pager.state.value.nextPage)
        assertEquals(1, fetches)
    }

    @Test fun `late response from superseded filters cannot publish rows or reset pagination`() = runTest {
        val pager = IncidentListPager(backgroundScope, StandardTestDispatcher(testScheduler))
        val previous = CompletableDeferred<List<Incident>>()
        pager.load(refresh = false) { withContext(NonCancellable) { previous.await() } }
        runCurrent()
        pager.changeSearch("definitivo")
        pager.load(refresh = false, replaceQuery = true) { listOf(incident(1).copy(title = "Definitivo")) }
        runCurrent()
        val current = pager.state.value
        assertEquals(listOf("1"), current.incidents.map { it.id })
        previous.complete(List(45) { incident(it).copy(title = "Definitivo de la consulta anterior") })
        runCurrent()
        assertEquals(current, pager.state.value)
    }

    @Test fun `additional pages are deduplicated and stop at the last computed page`() = runTest {
        val pager = IncidentListPager(backgroundScope, StandardTestDispatcher(testScheduler))
        val rows = List(2 * INCIDENT_PAGE_SIZE + 1) { incident(it) }
        pager.load(refresh = false) { rows.take(INCIDENT_PAGE_SIZE) + rows }
        runCurrent()
        val firstPage = pager.state.value.incidents
        assertEquals(rows.take(INCIDENT_PAGE_SIZE), firstPage)

        repeat(3) { pager.loadNextPage() }
        assertTrue(pager.state.value.isLoadingMore)
        assertEquals(firstPage, pager.state.value.incidents)
        runCurrent()
        assertEquals(rows.take(INCIDENT_PAGE_SIZE * 2), pager.state.value.incidents)
        assertEquals(3, pager.state.value.nextPage)
        pager.loadNextPage()
        runCurrent()
        assertEquals(rows, pager.state.value.incidents)
        assertNull(pager.state.value.nextPage)
        val finished = pager.state.value
        pager.loadNextPage()
        runCurrent()
        assertEquals(finished, pager.state.value)
    }

    @Test fun `failed append holds rows and retries the same page for the active text and filter`() = runTest {
        val requested = mutableListOf<Int>()
        var failNextPage = true
        val pager = IncidentListPager(backgroundScope, StandardTestDispatcher(testScheduler), readPage = { rows, page ->
            requested += page
            if (page == 2 && failNextPage) throw IOException("Could not prepare page")
            readIncidentPage(rows, page)
        })
        val rows = List(INCIDENT_PAGE_SIZE + 3) { incident(it).copy(title = "Luminaria") }
        pager.applyLocalFilter { incidents -> incidents.filterNot { it.id == "1" } }
        pager.changeSearch("luminaria")
        pager.load(refresh = false) { rows + incident(200) }
        runCurrent()
        val first = pager.state.value.incidents
        pager.loadNextPage()
        runCurrent()
        assertEquals(first, pager.state.value.incidents)
        assertEquals(2, pager.state.value.nextPage)
        assertEquals("No se pudieron cargar más incidentes.", pager.state.value.pageError)
        assertFalse(pager.state.value.isLoadingMore)
        pager.loadNextPage()
        runCurrent()
        assertEquals(listOf(1, 2), requested)

        failNextPage = false
        pager.retryNextPage()
        runCurrent()
        assertEquals(listOf(1, 2, 2), requested)
        assertEquals(rows.filterNot { it.id == "1" }, pager.state.value.incidents)
        assertEquals("luminaria", pager.state.value.searchText)
        assertNull(pager.state.value.pageError)
        assertNull(pager.state.value.nextPage)
    }

    @Test fun `refresh retains visible pages until a new first page of the active search arrives`() = runTest {
        val pager = IncidentListPager(backgroundScope, StandardTestDispatcher(testScheduler))
        val rows = List(INCIDENT_PAGE_SIZE + 1) { incident(it).copy(title = "Luminaria") }
        pager.changeSearch("luminaria")
        pager.load(refresh = false) { rows }
        runCurrent()
        pager.loadNextPage()
        runCurrent()
        val pending = CompletableDeferred<List<Incident>>()
        pager.load(refresh = true) { pending.await() }
        runCurrent()
        assertEquals(rows, pager.state.value.incidents)
        assertTrue(pager.state.value.isRefreshing)
        pending.complete(listOf(incident(999)) + rows.reversed())
        runCurrent()
        assertEquals(rows.reversed().take(INCIDENT_PAGE_SIZE), pager.state.value.incidents)
        assertEquals("luminaria", pager.state.value.searchText)
        assertEquals(2, pager.state.value.nextPage)
        assertFalse(pager.state.value.isRefreshing)
    }

    private fun incident(id: Int) = Incident(
        id.toString(), "Incidente $id", "Descripción", Category("category", "Alumbrado", "", 1, false, null),
        IncidentStatus("status", "Nuevo", 1),
        IncidentLocation("location", -38.7, -72.5, "Plaza", "Temuco", "Araucanía", "Centro"),
        "citizen", null, "2026-11-28T12:00:00Z", "2026-11-28T12:00:00Z"
    )
}
