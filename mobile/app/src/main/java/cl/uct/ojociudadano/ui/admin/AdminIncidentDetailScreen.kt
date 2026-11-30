package cl.uct.ojociudadano.ui.admin

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.TextButton
import androidx.compose.ui.window.DialogProperties
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.lifecycle.viewmodel.compose.viewModel
import cl.uct.ojociudadano.OjoCiudadanoApplication
import cl.uct.ojociudadano.data.model.Incident
import cl.uct.ojociudadano.domain.model.isValidGeographicCoordinate
import cl.uct.ojociudadano.ui.components.CitizenHeader
import cl.uct.ojociudadano.ui.components.CitizenMessage
import cl.uct.ojociudadano.ui.components.LoadingContent
import cl.uct.ojociudadano.ui.reports.IncidentLoadState
import cl.uct.ojociudadano.ui.reports.IncidentsUiState
import cl.uct.ojociudadano.ui.reports.incidentDate
import cl.uct.ojociudadano.ui.components.IncidentCardSurface
import cl.uct.ojociudadano.ui.theme.Spacing

@Composable
fun AdminIncidentDetailScreen(
    id: String?,
    onBack: () -> Unit,
    onViewOnMap: ((String) -> Unit)? = null
) {
    val application = LocalContext.current.applicationContext as OjoCiudadanoApplication
    // The navigation entry owns this ViewModel. Restored route arguments recreate it
    // after process death; recompositions and configuration changes reuse it.
    val model: AdminIncidentDetailViewModel = viewModel(
        key = "admin-detail:$id",
        factory = remember(application, id) {
            AdminIncidentDetailViewModelFactory(application.container.incidentRepository, id)
        }
    )
    val state by model.state.collectAsState()
    val priorityActions = remember(model) {
        AdminIncidentPriorityActions(
            onOpen = model::openPriorityDialog,
            onDismiss = model::dismissPriorityDialog,
            onSelect = model::selectPriority,
            onConfirm = model::confirmPriority
        )
    }
    val assignmentActions = remember(model) {
        AdminIncidentAssignmentActions(
            onOpen = model::openAssignmentPicker,
            onDismiss = model::dismissAssignmentPicker,
            onSelect = model::selectCandidate,
            onConfirm = model::confirmAssignment,
            onRetryCandidates = model::retryCandidates
        )
    }
    AdminIncidentDetailContent(state, onBack, model::retry,
        priorityActions = priorityActions,
        assignmentActions = assignmentActions,
        onRetryHistory = model::retryHistory,
        onSelectStatus = model::selectStatus, onObservationChanged = model::editObservation,
        onConfirmChange = model::confirmChange, onCancelChange = model::cancelChange,
        onRetrySynchronization = model::retrySynchronization,
        onViewOnMap = onViewOnMap)
}

@Composable
fun AdminIncidentDetailContent(
    state: AdminIncidentDetailState,
    onBack: () -> Unit,
    onRetry: () -> Unit,
    priorityActions: AdminIncidentPriorityActions = AdminIncidentPriorityActions(),
    modifier: Modifier = Modifier,
    assignmentActions: AdminIncidentAssignmentActions = AdminIncidentAssignmentActions(),
    onRetryHistory: () -> Unit = {},
    onSelectStatus: ((String) -> Unit)? = null,
    onObservationChanged: (String) -> Unit = {},
    onConfirmChange: () -> Unit = {},
    onCancelChange: () -> Unit = {},
    onRetrySynchronization: () -> Unit = {},
    onViewOnMap: ((String) -> Unit)? = null
) {
    if (state.selectedStatus != null && onSelectStatus != null) {
        AlertDialog(
            onDismissRequest = { if (!state.busy) onCancelChange() },
            properties = DialogProperties(dismissOnBackPress = !state.busy, dismissOnClickOutside = !state.busy),
            title = { Text("Confirmar cambio de estado") },
            text = {
                Column(Modifier.verticalScroll(rememberScrollState()), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                    Text("Estado actual: ${state.currentStatus?.name.orEmpty()}")
                    Text("Nuevo estado: ${state.selectedStatus}")
                    OutlinedTextField(value = state.observation, onValueChange = onObservationChanged,
                        label = { Text("Observación obligatoria") }, enabled = !state.busy,
                        isError = state.validationError != null, modifier = Modifier.fillMaxWidth())
                    state.validationError?.let { CitizenMessage(it, isError = true) }
                    state.changeError?.let { CitizenMessage(it, isError = true) }
                    if (state.submitting) {
                        LoadingContent(message = "Enviando cambio…", modifier = Modifier.fillMaxWidth())
                    }
                }
            },
            confirmButton = {
                Button(onClick = onConfirmChange,
                    enabled = !state.busy && state.observation.isNotBlank() &&
                        state.selectedStatus in state.availableTransitions) { Text("Confirmar") }
            },
            dismissButton = { TextButton(onClick = onCancelChange, enabled = !state.busy) { Text("Cancelar") } }
        )
    }
    Column(modifier.fillMaxSize()) {
        CitizenHeader("Detalle del incidente", subtitle = "Administrador", onBack = onBack)
        if (state.status == IncidentsUiState.Loading) {
            LoadingContent(message = "Cargando incidentes…", modifier = Modifier.weight(1f).fillMaxWidth())
        } else Column(
            Modifier.weight(1f).verticalScroll(rememberScrollState()).padding(Spacing.page),
            verticalArrangement = Arrangement.spacedBy(Spacing.medium)
        ) {
            when (val status = state.status) {
                IncidentsUiState.Loading -> IncidentLoadState(status, onRetry)
                is IncidentsUiState.Error -> {
                    CitizenMessage(status.message, isError = true)
                    if (state.canRetry) {
                        OutlinedButton(onClick = onRetry) { Text("Reintentar") }
                    }
                }
                IncidentsUiState.Success -> state.incident?.let {
                    if (onSelectStatus != null) {
                        state.successMessage?.let { message -> CitizenMessage(message) }
                        state.syncError?.let { message ->
                            CitizenMessage(message, isError = true)
                            OutlinedButton(onClick = onRetrySynchronization, enabled = !state.busy) {
                                Text("Recargar detalle")
                            }
                        }
                        if (state.synchronizing) {
                            LoadingContent(message = "Actualizando detalle…", modifier = Modifier.fillMaxWidth())
                        }
                        if (state.selectedStatus == null) state.changeError?.let { message ->
                            CitizenMessage(message, isError = true)
                        }
                        if (state.availableTransitions.isNotEmpty()) {
                            DetailSection("Cambiar estado") {
                                state.availableTransitions.forEach { destination ->
                                    OutlinedButton(onClick = { onSelectStatus(destination) },
                                        enabled = state.canStartAction) {
                                        Text("Cambiar a $destination")
                                    }
                                }
                            }
                        }
                    }
                    AdminIncidentInformation(
                        incident = it,
                        onViewOnMap = onViewOnMap?.let { callback ->
                            { callback(it.id) }
                        }
                    )
                    AdminIncidentAssignmentSection(
                        assignment = it.activeAssignment,
                        state = state,
                        actions = assignmentActions
                    )
                    AdminIncidentPrioritySection(state, priorityActions)
                    AdminIncidentHistorySection(
                        status = state.historyStatus,
                        history = state.history,
                        canRetry = state.historyCanRetry,
                        onRetry = onRetryHistory
                    )
                }
                IncidentsUiState.Empty -> Unit
            }
        }
        PriorityPickerDialog(state, priorityActions)
    }
}

@Composable
private fun AdminIncidentInformation(
    incident: Incident,
    onViewOnMap: (() -> Unit)? = null
) {
    DetailSection("Identificación") {
        Text(
            incident.title.ifBlank { "Incidente" },
            style = MaterialTheme.typography.headlineSmall,
            fontWeight = FontWeight.Bold
        )
        DetailField("Categoría", incident.category.name)
        DetailField("Identificador", incident.id)
        AdminIncidentStatusBadge(incident.status.name)
    }
    DetailSection("Descripción") {
        Text(incident.description.ifBlank { "Descripción no disponible" }, style = MaterialTheme.typography.bodyLarge)
    }
    DetailSection("Ubicación") {
        val location = incident.location
        val hasValidCoordinates =
            isValidGeographicCoordinate(location.latitude, location.longitude)
        DetailField("Dirección", location.referenceAddress)
        if (location.sector.isNotBlank()) DetailField("Sector", location.sector)
        if (location.commune.isNotBlank()) DetailField("Comuna", location.commune)
        if (location.region.isNotBlank()) DetailField("Región", location.region)
        if (hasValidCoordinates) {
            DetailField("Coordenadas", "${location.latitude}, ${location.longitude}")
            if (incident.id.isNotBlank() && onViewOnMap != null) {
                OutlinedButton(
                    onClick = onViewOnMap,
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Text("Ver en el mapa")
                }
            }
        }
    }
    DetailSection("Fechas") {
        DetailField("Creación", incidentDate(incident.createdAt))
        if (incident.updatedAt.isNotBlank()) DetailField("Última actualización", incidentDate(incident.updatedAt))
    }
}

@Composable
internal fun DetailSection(
    title: String,
    modifier: Modifier = Modifier,
    content: @Composable ColumnScope.() -> Unit
) {
    IncidentCardSurface(modifier) {
        Column(Modifier.padding(Spacing.medium), verticalArrangement = Arrangement.spacedBy(12.dp)) {
            Text(
                title,
                Modifier.semantics { heading() },
                style = MaterialTheme.typography.titleMedium,
                color = MaterialTheme.colorScheme.primary,
                fontWeight = FontWeight.Bold
            )
            content()
        }
    }
}

@Composable
internal fun DetailField(label: String, value: String) {
    Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
        Text(label, style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
        Text(value.ifBlank { "No disponible" }, style = MaterialTheme.typography.bodyMedium)
    }
}
