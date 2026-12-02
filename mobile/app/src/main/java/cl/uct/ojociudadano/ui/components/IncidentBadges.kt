package cl.uct.ojociudadano.ui.components

import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.*
import androidx.compose.material.icons.automirrored.outlined.HelpOutline
import androidx.compose.material3.Icon
import androidx.compose.ui.Alignment
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import cl.uct.ojociudadano.ui.theme.IncidentTone
import cl.uct.ojociudadano.ui.theme.incidentPriorityTone
import cl.uct.ojociudadano.ui.theme.incidentStatusTone

/** Informational chips have no empty click action or misleading button semantics. */
@Composable
fun IncidentStatusBadge(name: String) {
    val label = incidentStatusLabel(name)
    val tone = incidentStatusTone(if (label == "Estado no disponible") null else name)
    val icon = when (name) {
        "Nuevo" -> Icons.Outlined.AddCircleOutline
        "En revisión" -> Icons.Outlined.Search
        "En atención" -> Icons.Outlined.Build
        "Resuelto" -> Icons.Outlined.CheckCircleOutline
        "Cerrado" -> Icons.Outlined.Lock
        else -> Icons.AutoMirrored.Outlined.HelpOutline
    }
    Surface(shape = RoundedCornerShape(20.dp), color = tone.container, contentColor = tone.content) {
        Row(Modifier.padding(horizontal = 10.dp, vertical = 6.dp),
            horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.CenterVertically) {
            Icon(icon, contentDescription = null, modifier = Modifier.size(16.dp))
            Text(if (label == "Estado no disponible") label else "Estado: $label", style = MaterialTheme.typography.labelLarge)
        }
    }
}

@Composable
fun IncidentPriorityBadge(level: Int?) {
    val label = when (level) {
        1 -> "1 · Mínima"
        2 -> "2 · Baja"
        3 -> "3 · Media"
        4 -> "4 · Alta"
        5 -> "5 · Crítica"
        else -> "Sin prioridad registrada"
    }
    IncidentBadge("Prioridad: $label", incidentPriorityTone(level))
}

@Composable
private fun IncidentBadge(label: String, tone: IncidentTone) {
    Surface(shape = MaterialTheme.shapes.small, color = tone.container, contentColor = tone.content) {
        Text(label, Modifier.padding(horizontal = 12.dp, vertical = 8.dp),
            style = MaterialTheme.typography.labelLarge)
    }
}
