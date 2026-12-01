package cl.uct.ojociudadano.ui.reports

import androidx.compose.foundation.layout.*
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.Assignment
import androidx.compose.material.icons.filled.FilterAltOff
import androidx.compose.material.icons.filled.Inbox
import androidx.compose.material.icons.filled.SearchOff
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.platform.testTag
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import androidx.lifecycle.viewmodel.compose.viewModel
import cl.uct.ojociudadano.OjoCiudadanoApplication
import cl.uct.ojociudadano.data.model.Category
import cl.uct.ojociudadano.ui.components.CitizenHeader
import cl.uct.ojociudadano.ui.components.EmptyStateView
import cl.uct.ojociudadano.ui.theme.Spacing

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ReportsScreen(onBack: () -> Unit = {}, onCreateReportClick: () -> Unit = {},
                  onIncidentClick: (String) -> Unit = {}, reportsViewModel: ReportsViewModel? = null) {
    val application = LocalContext.current.applicationContext as OjoCiudadanoApplication
    val model: ReportsViewModel = reportsViewModel ?: viewModel(factory = remember(application) {
        ReportsViewModelFactory(application.container.incidentRepository, application.container.categoryRepository)
    })
    val listing by model.listing.collectAsState()
    val categories by model.categories.collectAsState()
    val scope by model.scope.collectAsState()
    var categoryId by rememberSaveable { mutableStateOf<String?>(null) }
    var date by rememberSaveable { mutableStateOf(DateFilter.RECENT) }
    var showFilters by rememberSaveable { mutableStateOf(false) }
    var categoryMenu by remember { mutableStateOf(false) }
    var dateMenu by remember { mutableStateOf(false) }
    LaunchedEffect(model) {
        model.filterIncidents(categoryId, date)
        model.loadIncidents()
    }
    val category = categories.firstOrNull { it.id == categoryId }
    Column(Modifier.fillMaxSize()) {
        CitizenHeader("Incidentes", onBack = onBack)
        TabRow(selectedTabIndex = if (scope == IncidentScope.ALL) 0 else 1) {
            Tab(scope == IncidentScope.ALL, onClick = { model.selectScope(IncidentScope.ALL) }, text = { Text("Todos los incidentes") })
            Tab(scope == IncidentScope.MINE, onClick = { model.selectScope(IncidentScope.MINE) }, text = { Text("Mis incidentes") })
        }
        Row(Modifier.fillMaxWidth().padding(horizontal = 16.dp), horizontalArrangement = Arrangement.SpaceBetween) {
            TextButton(onClick = { showFilters = !showFilters }) { Text(if (showFilters) "Ocultar filtros" else "Filtrar") }
            TextButton(
                onClick = model::refresh,
                enabled = listing.status != IncidentsUiState.Loading && !listing.isRefreshing
            ) { Text("Actualizar") }
            TextButton(onClick = onCreateReportClick) { Text("+ Nuevo reporte") }
        }
        if (showFilters) {
            Row(Modifier.padding(horizontal = 16.dp), horizontalArrangement = Arrangement.spacedBy(Spacing.small)) {
                Box(Modifier.weight(1f)) {
                    OutlinedButton(onClick = { categoryMenu = true }) { Text(category?.name ?: "Categorías") }
                    DropdownMenu(categoryMenu, { categoryMenu = false }) {
                        (listOf<Category?>(null) + categories).forEach { item ->
                            DropdownMenuItem(text = { Text(item?.name ?: "Todas las categorías") }, onClick = {
                                categoryId = item?.id
                                categoryMenu = false
                                model.filterIncidents(categoryId, date)
                            })
                        }
                    }
                }
                Box(Modifier.weight(1f)) {
                    OutlinedButton(onClick = { dateMenu = true }) { Text(dateLabel(date)) }
                    DropdownMenu(dateMenu, { dateMenu = false }) {
                        DateFilter.entries.forEach { item ->
                            DropdownMenuItem(text = { Text(dateLabel(item)) }, onClick = {
                                date = item
                                dateMenu = false
                                model.filterIncidents(categoryId, date)
                            })
                        }
                    }
                }
            }
        }
        IncidentSearchField(
            text = listing.searchText,
            onTextChanged = model::changeSearch,
            onClear = model::clearSearch,
            modifier = Modifier.padding(horizontal = 16.dp)
        )
        IncidentListing(
            state = listing,
            onRefresh = model::refresh,
            onRetry = model::loadIncidents,
            onNextPage = model::loadNextPage,
            onRetryPage = model::retryNextPage,
            contentPadding = PaddingValues(16.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp),
            emptyMessage = if (listing.hasSourceIncidents) "No hay resultados para estos filtros."
                else "No hay incidentes en esta sección.",
            modifier = Modifier.weight(1f).fillMaxWidth().testTag("reports_refresh"),
            header = {
                Text(
                    text = if (scope == IncidentScope.MINE) "Reportes de tu cuenta"
                        else "Reportes disponibles para tu sesión",
                    style = MaterialTheme.typography.bodyMedium
                )
            },
            emptyState = {
                val searching = listing.searchText.isNotBlank()
                val filtering = searching || categoryId != null || date != DateFilter.RECENT
                EmptyStateView(
                    icon = when {
                        searching -> Icons.Filled.SearchOff
                        filtering -> Icons.Filled.FilterAltOff
                        scope == IncidentScope.MINE -> Icons.AutoMirrored.Filled.Assignment
                        else -> Icons.Filled.Inbox
                    },
                    title = when {
                        searching -> "No se encontraron incidentes con esta búsqueda."
                        listing.hasSourceIncidents -> "No hay resultados para estos filtros."
                        else -> "No hay incidentes en esta sección."
                    },
                    subtitle = when {
                        searching -> "Prueba con otras palabras o restablece la búsqueda para ver todos los reportes."
                        filtering -> "Ajusta o restablece los filtros activos para ampliar los resultados."
                        scope == IncidentScope.MINE -> "Cuando crees tu primer reporte aparecerá en esta sección."
                        else -> "No hay reportes disponibles para mostrar en este momento."
                    },
                    actionLabel = when {
                        filtering -> "Restablecer filtros"
                        scope == IncidentScope.MINE -> "Crear primer reporte"
                        else -> null
                    },
                    onAction = when {
                        filtering -> {
                            {
                                categoryId = null
                                date = DateFilter.RECENT
                                model.filterIncidents(categoryId, date)
                                model.clearSearch()
                            }
                        }
                        scope == IncidentScope.MINE -> onCreateReportClick
                        else -> null
                    }
                )
            }
        ) { incident ->
            IncidentCard(incident) { onIncidentClick(incident.id) }
        }
    }
}

private fun dateLabel(filter: DateFilter): String = when (filter) {
    DateFilter.RECENT -> "Más recientes"
    DateFilter.TODAY -> "Hoy"
    DateFilter.WEEK -> "Última semana"
    DateFilter.MONTH -> "Último mes"
    DateFilter.YEAR -> "Último año"
}
