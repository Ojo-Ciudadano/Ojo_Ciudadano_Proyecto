package cl.uct.ojociudadano.ui.map

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.FilterList
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import cl.uct.ojociudadano.ui.theme.Spacing
import cl.uct.ojociudadano.ui.theme.incidentStatusTone

/**
 * Controles de filtrado de la pantalla de mapa.
 *
 * Las opciones provienen de los incidentes ya cargados y cada selección solo
 * actualiza el estado local del [MapViewModel]; no se consulta nuevamente al
 * backend.
 */
@Composable
internal fun MapIncidentFilterBar(
    filters: MapIncidentFilters,
    categoryOptions: List<MapFilterOption>,
    statusOptions: List<MapFilterOption>,
    visibleCount: Int,
    totalCount: Int,
    onCategorySelected: (String?) -> Unit,
    onStatusSelected: (String?) -> Unit,
    onReset: () -> Unit,
    onHide: () -> Unit,
    modifier: Modifier = Modifier
) {
    Surface(
        modifier = modifier
            .fillMaxWidth()
            .testTag(MapTestTags.FILTERS),
        shape = MaterialTheme.shapes.medium,
        color = MaterialTheme.colorScheme.surface,
        tonalElevation = 0.dp,
        shadowElevation = 4.dp,
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.primary)
    ) {
        Column(
            modifier = Modifier.padding(horizontal = 16.dp, vertical = 12.dp),
            verticalArrangement = Arrangement.spacedBy(Spacing.small)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        "Filtros del mapa",
                        style = MaterialTheme.typography.titleSmall,
                        fontWeight = FontWeight.Bold
                    )
                    Text(
                        text = "$visibleCount de $totalCount incidentes visibles",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                        modifier = Modifier.testTag(MapTestTags.FILTER_VISIBLE_COUNT)
                    )
                }
                TextButton(
                    onClick = onReset,
                    enabled = !filters.isEmpty,
                    modifier = Modifier.testTag(MapTestTags.FILTER_RESET)
                ) {
                    Text("Restablecer")
                }
                IconButton(
                    onClick = onHide,
                    modifier = Modifier.testTag(MapTestTags.FILTERS_HIDE)
                ) {
                    Icon(
                        imageVector = Icons.Filled.Close,
                        contentDescription = "Ocultar filtros"
                    )
                }
            }

            if (categoryOptions.isNotEmpty()) {
                MapFilterChipRow(
                    label = "Categoría",
                    allLabel = "Todas",
                    options = categoryOptions,
                    selectedValue = filters.categoryId,
                    testTagPrefix = MapTestTags.FILTER_CATEGORY_PREFIX,
                    onValueSelected = onCategorySelected
                )
            }

            if (statusOptions.isNotEmpty()) {
                MapFilterChipRow(
                    label = "Estado",
                    allLabel = "Todos",
                    options = statusOptions,
                    selectedValue = filters.statusId,
                    testTagPrefix = MapTestTags.FILTER_STATUS_PREFIX,
                    onValueSelected = onStatusSelected,
                    optionIcon = { option ->
                        val tone = incidentStatusTone(option.label)
                        Box(Modifier.size(14.dp).background(tone.container, CircleShape)
                            .border(1.dp, tone.content, CircleShape))
                    }
                )
            }
            Text(
                "El color del marcador indica el estado y el número, la prioridad.",
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
        }
    }
}

/**
 * Botón compacto que vuelve a mostrar los filtros cuando están ocultos.
 *
 * Mantiene visible de forma discreta cuántos criterios están activos sin tapar
 * el mapa con el panel completo.
 */
@Composable
internal fun MapFilterToggle(
    activeFilterCount: Int,
    onClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    FilterChip(
        selected = activeFilterCount > 0,
        onClick = onClick,
        label = {
            Text(
                if (activeFilterCount > 0) {
                    "Filtros ($activeFilterCount)"
                } else {
                    "Filtros"
                }
            )
        },
        leadingIcon = {
            Icon(
                imageVector = Icons.Filled.FilterList,
                contentDescription = null,
                modifier = Modifier.size(FilterChipDefaults.IconSize)
            )
        },
        colors = mapFilterChipColors(),
        border = mapFilterChipBorder(activeFilterCount > 0),
        modifier = modifier.testTag(MapTestTags.FILTERS_TOGGLE)
    )
}

@Composable
private fun MapFilterChipRow(
    label: String,
    allLabel: String,
    options: List<MapFilterOption>,
    selectedValue: String?,
    testTagPrefix: String,
    onValueSelected: (String?) -> Unit,
    optionIcon: (@Composable (MapFilterOption) -> Unit)? = null
) {
    Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
        Text(
            label,
            style = MaterialTheme.typography.labelMedium,
            color = MaterialTheme.colorScheme.onSurfaceVariant
        )
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .horizontalScroll(rememberScrollState()),
            horizontalArrangement = Arrangement.spacedBy(Spacing.small)
        ) {
            FilterChip(
                selected = selectedValue == null,
                onClick = { onValueSelected(null) },
                label = { Text(allLabel) },
                colors = mapFilterChipColors(),
                border = mapFilterChipBorder(selectedValue == null),
                modifier = Modifier.testTag("${testTagPrefix}all")
            )
            options.forEach { option ->
                val selected = option.value == selectedValue
                FilterChip(
                    selected = selected,
                    onClick = {
                        onValueSelected(if (selected) null else option.value)
                    },
                    label = { Text(option.label) },
                    leadingIcon = optionIcon?.let { icon -> { icon(option) } },
                    colors = mapFilterChipColors(),
                    border = mapFilterChipBorder(selected),
                    modifier = Modifier.testTag(testTagPrefix + option.value)
                )
            }
        }
    }
}
