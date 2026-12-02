package cl.uct.ojociudadano.ui.admin

import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.verticalScroll
import androidx.compose.foundation.rememberScrollState
import androidx.compose.material3.TextButton
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.FilterAltOff
import androidx.compose.material.icons.filled.Inbox
import androidx.compose.material.icons.filled.SearchOff
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.DisposableEffect
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.lifecycle.compose.LocalLifecycleOwner
import androidx.compose.ui.platform.testTag
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.lifecycle.viewmodel.compose.viewModel
import cl.uct.ojociudadano.OjoCiudadanoApplication
import cl.uct.ojociudadano.data.model.Incident
import cl.uct.ojociudadano.ui.components.CitizenHeader
import cl.uct.ojociudadano.ui.components.EmptyStateView
import cl.uct.ojociudadano.ui.reports.IncidentListing
import cl.uct.ojociudadano.ui.reports.IncidentSearchField
import cl.uct.ojociudadano.ui.reports.incidentDate
import cl.uct.ojociudadano.ui.components.IncidentCardSurface
import cl.uct.ojociudadano.ui.components.IncidentPriorityBadge
import cl.uct.ojociudadano.ui.components.IncidentStatusBadge
import cl.uct.ojociudadano.ui.theme.Spacing

@Composable
fun AdminIncidentsScreen(
    onBack: () -> Unit,
    onIncidentSelected: (String) -> Unit,
    adminIncidentsViewModel: AdminIncidentsViewModel? = null
) {
    val application = LocalContext.current.applicationContext as OjoCiudadanoApplication
    val model: AdminIncidentsViewModel = adminIncidentsViewModel ?: viewModel(factory = remember(application) {
        AdminIncidentsViewModelFactory(
            incidentRepository = application.container.incidentRepository,
            categoryRepository = application.container.categoryRepository
        )
    })
    val lifecycleOwner = LocalLifecycleOwner.current
    DisposableEffect(lifecycleOwner, model) {
        val observer = LifecycleEventObserver { _, event ->
            // Returning from detail refreshes server state while preserving active filters.
            if (event == Lifecycle.Event.ON_RESUME) model.loadIncidents()
        }
        lifecycleOwner.lifecycle.addObserver(observer)
        onDispose { lifecycleOwner.lifecycle.removeObserver(observer) }
    }
    val state by model.state.collectAsState()
    AdminIncidentsContent(
        state = state,
        onBack = onBack,
        onRetry = model::loadIncidents,
        onIncidentSelected = onIncidentSelected,
        onScopeSelected = model::selectScope,
        onEstadoSelected = model::selectEstado,
        onComunaSelected = model::selectComuna,
        onCategoriaSelected = model::selectCategoria,
        onClearFilters = model::clearFilters,
        onRefresh = model::refresh,
        onRetryCategories = model::loadCategories,
        onSearchChanged = model::changeSearch,
        onClearSearch = model::clearSearch,
        onNextPage = model::loadNextPage,
        onRetryPage = model::retryNextPage
    )
}

@Composable
fun AdminIncidentsContent(
    state: AdminIncidentsState,
    onBack: () -> Unit,
    onRetry: () -> Unit,
    modifier: Modifier = Modifier,
    onIncidentSelected: ((String) -> Unit)? = null,
    onEstadoSelected: (String?) -> Unit = {},
    onComunaSelected: (String?) -> Unit = {},
    onCategoriaSelected: (String?) -> Unit = {},
    onClearFilters: () -> Unit = {},
    onRefresh: () -> Unit = onRetry,
    onRetryCategories: () -> Unit = {},
    onSearchChanged: (String) -> Unit = {},
    onClearSearch: () -> Unit = {},
    onNextPage: () -> Unit = {},
    onRetryPage: () -> Unit = {},
    onScopeSelected: (AdminIncidentScope) -> Unit = {}
) {
    var filtersExpanded by rememberSaveable { mutableStateOf(false) }
    BoxWithConstraints(modifier.fillMaxSize().testTag("admin_incidents")) {
        val filterHeight = maxHeight * 0.45f
        Column(Modifier.fillMaxSize()) {
            CitizenHeader(title = "Incidentes", subtitle = "Administrador", onBack = onBack)
            Column(Modifier.heightIn(max = filterHeight).verticalScroll(rememberScrollState())
                .padding(horizontal = 20.dp, vertical = 12.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                AdminScopeSelector(state.scope, onScopeSelected)
                Text(state.scope.explanation, style = MaterialTheme.typography.bodySmall)
                IncidentSearchField(state.listing.searchText, onSearchChanged, onClearSearch)
                TextButton(onClick = { filtersExpanded = !filtersExpanded }) {
                    Text(if (filtersExpanded) "Ocultar filtros" else if (!state.filters.isEmpty) "Filtros activos · Ver opciones" else "Filtrar por estado, categoría o comuna")
                }
                if (filtersExpanded) {
                    AdminIncidentFilterBar(
                        state = state,
                        onEstadoSelected = onEstadoSelected,
                        onComunaSelected = onComunaSelected,
                        onCategoriaSelected = onCategoriaSelected,
                        onClearFilters = onClearFilters,
                        onRetryCategories = onRetryCategories
                    )
                }
            }
            IncidentListing(
                state = state.listing,
                onRefresh = onRefresh,
                onRetry = onRetry,
                onNextPage = onNextPage,
                onRetryPage = onRetryPage,
                contentPadding = PaddingValues(20.dp),
                verticalArrangement = Arrangement.spacedBy(Spacing.medium),
                emptyMessage = if (state.filters.isEmpty && state.scope == AdminIncidentScope.ALL) "Aún no hay incidentes para mostrar."
                    else "No hay incidentes que coincidan con los filtros seleccionados.",
                modifier = Modifier.weight(1f).fillMaxWidth().testTag("admin_refresh"),
                emptyState = {
                    val searching = state.listing.searchText.isNotBlank()
                    val filtering = searching || !state.filters.isEmpty || state.scope != AdminIncidentScope.ALL
                    EmptyStateView(
                        icon = when {
                            searching -> Icons.Filled.SearchOff
                            filtering -> Icons.Filled.FilterAltOff
                            else -> Icons.Filled.Inbox
                        },
                        title = when {
                            searching -> "No se encontraron incidentes con esta búsqueda."
                            !state.filters.isEmpty || state.scope != AdminIncidentScope.ALL -> "No hay incidentes que coincidan con los filtros seleccionados."
                            else -> "Aún no hay incidentes para mostrar."
                        },
                        subtitle = when {
                            searching -> "Prueba con otras palabras o restablece la búsqueda para ver todo el listado."
                            filtering -> "Ajusta o restablece los filtros activos para ampliar los resultados."
                            else -> "Los reportes aparecerán aquí cuando la ciudadanía empiece a enviarlos."
                        },
                        actionLabel = if (filtering) "Restablecer filtros" else null,
                        onAction = if (filtering) {
                            {
                                onClearSearch()
                                onClearFilters()
                            }
                        } else {
                            null
                        }
                    )
                }
            ) { incident -> AdminIncidentCard(incident, onIncidentSelected) }
        }
    }
}

@Composable
private fun AdminIncidentCard(incident: Incident, onIncidentSelected: ((String) -> Unit)?) {
    val selection = if (onIncidentSelected == null) Modifier else Modifier.clickable(
        role = Role.Button,
        onClickLabel = "Seleccionar incidente",
        onClick = { onIncidentSelected(incident.id) }
    )
    IncidentCardSurface(modifier = selection) {
        Column(Modifier.padding(Spacing.medium), verticalArrangement = Arrangement.spacedBy(Spacing.small)) {
            Text(
                incident.category.name,
                style = MaterialTheme.typography.labelLarge,
                color = MaterialTheme.colorScheme.primary
            )
            Text(
                incident.title,
                style = MaterialTheme.typography.titleMedium,
                fontWeight = FontWeight.Bold
            )
            if (incident.description.isNotBlank()) {
                Text(incident.description, maxLines = 3, overflow = TextOverflow.Ellipsis)
            }
            AdminIncidentStatusBadge(incident.status.name)
            IncidentPriorityBadge(incident.priorityLevel)
            val location = listOfNotNull(
                incident.location.referenceAddress,
                incident.location.sector,
                incident.location.commune
            ).filter { it.isNotBlank() }.distinct().joinToString(" · ")
            if (location.isNotBlank()) {
                Text(location, style = MaterialTheme.typography.bodyMedium)
            }
            Text(
                "Creación: ${incidentDate(incident.createdAt)}",
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
            Text(
                "ID: ${incident.id}",
                style = MaterialTheme.typography.labelSmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
        }
    }
}

@Composable
internal fun AdminIncidentStatusBadge(name: String) = IncidentStatusBadge(name)
