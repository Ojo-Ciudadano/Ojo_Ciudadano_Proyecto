package cl.uct.ojociudadano.ui.admin

import androidx.lifecycle.ViewModel
import androidx.lifecycle.ViewModelProvider
import androidx.lifecycle.viewModelScope
import cl.uct.ojociudadano.data.model.Incident
import cl.uct.ojociudadano.data.repository.IncidentRepository
import cl.uct.ojociudadano.ui.reports.incidentMessage
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch

data class IncidentStatistics(
    val total: Int,
    val states: Map<String, Int>,
    val categories: Map<String, Int>,
    val communes: Map<String, Int>
)

/** GET incidentes returns the complete array; this does not use the local list pager. */
fun summarizeIncidents(incidents: List<Incident>): IncidentStatistics {
    // An absent identity must not be silently counted as a distinct incident.
    require(incidents.all { it.id.isNotBlank() })
    val unique = incidents.distinctBy { it.id }
    fun distribution(label: (Incident) -> String): Map<String, Int> = unique
        .groupingBy { label(it).trim().ifBlank { "Sin información" } }.eachCount()
        .toList().sortedWith(compareByDescending<Pair<String, Int>> { it.second }.thenBy { it.first })
        .toMap()
    return IncidentStatistics(unique.size, distribution { cl.uct.ojociudadano.ui.components.incidentStatusLabel(it.status.name) },
        distribution { it.category.name }, distribution { it.location.commune })
}

sealed interface AdminStatisticsState {
    data object Loading : AdminStatisticsState
    data class Ready(val summary: IncidentStatistics) : AdminStatisticsState
    data class Error(val message: String) : AdminStatisticsState
}

class AdminStatisticsViewModel(private val repository: IncidentRepository) : ViewModel() {
    private val _state = MutableStateFlow<AdminStatisticsState>(AdminStatisticsState.Loading)
    val state = _state.asStateFlow()
    private var loading = false

    init { refresh() }

    fun refresh() {
        if (loading) return
        loading = true
        _state.value = AdminStatisticsState.Loading
        viewModelScope.launch {
            try {
                _state.value = AdminStatisticsState.Ready(summarizeIncidents(repository.getIncidents()))
            } catch (exception: CancellationException) {
                throw exception
            } catch (exception: Exception) {
                _state.value = AdminStatisticsState.Error(exception.incidentMessage())
            } finally {
                loading = false
            }
        }
    }
}

class AdminStatisticsViewModelFactory(private val repository: IncidentRepository) : ViewModelProvider.Factory {
    @Suppress("UNCHECKED_CAST")
    override fun <T : ViewModel> create(modelClass: Class<T>): T {
        require(modelClass.isAssignableFrom(AdminStatisticsViewModel::class.java))
        return AdminStatisticsViewModel(repository) as T
    }
}
