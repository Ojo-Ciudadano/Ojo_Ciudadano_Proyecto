package cl.uct.ojociudadano.ui.map

import androidx.compose.foundation.BorderStroke
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.SelectableChipColors
import androidx.compose.runtime.Composable
import androidx.compose.ui.unit.dp

/**
 * Colores sólidos para los chips del mapa.
 *
 * Los chips de filtro de Material 3 usan un fondo transparente por defecto, lo
 * que los vuelve difíciles de distinguir sobre el mapa. Estos colores mantienen
 * el fondo blanco del tema claro y usan el azul principal para el borde, el
 * texto y el estado seleccionado.
 */
@Composable
internal fun mapFilterChipColors(): SelectableChipColors =
    FilterChipDefaults.filterChipColors(
        containerColor = MaterialTheme.colorScheme.surface,
        labelColor = MaterialTheme.colorScheme.primary,
        iconColor = MaterialTheme.colorScheme.primary,
        selectedContainerColor = MaterialTheme.colorScheme.primary,
        selectedLabelColor = MaterialTheme.colorScheme.onPrimary,
        selectedLeadingIconColor = MaterialTheme.colorScheme.onPrimary,
        selectedTrailingIconColor = MaterialTheme.colorScheme.onPrimary
    )

/** Borde azul oscuro que separa los chips del fondo del mapa. */
@Composable
internal fun mapFilterChipBorder(selected: Boolean): BorderStroke =
    FilterChipDefaults.filterChipBorder(
        enabled = true,
        selected = selected,
        borderColor = MaterialTheme.colorScheme.primary.copy(alpha = 0.45f),
        selectedBorderColor = MaterialTheme.colorScheme.primary,
        borderWidth = 1.dp,
        selectedBorderWidth = 1.dp
    )
