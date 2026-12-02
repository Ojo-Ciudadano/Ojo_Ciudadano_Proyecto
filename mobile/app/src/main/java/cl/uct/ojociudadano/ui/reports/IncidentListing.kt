package cl.uct.ojociudadano.ui.reports

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.pulltorefresh.PullToRefreshBox
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.snapshotFlow
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.input.ImeAction
import cl.uct.ojociudadano.data.model.Incident
import cl.uct.ojociudadano.ui.components.LoadingContent
import kotlinx.coroutines.flow.first

@Composable
internal fun IncidentSearchField(
    text: String,
    onTextChanged: (String) -> Unit,
    onClear: () -> Unit,
    modifier: Modifier = Modifier
) {
    OutlinedTextField(
        value = text,
        onValueChange = onTextChanged,
        modifier = modifier.fillMaxWidth(),
        label = { Text("Buscar incidentes") },
        singleLine = true,
        keyboardOptions = KeyboardOptions(imeAction = ImeAction.Done),
        trailingIcon = {
            TextButton(onClick = onClear, enabled = text.isNotEmpty()) { Text("Limpiar") }
        }
    )
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
internal fun IncidentListing(
    state: IncidentListState,
    onRefresh: () -> Unit,
    onRetry: () -> Unit,
    onNextPage: () -> Unit,
    onRetryPage: () -> Unit,
    contentPadding: PaddingValues,
    verticalArrangement: Arrangement.Vertical,
    emptyMessage: String,
    modifier: Modifier = Modifier,
    header: (@Composable () -> Unit)? = null,
    emptyState: (@Composable () -> Unit)? = null,
    row: @Composable (Incident) -> Unit
) {
    val listState = key(state.listVersion) { rememberLazyListState() }
    val requestNextPage by rememberUpdatedState(onNextPage)
    val expectedCount = state.incidents.size + if (header == null) 0 else 1
    LaunchedEffect(listState, state.canLoadMore, state.pageError, expectedCount) {
        if (state.canLoadMore && state.pageError == null) {
            snapshotFlow {
                val layout = listState.layoutInfo
                val lastVisible = layout.visibleItemsInfo.lastOrNull()?.index ?: -1
                layout.totalItemsCount == expectedCount && lastVisible >= maxOf(0, expectedCount - 3)
            }.first { it }
            requestNextPage()
        }
    }
    PullToRefreshBox(isRefreshing = state.isRefreshing, onRefresh = onRefresh, modifier = modifier) {
        if (state.status == IncidentsUiState.Loading && !state.isRefreshing) {
            LoadingContent(message = "Cargando incidentes…", modifier = Modifier.fillMaxSize())
        } else {
            LazyColumn(
                state = listState,
                modifier = Modifier.fillMaxSize().testTag("incident_list"),
                contentPadding = contentPadding,
                verticalArrangement = verticalArrangement
            ) {
                if (header != null) item { header() }
                if (state.status is IncidentsUiState.Error || state.status == IncidentsUiState.Empty) {
                    item {
                        if (state.status == IncidentsUiState.Empty && emptyState != null) {
                            emptyState()
                        } else {
                            IncidentLoadState(
                                state.status,
                                onRetry,
                                emptyMessage = if (state.searchText.isNotBlank()) {
                                    "No se encontraron incidentes con esta búsqueda."
                                } else {
                                    emptyMessage
                                }
                            )
                        }
                    }
                }
                items(state.incidents, key = { it.id }) { incident -> row(incident) }
                val pageError = state.pageError
                if (state.isLoadingMore) {
                    item { LoadingContent(message = "Cargando más incidentes…", modifier = Modifier.fillMaxWidth()) }
                } else if (pageError != null) {
                    item { IncidentLoadState(IncidentsUiState.Error(pageError), onRetryPage) }
                }
            }
        }
    }
}
