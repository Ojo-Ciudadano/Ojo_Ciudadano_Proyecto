package cl.uct.ojociudadano.ui.admin

import androidx.lifecycle.ViewModel
import androidx.lifecycle.ViewModelProvider
import androidx.lifecycle.viewModelScope
import cl.uct.ojociudadano.data.model.Category
import cl.uct.ojociudadano.data.model.Incident
import cl.uct.ojociudadano.data.model.IncidentFilters
import cl.uct.ojociudadano.data.model.IncidentStatus
import cl.uct.ojociudadano.data.repository.CategoryRepository
import cl.uct.ojociudadano.data.repository.IncidentRepository
import cl.uct.ojociudadano.ui.reports.IncidentsUiState
import cl.uct.ojociudadano.ui.reports.IncidentListPager
import cl.uct.ojociudadano.ui.reports.IncidentListState
import kotlinx.coroutines.CoroutineDispatcher
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import kotlinx.coroutines.ensureActive
import kotlin.coroutines.coroutineContext
import kotlin.coroutines.cancellation.CancellationException

data class AdminIncidentsState(
    val listing: IncidentListState = IncidentListState(),
    val filters: IncidentFilters = IncidentFilters(),
    val availableStates: List<IncidentStatus> = emptyList(),
    val availableCommunes: List<String> = emptyList(),
    val categories: List<Category> = emptyList(),
    val categoriesFailed: Boolean = false,
    val scope: AdminIncidentScope = AdminIncidentScope.ALL
)

class AdminIncidentsViewModel(
    private val incidentRepository: IncidentRepository,
    private val categoryRepository: CategoryRepository,
    worker: CoroutineDispatcher = Dispatchers.Default
) : ViewModel() {
    private val _state = MutableStateFlow(AdminIncidentsState())
    val state = _state.asStateFlow()

    private val pager = IncidentListPager(viewModelScope, worker) { listing ->
        _state.update { it.copy(listing = listing) }
    }
    private var optionsJob: Job? = null
    private var categoriesJob: Job? = null

    // The selector catalogs are derived from one unfiltered response. Once that response
    // arrives we stop asking for it again while the ViewModel lives.
    private var optionsInitialized = false

    init {
        loadCategories()
        loadIncidents()
    }

    fun refresh() = queryIncidents(refresh = true)

    fun loadIncidents() = queryIncidents(refresh = false)

    private fun queryIncidents(refresh: Boolean, replaceQuery: Boolean = false) {
        val filters = _state.value.filters
        pager.load(refresh, replaceQuery) {
            val incidents = incidentRepository.getIncidents(filters)
            coroutineContext.ensureActive()
            if (filters.isEmpty) {
                optionsInitialized = true
                _state.update {
                    it.copy(availableStates = deriveStates(incidents), availableCommunes = deriveCommunes(incidents))
                }
            }
            incidents
        }
        // Selecting a filter before the first unfiltered response arrives cancels the only
        // query that populates the selectors, so the catalog is rebuilt by a separate job
        // that filter changes never cancel.
        if (!refresh && !filters.isEmpty) ensureOptions()
    }

    fun applyFilters(filters: IncidentFilters) {
        if (filters == _state.value.filters) return
        _state.update { it.copy(filters = filters) }
        queryIncidents(refresh = false, replaceQuery = true)
    }

    fun changeSearch(text: String) = pager.changeSearch(text)

    fun clearSearch() = pager.changeSearch("", immediately = true)

    fun loadNextPage() = pager.loadNextPage()

    fun retryNextPage() = pager.retryNextPage()

    fun selectScope(scope: AdminIncidentScope) {
        if (_state.value.scope == scope) return
        val failed = _state.value.listing.status is IncidentsUiState.Error
        _state.update { it.copy(scope = scope) }
        // A cached response retained after a failed refresh must not become current via a local filter.
        if (failed) queryIncidents(refresh = false, replaceQuery = true)
        pager.applyLocalFilter { rows -> rows.filter { scope.includes(it.status.name) } }
    }

    fun clearFilters() {
        applyFilters(IncidentFilters())
        selectScope(AdminIncidentScope.ALL)
    }

    fun selectEstado(estadoId: String?) = applyFilters(_state.value.filters.copy(estadoId = estadoId))

    fun selectCategoria(categoriaId: String?) = applyFilters(_state.value.filters.copy(categoriaId = categoriaId))

    fun selectComuna(comuna: String?) = applyFilters(_state.value.filters.copy(comuna = comuna))

    /** Loads (or retries) the category catalog without touching the selected filters. */
    fun loadCategories() {
        if (categoriesJob?.isActive == true) return
        categoriesJob = viewModelScope.launch {
            try {
                val categories = categoryRepository.getCategories()
                _state.update { it.copy(categories = categories, categoriesFailed = false) }
            } catch (exception: CancellationException) {
                throw exception
            } catch (_: Exception) {
                // A catalog failure must not block the incident listing, but it is exposed so
                // the user can retry it while keeping the filters already selected.
                _state.update { it.copy(categoriesFailed = true) }
            }
        }
    }

    private fun ensureOptions() {
        if (optionsInitialized) return
        if (optionsJob?.isActive == true) return
        optionsJob = viewModelScope.launch {
            try {
                val incidents = incidentRepository.getIncidents(IncidentFilters())
                if (optionsInitialized) return@launch
                optionsInitialized = true
                _state.update { current ->
                    current.copy(
                        availableStates = deriveStates(incidents),
                        availableCommunes = deriveCommunes(incidents)
                    )
                }
            } catch (exception: CancellationException) {
                throw exception
            } catch (_: Exception) {
                // The listing remains usable; a later filter change retries the catalog.
            }
        }
    }

    private fun deriveStates(incidents: List<Incident>): List<IncidentStatus> =
        incidents.map { it.status }.distinctBy { it.id }.sortedBy { it.order }

    private fun deriveCommunes(incidents: List<Incident>): List<String> =
        incidents.map { it.location.commune }.filter { it.isNotBlank() }.distinct().sorted()
}

class AdminIncidentsViewModelFactory(
    private val incidentRepository: IncidentRepository,
    private val categoryRepository: CategoryRepository
) : ViewModelProvider.Factory {
    @Suppress("UNCHECKED_CAST")
    override fun <T : ViewModel> create(modelClass: Class<T>): T {
        if (modelClass.isAssignableFrom(AdminIncidentsViewModel::class.java)) {
            return AdminIncidentsViewModel(incidentRepository, categoryRepository) as T
        }
        throw IllegalArgumentException("Unknown ViewModel class")
    }
}
