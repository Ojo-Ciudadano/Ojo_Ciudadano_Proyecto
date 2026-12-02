package cl.uct.ojociudadano.ui.reports

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import androidx.compose.ui.platform.LocalContext
import androidx.lifecycle.ViewModel
import androidx.lifecycle.ViewModelProvider
import androidx.lifecycle.viewmodel.compose.viewModel
import cl.uct.ojociudadano.OjoCiudadanoApplication
import cl.uct.ojociudadano.ui.components.CitizenHeader
import cl.uct.ojociudadano.ui.components.LoadingContent
import cl.uct.ojociudadano.ui.reports.evidence.IncidentEvidenceGallery
import cl.uct.ojociudadano.data.model.Incident
import cl.uct.ojociudadano.ui.components.IncidentPriorityBadge
import cl.uct.ojociudadano.ui.components.IncidentStatusBadge
import cl.uct.ojociudadano.ui.theme.Spacing
import cl.uct.ojociudadano.domain.model.isValidGeographicCoordinate

@Composable
fun IncidentDetailScreen(
    id: String,
    onBack: () -> Unit,
    onViewOnMap: ((String) -> Unit)? = null
) {
    val application = LocalContext.current.applicationContext as OjoCiudadanoApplication
    val model: IncidentDetailViewModel = viewModel(key = "detail:$id", factory = remember(application, id) {
        object : ViewModelProvider.Factory {
            @Suppress("UNCHECKED_CAST")
            override fun <T : ViewModel> create(modelClass: Class<T>): T =
                IncidentDetailViewModel(application.container.incidentRepository, id) as T
        }
    })
    val state by model.state.collectAsState()
    Column(Modifier.fillMaxSize()) {
        CitizenHeader("Detalle del incidente", onBack = onBack)
        if (state.status == IncidentsUiState.Loading) {
            LoadingContent(message = "Cargando incidentes…", modifier = Modifier.weight(1f).fillMaxWidth())
        } else Column(Modifier.verticalScroll(rememberScrollState()).padding(Spacing.page), verticalArrangement = Arrangement.spacedBy(Spacing.medium)) {
            IncidentLoadState(state.status, model::load)
            state.incident?.let { incident ->
                IncidentInformation(
                    incident = incident,
                    onViewOnMap = onViewOnMap?.let { callback ->
                        { callback(incident.id) }
                    }
                )
            }
        }
    }
}

@Composable
internal fun IncidentInformation(
    incident: Incident,
    onViewOnMap: (() -> Unit)? = null
) {
    val location = incident.location
    val canOpenOnMap = incident.id.isNotBlank() &&
        isValidGeographicCoordinate(location.latitude, location.longitude)

    Text(incident.category.name, color = MaterialTheme.colorScheme.primary)
    Text(incident.title, style = MaterialTheme.typography.headlineSmall)
    IncidentStatusBadge(incident.status.name)
    Text(cl.uct.ojociudadano.ui.components.incidentStatusExplanation(incident.status.name), style = MaterialTheme.typography.bodyMedium)
    IncidentPriorityBadge(incident.priorityLevel)
    Text("Evidencias fotográficas", style = MaterialTheme.typography.titleMedium)
    IncidentEvidenceGallery(incident.evidences, showEmptyMessage = true)
    Text(incident.description, style = MaterialTheme.typography.bodyLarge)
    HorizontalDivider()
    Text("Ubicación", style = MaterialTheme.typography.titleMedium)
    Text(listOfNotNull(location.referenceAddress, location.commune, location.region)
        .filter { it.isNotBlank() }.joinToString(" · "))
    if (canOpenOnMap && onViewOnMap != null) {
        OutlinedButton(
            onClick = onViewOnMap,
            modifier = Modifier.fillMaxWidth()
        ) {
            Text("Ver en el mapa")
        }
    }
    Text("Reportado el "+incidentDate(incident.createdAt), style = MaterialTheme.typography.bodySmall)
    Text("Actualizado el "+incidentDate(incident.updatedAt), style = MaterialTheme.typography.bodySmall)
    HorizontalDivider()
    Text("Historial del reporte", style = MaterialTheme.typography.titleMedium)
    if (incident.history.isEmpty()) Text("Aún no hay movimientos registrados.", style = MaterialTheme.typography.bodyMedium)
    incident.history.sortedBy { it.date }.forEach { entry ->
        OutlinedCard(Modifier.fillMaxWidth()) {
            Column(Modifier.padding(Spacing.medium), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                IncidentStatusBadge(entry.status.name)
                Text(incidentDate(entry.date), style = MaterialTheme.typography.labelMedium)
                entry.observation?.takeIf { it.isNotBlank() }?.let { Text(it) }
            }
        }
    }

}
