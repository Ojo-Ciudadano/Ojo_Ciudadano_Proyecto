package cl.uct.ojociudadano.ui.components

import androidx.compose.foundation.layout.*
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Visibility
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.setValue
import androidx.compose.runtime.remember
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.text.rememberTextMeasurer
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import cl.uct.ojociudadano.R
import cl.uct.ojociudadano.ui.theme.Spacing

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun CitizenHeader(title: String, subtitle: String = "Ojo Ciudadano", onBack: (() -> Unit)? = null,
                  actions: @Composable RowScope.() -> Unit = {}) {
    val density = LocalDensity.current
    val measurer = rememberTextMeasurer()
    var actionsWidth by remember { mutableIntStateOf(0) }
    BoxWithConstraints {
        val textWidth = with(density) { (maxWidth - 80.dp).roundToPx() - actionsWidth }.coerceAtLeast(1)
        val titleHeight = measurer.measure(title, style = MaterialTheme.typography.titleLarge,
            maxLines = 2, constraints = Constraints(maxWidth = textWidth)).size.height
        val subtitleHeight = measurer.measure(subtitle, style = MaterialTheme.typography.labelMedium,
            maxLines = 1, constraints = Constraints(maxWidth = textWidth)).size.height
        val headerHeight = maxOf(64.dp, with(density) { (titleHeight + subtitleHeight).toDp() } + 16.dp)
        TopAppBar(
            expandedHeight = headerHeight,
            title = {
                Column {
                    Text(title, style = MaterialTheme.typography.titleLarge, maxLines = 2, overflow = TextOverflow.Ellipsis)
                    Text(subtitle, style = MaterialTheme.typography.labelMedium, maxLines = 1, overflow = TextOverflow.Ellipsis)
                }
            },
            navigationIcon = {
                if (onBack != null) IconButton(onClick = onBack, modifier = Modifier.size(Spacing.touchTarget)) {
                    Icon(Icons.AutoMirrored.Filled.ArrowBack, "Volver")
                } else Icon(Icons.Default.Visibility, null, Modifier.padding(12.dp).size(24.dp))
            },
            actions = {
                Row(Modifier.onSizeChanged { actionsWidth = it.width }, content = actions)
            },
            windowInsets = WindowInsets(0, 0, 0, 0),
            colors = TopAppBarDefaults.topAppBarColors(
                containerColor = MaterialTheme.colorScheme.primary,
                titleContentColor = MaterialTheme.colorScheme.onPrimary,
                navigationIconContentColor = MaterialTheme.colorScheme.onPrimary,
                actionIconContentColor = MaterialTheme.colorScheme.onPrimary
            )
        )
    }
}

@Composable
fun CitizenMessage(
    message: String,
    modifier: Modifier = Modifier,
    isError: Boolean = false,
    onDismiss: (() -> Unit)? = null
) {
    Surface(modifier.fillMaxWidth(), shape = MaterialTheme.shapes.medium,
        color = if (isError) MaterialTheme.colorScheme.errorContainer else MaterialTheme.colorScheme.primaryContainer) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Text(message, Modifier.weight(1f).padding(Spacing.medium),
                color = if (isError) MaterialTheme.colorScheme.onErrorContainer else MaterialTheme.colorScheme.onPrimaryContainer,
                style = MaterialTheme.typography.bodyMedium)
            onDismiss?.let { dismiss ->
                IconButton(onClick = dismiss) {
                    Icon(Icons.Default.Close, contentDescription = stringResource(R.string.dismiss_notice))
                }
            }
        }
    }
}
