package cl.uct.ojociudadano.ui.reports

import cl.uct.ojociudadano.data.model.Incident
import cl.uct.ojociudadano.data.model.Paginated
import java.text.Normalizer
import kotlinx.coroutines.CoroutineDispatcher
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.ensureActive
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import kotlin.coroutines.cancellation.CancellationException

data class IncidentListState(
    val status: IncidentsUiState = IncidentsUiState.Loading,
    val incidents: List<Incident> = emptyList(),
    val searchText: String = "",
    val isRefreshing: Boolean = false,
    val isLoadingMore: Boolean = false,
    val nextPage: Int? = null,
    val pageError: String? = null,
    val listVersion: Int = 0,
    val hasSourceIncidents: Boolean = false
) {
    val canLoadMore: Boolean
        get() = status == IncidentsUiState.Success && nextPage != null && !isRefreshing && !isLoadingMore
}

/** The incident endpoint supplies one complete snapshot, so only presentation is paged. */
internal class IncidentListPager(
    private val scope: CoroutineScope,
    private val worker: CoroutineDispatcher,
    private val readPage: (List<Incident>, Int) -> Paginated<Incident> = ::readIncidentPage,
    private val onStateChanged: (IncidentListState) -> Unit = {}
) {
    private val _state = MutableStateFlow(IncidentListState())
    val state = _state.asStateFlow()

    private var snapshot: List<Incident>? = null
    private var matches = emptyList<Incident>()
    private var filter: (List<Incident>) -> List<Incident> = { it }
    private var fetchJob: Job? = null
    private var debounceJob: Job? = null
    private var pageJob: Job? = null

    fun load(refresh: Boolean, replaceQuery: Boolean = false, fetch: suspend () -> List<Incident>) {
        if (!replaceQuery && (fetchJob?.isActive == true || state.value.isRefreshing)) return
        fetchJob?.cancel()
        cancelPresentation()
        val previousSnapshot = snapshot
        snapshot = null
        if (refresh) {
            publish(state.value.copy(isRefreshing = true, isLoadingMore = false, pageError = null))
        } else {
            resetRows()
        }
        fetchJob = scope.launch {
            try {
                val incidents = fetch()
                ensureActive()
                snapshot = incidents
                if (debounceJob?.isActive != true) showFirstPage()
            } catch (exception: CancellationException) {
                throw exception
            } catch (exception: Exception) {
                ensureActive()
                if (refresh) snapshot = previousSnapshot
                cancelPresentation()
                publish(state.value.copy(status = IncidentsUiState.Error(exception.incidentMessage()), isRefreshing = false))
            }
        }
    }

    fun changeSearch(text: String, immediately: Boolean = false) {
        if (text == state.value.searchText) return
        cancelPresentation()
        resetRows(text, localChange = true)
        if (immediately) {
            showFirstPage()
        } else {
            debounceJob = scope.launch {
                delay(SEARCH_DEBOUNCE_MS)
                debounceJob = null
                showFirstPage()
            }
        }
    }

    fun applyLocalFilter(filter: (List<Incident>) -> List<Incident>) {
        this.filter = filter
        cancelPresentation()
        resetRows(localChange = true)
        showFirstPage()
    }

    fun loadNextPage() = append(retry = false)

    fun retryNextPage() = append(retry = true)

    private fun append(retry: Boolean) {
        val current = state.value
        val next = current.nextPage ?: return
        if (!current.canLoadMore || retry != (current.pageError != null)) return
        val rows = matches
        publish(current.copy(isLoadingMore = true, pageError = null))
        pageJob = scope.launch {
            try {
                val (incidents, nextPage) = withContext(worker) {
                    val page = readPage(rows, next)
                    (current.incidents + page.items) to page.nextPage
                }
                ensureActive()
                publish(state.value.copy(incidents = incidents, nextPage = nextPage, isLoadingMore = false))
            } catch (exception: CancellationException) {
                throw exception
            } catch (_: Exception) {
                ensureActive()
                publish(state.value.copy(
                    isLoadingMore = false,
                    pageError = "No se pudieron cargar más incidentes."
                ))
            }
        }
    }

    private fun showFirstPage() {
        val rows = snapshot ?: return
        val query = state.value.searchText.trim().searchKey()
        val select = filter
        pageJob?.cancel()
        pageJob = scope.launch {
            try {
                val (filtered, page) = withContext(worker) {
                    val selected = select(rows).distinctBy { it.id }
                    val matching = if (query.isEmpty()) selected else selected.filter { it.matches(query) }
                    matching to readPage(matching, 1)
                }
                ensureActive()
                matches = filtered
                val current = state.value
                publish(current.copy(
                    status = if (page.items.isEmpty()) IncidentsUiState.Empty else IncidentsUiState.Success,
                    incidents = page.items,
                    nextPage = page.nextPage,
                    isRefreshing = false,
                    pageError = null,
                    listVersion = current.listVersion + 1,
                    hasSourceIncidents = rows.isNotEmpty()
                ))
            } catch (exception: CancellationException) {
                throw exception
            } catch (exception: Exception) {
                ensureActive()
                publish(state.value.copy(status = IncidentsUiState.Error(exception.incidentMessage()), isRefreshing = false))
            }
        }
    }

    private fun cancelPresentation() {
        debounceJob?.cancel()
        debounceJob = null
        pageJob?.cancel()
    }

    private fun resetRows(searchText: String = state.value.searchText, localChange: Boolean = false) {
        val current = state.value
        matches = emptyList()
        val status = if (localChange && snapshot == null && current.status is IncidentsUiState.Error) {
            current.status
        } else {
            IncidentsUiState.Loading
        }
        publish(IncidentListState(status = status, searchText = searchText,
            isRefreshing = localChange && current.isRefreshing, listVersion = current.listVersion))
    }

    private fun publish(state: IncidentListState) {
        _state.value = state
        onStateChanged(state)
    }
}

private fun Incident.matches(query: String): Boolean = title.searchKey().contains(query) ||
    description.searchKey().contains(query) || location.sector.searchKey().contains(query)

private fun String.searchKey(): String = Normalizer.normalize(this, Normalizer.Form.NFD)
    .replace(DIACRITICS, "").lowercase()

private val Paginated<Incident>.nextPage: Int? get() = (page + 1).takeIf { page < totalPages }

internal fun readIncidentPage(rows: List<Incident>, page: Int): Paginated<Incident> {
    val start = (page - 1) * INCIDENT_PAGE_SIZE
    val end = start + minOf(INCIDENT_PAGE_SIZE, rows.size - start)
    val totalPages = if (rows.isEmpty()) 0 else (rows.lastIndex / INCIDENT_PAGE_SIZE) + 1
    return Paginated(rows.subList(start, end), page, INCIDENT_PAGE_SIZE, rows.size, totalPages)
}

internal const val INCIDENT_PAGE_SIZE = 20
internal const val SEARCH_DEBOUNCE_MS = 300L
private val DIACRITICS = Regex("\\p{M}+")
