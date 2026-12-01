package cl.uct.ojociudadano.ui.reports

import android.util.Log
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import cl.uct.ojociudadano.data.model.Category
import cl.uct.ojociudadano.data.model.Incident
import cl.uct.ojociudadano.data.repository.CategoryRepository
import cl.uct.ojociudadano.data.repository.IncidentRepository
import java.time.Instant
import java.time.ZoneId
import java.time.temporal.ChronoUnit
import kotlinx.coroutines.CoroutineDispatcher
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import kotlin.coroutines.cancellation.CancellationException

enum class IncidentScope { ALL, MINE }

class ReportsViewModel(
    private val incidentRepository: IncidentRepository,
    private val categoryRepository: CategoryRepository,
    worker: CoroutineDispatcher = Dispatchers.Default
) : ViewModel() {
    private val pager = IncidentListPager(viewModelScope, worker)
    val listing = pager.state

    private val _scope = MutableStateFlow(IncidentScope.MINE)
    val scope = _scope.asStateFlow()
    private var selectedCategoryId: String? = null
    private var selectedDate = DateFilter.RECENT

    private val _categories = MutableStateFlow<List<Category>>(emptyList())
    val categories = _categories.asStateFlow()

    init {
        loadIncidents()
        loadCategories()
    }

    fun selectScope(scope: IncidentScope) {
        if (_scope.value == scope) return
        _scope.value = scope
        load(refresh = false, replaceQuery = true)
    }

    fun refresh() = load(refresh = true)

    fun loadIncidents() = load(refresh = false)

    private fun load(refresh: Boolean, replaceQuery: Boolean = false) {
        val scope = _scope.value
        pager.load(refresh, replaceQuery) {
            when (scope) {
                IncidentScope.ALL -> incidentRepository.getIncidents()
                IncidentScope.MINE -> incidentRepository.getCurrentUserIncidents()
            }
        }
    }

    fun changeSearch(text: String) = pager.changeSearch(text)

    fun clearSearch() = pager.changeSearch("", immediately = true)

    fun loadNextPage() = pager.loadNextPage()

    fun retryNextPage() = pager.retryNextPage()

    fun filterIncidents(categoryId: String?, dateFilter: DateFilter) {
        if (selectedCategoryId == categoryId && selectedDate == dateFilter) return
        selectedCategoryId = categoryId
        selectedDate = dateFilter
        pager.applyLocalFilter { rows ->
            val inCategory = if (categoryId == null) rows else rows.filter { it.category.id == categoryId }
            val now = Instant.now()
            when (dateFilter) {
                DateFilter.RECENT -> inCategory
                DateFilter.TODAY -> {
                    val zone = ZoneId.systemDefault()
                    val today = now.atZone(zone).toLocalDate()
                    inCategory.filter { it.creationTime().atZone(zone).toLocalDate() == today }
                }
                DateFilter.WEEK -> inCategory.createdAfter(now.minus(7, ChronoUnit.DAYS))
                DateFilter.MONTH -> inCategory.createdAfter(now.minus(30, ChronoUnit.DAYS))
                DateFilter.YEAR -> inCategory.createdAfter(now.minus(365, ChronoUnit.DAYS))
            }
        }
    }

    private fun loadCategories() {
        viewModelScope.launch {
            try {
                _categories.value = categoryRepository.getCategories()
            } catch (exception: CancellationException) {
                throw exception
            } catch (exception: Exception) {
                runCatching { Log.e("ReportsViewModel", "Error al cargar categorías", exception) }
            }
        }
    }
}

private fun List<Incident>.createdAfter(limit: Instant): List<Incident> = filter { it.creationTime().isAfter(limit) }

private fun Incident.creationTime(): Instant = runCatching { Instant.parse(createdAt) }.getOrDefault(Instant.EPOCH)
