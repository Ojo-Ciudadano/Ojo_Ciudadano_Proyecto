package cl.uct.ojociudadano.ui.admin

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.ui.draw.clip
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.unit.dp
import androidx.compose.ui.text.font.FontWeight
import cl.uct.ojociudadano.ui.theme.incidentStatusTone
import cl.uct.ojociudadano.ui.components.EmptyStateView
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.BarChart
import cl.uct.ojociudadano.ui.theme.IncidentTone
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedCard
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import kotlinx.coroutines.launch
import kotlinx.coroutines.CancellationException
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.lifecycle.viewmodel.compose.viewModel
import cl.uct.ojociudadano.OjoCiudadanoApplication
import cl.uct.ojociudadano.ui.components.CitizenHeader
import cl.uct.ojociudadano.ui.theme.Spacing

@Composable
fun AdminStatisticsScreen(onBack: () -> Unit) {
    val context = LocalContext.current
    val app = context.applicationContext as OjoCiudadanoApplication
    val model: AdminStatisticsViewModel = viewModel(factory = remember(app) {
        AdminStatisticsViewModelFactory(app.container.incidentRepository)
    })
    val state by model.state.collectAsState()
    var pendingCsv by rememberSaveable { mutableStateOf<String?>(null) }
    var exportMessage by rememberSaveable { mutableStateOf<String?>(null) }
    var exporting by remember { mutableStateOf(false) }
    val scope = rememberCoroutineScope()
    val launcher = rememberLauncherForActivityResult(ActivityResultContracts.CreateDocument("text/csv")) { uri ->
        val csv = pendingCsv
        pendingCsv = null
        if (uri != null && csv != null) {
            exporting = true
            scope.launch {
                try {
                    saveStatisticsCsv(context.contentResolver, uri, csv)
                    exportMessage = "Resumen seleccionado guardado en CSV."
                } catch (exception: CancellationException) {
                    throw exception
                } catch (exception: Exception) {
                    exportMessage = "No se pudo guardar el CSV. Vuelve a exportar el resumen."
                } finally {
                    exporting = false
                }
            }
        }
    }
    AdminStatisticsContent(state, onBack, model::refresh,
        onExport = { summary ->
            if (pendingCsv == null && !exporting) {
                exportMessage = null
                pendingCsv = summary.toCsv()
                try {
                    launcher.launch("resumen-incidentes.csv")
                } catch (exception: Exception) {
                    pendingCsv = null
                    exportMessage = "No se pudo abrir el selector para guardar el CSV."
                }
            }
        }, exporting = exporting || pendingCsv != null, exportMessage = exportMessage)
}

@Composable
fun AdminStatisticsContent(
    state: AdminStatisticsState, onBack: () -> Unit, onRefresh: () -> Unit,
    onExport: ((IncidentStatistics) -> Unit)? = null,
    exporting: Boolean = false,
    exportMessage: String? = null
) {
    Column(Modifier.fillMaxSize()) {
        CitizenHeader(title = "Estadísticas", subtitle = "Administrador", onBack = onBack)
        Column(Modifier.verticalScroll(rememberScrollState()).padding(Spacing.page),
            verticalArrangement = Arrangement.spacedBy(Spacing.medium)) {
            Text("Resumen de incidentes", style = MaterialTheme.typography.headlineSmall)
            Text("Todos los incidentes · Sin filtros", style = MaterialTheme.typography.labelLarge,
                color = MaterialTheme.colorScheme.primary)
            Text("Cada incidente se cuenta una sola vez.", style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant)
            exportMessage?.let { Text(it) }
            if (exporting) Text("Exportación en curso…")
            when (state) {
                AdminStatisticsState.Loading -> CircularProgressIndicator()
                is AdminStatisticsState.Error -> {
                    Text(state.message, color = MaterialTheme.colorScheme.error)
                    Button(onClick = onRefresh) { Text("Reintentar") }
                }
                is AdminStatisticsState.Ready -> {
                    TextButton(onClick = onRefresh, enabled = !exporting) { Text("Actualizar") }
                    onExport?.let { export ->
                        TextButton(onClick = { export(state.summary) }, enabled = !exporting) { Text("Exportar resumen CSV") }
                    }
                    SummaryMetrics(state.summary)
                    if (state.summary.total == 0) {
                        EmptyStateView(icon = Icons.Outlined.BarChart,
                            title = "Aún no hay incidentes para resumir.",
                            subtitle = "Aquí verás su distribución cuando se registren los primeros reportes.",
                            actionLabel = "Actualizar datos", onAction = onRefresh)
                    } else {
                        Distribution("Por estado", state.summary.states, state.summary.total, statusColors = true)
                        Distribution("Por categoría", state.summary.categories, state.summary.total)
                        Distribution("Por comuna", state.summary.communes, state.summary.total)
                    }
                }
            }
        }
    }
}

@Composable
private fun SummaryMetrics(summary: IncidentStatistics) {
    OutlinedCard(Modifier.fillMaxWidth()) {
        Column(Modifier.padding(20.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Text("Total de incidentes: ${summary.total}", style = MaterialTheme.typography.headlineSmall,
                fontWeight = FontWeight.Bold)
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(24.dp)) {
                Column(Modifier.weight(1f)) {
                    Text(summary.states.filterKeys { AdminIncidentScope.OPEN.includes(it) }.values.sum().toString(),
                        style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold)
                    Text("Abiertos", style = MaterialTheme.typography.bodyMedium)
                }
                Column(Modifier.weight(1f)) {
                    Text(summary.states.filterKeys { AdminIncidentScope.FINISHED.includes(it) }.values.sum().toString(),
                        style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold)
                    Text("Finalizados", style = MaterialTheme.typography.bodyMedium)
                }
            }
            Text("Abiertos: nuevos, en revisión y en atención. Finalizados: resueltos y cerrados.",
                style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            if (summary.states.keys.any { it == "Estado no disponible" }) {
                Text("El total también incluye incidentes con estado no disponible.", style = MaterialTheme.typography.bodySmall)
            }
        }
    }
}

@Composable
private fun Distribution(title: String, counts: Map<String, Int>, total: Int, statusColors: Boolean = false) {
    OutlinedCard(Modifier.fillMaxWidth()) {
        Column(Modifier.padding(Spacing.page), verticalArrangement = Arrangement.spacedBy(16.dp)) {
            Text(title, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
            counts.forEach { (label, count) ->
                val percent = count.toDouble() * 100 / total
                val percentage = String.format(java.util.Locale.forLanguageTag("es-CL"), "%.1f %%", percent)
                val tone = if (statusColors) incidentStatusTone(label) else
                    IncidentTone(MaterialTheme.colorScheme.surfaceContainerHighest, MaterialTheme.colorScheme.primary)
                Column(Modifier.fillMaxWidth().semantics(mergeDescendants = true) {
                    contentDescription = "$label: $count incidentes, $percentage del total"
                }, verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Text(label, Modifier.weight(1f), style = MaterialTheme.typography.bodyMedium)
                        Text("$count · $percentage", style = MaterialTheme.typography.labelLarge)
                    }
                    Box(Modifier.fillMaxWidth().height(14.dp).clip(MaterialTheme.shapes.small).background(tone.container)) {
                        Box(Modifier.fillMaxWidth(count.toFloat() / total).height(14.dp).background(tone.content))
                    }
                }
            }
        }
    }
}
