package cl.uct.ojociudadano.ui.admin

import androidx.compose.foundation.layout.*
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.ArrowDropDown
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.unit.dp

/** Large text uses the full width rather than squeezing three long labels into equal segments. */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
internal fun AdminScopeSelector(selected: AdminIncidentScope, onSelect: (AdminIncidentScope) -> Unit) {
    val fontScale = LocalDensity.current.fontScale
    BoxWithConstraints(Modifier.fillMaxWidth()) {
        if (fontScale > 1.05f || maxWidth < 300.dp) {
            var expanded by remember { mutableStateOf(false) }
            OutlinedButton(onClick = { expanded = true }, modifier = Modifier.fillMaxWidth().heightIn(min = 48.dp)) {
                Text("Consulta: ${selected.label}", Modifier.weight(1f))
                Icon(Icons.Default.ArrowDropDown, contentDescription = null)
            }
            DropdownMenu(expanded, onDismissRequest = { expanded = false }) {
                AdminIncidentScope.entries.forEach { option ->
                    DropdownMenuItem(text = { Text(option.label) }, onClick = { expanded = false; onSelect(option) })
                }
            }
        } else {
            SingleChoiceSegmentedButtonRow(Modifier.fillMaxWidth().heightIn(min = 48.dp)) {
                AdminIncidentScope.entries.forEachIndexed { index, option ->
                    SegmentedButton(selected = selected == option, onClick = { onSelect(option) },
                        shape = SegmentedButtonDefaults.itemShape(index, AdminIncidentScope.entries.size),
                        icon = {}, label = { Text(option.label) })
                }
            }
        }
    }
}
