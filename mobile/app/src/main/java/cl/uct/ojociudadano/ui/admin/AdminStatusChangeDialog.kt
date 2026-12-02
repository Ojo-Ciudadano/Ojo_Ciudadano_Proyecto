package cl.uct.ojociudadano.ui.admin

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.unit.dp
import androidx.compose.ui.window.DialogProperties
import cl.uct.ojociudadano.ui.components.CitizenMessage
import cl.uct.ojociudadano.ui.components.incidentStatusLabel
import cl.uct.ojociudadano.ui.components.incidentTransitionExplanation

@Composable
internal fun AdminStatusChangeDialog(
    state: AdminIncidentDetailState,
    onSelect: (String) -> Unit,
    onObservation: (String) -> Unit,
    onConfirm: () -> Unit,
    onDismiss: () -> Unit,
    onReload: () -> Unit
) {
    AlertDialog(
        onDismissRequest = { if (!state.busy) onDismiss() },
        properties = DialogProperties(dismissOnBackPress = !state.busy, dismissOnClickOutside = !state.busy),
        title = { Text("Cambiar estado") },
        text = {
            Column(Modifier.verticalScroll(rememberScrollState()).imePadding(), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                Text("Estado actual: ${incidentStatusLabel(state.currentStatus?.name.orEmpty())}")
                Text("Selecciona el siguiente paso", style = MaterialTheme.typography.titleSmall)
                Column(Modifier.selectableGroup()) {
                    state.availableTransitions.forEach { destination ->
                        Row(Modifier.fillMaxWidth().heightIn(min = 56.dp)
                            .selectable(state.selectedStatus == destination, enabled = !state.busy,
                                role = Role.RadioButton, onClick = { onSelect(destination) }).padding(vertical = 8.dp),
                            verticalAlignment = Alignment.CenterVertically) {
                            RadioButton(selected = state.selectedStatus == destination, onClick = null, enabled = !state.busy)
                            Column(Modifier.weight(1f).padding(start = 8.dp)) {
                                Text(destination, style = MaterialTheme.typography.titleSmall)
                                Text(incidentTransitionExplanation(destination), style = MaterialTheme.typography.bodySmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant)
                            }
                        }
                    }
                }
                state.selectedStatus?.let { destination ->
                    Surface(color = MaterialTheme.colorScheme.primaryContainer, shape = MaterialTheme.shapes.medium) {
                        Text("${state.currentStatus?.name} → $destination", Modifier.padding(12.dp),
                            style = MaterialTheme.typography.titleSmall, color = MaterialTheme.colorScheme.onPrimaryContainer)
                    }
                }
                OutlinedTextField(value = state.observation, onValueChange = onObservation,
                    label = { Text("Observación obligatoria") }, supportingText = { Text("Explica el motivo del cambio. Se guardará en el historial.") },
                    enabled = !state.busy && !state.changeConflict && state.selectedStatus != null, minLines = 2,
                    isError = state.validationError != null, modifier = Modifier.fillMaxWidth())
                state.validationError?.let { CitizenMessage(it, isError = true) }
                state.changeError?.let { CitizenMessage(it, isError = true) }
                if (state.changeConflict) TextButton(onClick = onReload) { Text("Recargar estado") }
                if (state.submitting) Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                    CircularProgressIndicator(Modifier.size(20.dp))
                    Text("Guardando cambio…")
                }
            }
        },
        confirmButton = {
            Button(onClick = onConfirm, enabled = !state.busy && state.observation.isNotBlank() &&
                state.selectedStatus != null && state.selectedStatus in state.availableTransitions) {
                Text(if (state.submitting) "Guardando…" else "Confirmar cambio")
            }
        },
        dismissButton = { TextButton(onClick = onDismiss, enabled = !state.busy) { Text("Cancelar") } }
    )
}
