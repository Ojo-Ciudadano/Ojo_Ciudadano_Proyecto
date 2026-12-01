package cl.uct.ojociudadano.ui.components

import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.composed
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawWithCache
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Shape
import androidx.compose.ui.unit.dp

/** Duración de un ciclo completo de la animación de carga. */
private const val ShimmerDurationMillis = 1_200

/**
 * Pinta un degradado animado sobre el componente.
 *
 * Se usa mientras una imagen remota (evidencia o avatar) todavía no está
 * disponible. La animación se construye únicamente con APIs nativas de
 * Compose, sin recursos ni dependencias externas.
 *
 * @param shape recorte aplicado al degradado.
 * @param baseColor color de fondo; por defecto, la superficie variante del tema.
 * @param highlightColor color del brillo que recorre el componente.
 */
fun Modifier.shimmer(
    shape: Shape = RoundedCornerShape(12.dp),
    baseColor: Color? = null,
    highlightColor: Color? = null,
    durationMillis: Int = ShimmerDurationMillis
): Modifier = composed {
    val base = baseColor ?: MaterialTheme.colorScheme.surfaceVariant
    val highlight = highlightColor ?: MaterialTheme.colorScheme.surface
    val transition = rememberInfiniteTransition(label = "shimmer")
    val progress by transition.animateFloat(
        initialValue = 0f,
        targetValue = 1f,
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = durationMillis, easing = LinearEasing),
            repeatMode = RepeatMode.Restart
        ),
        label = "shimmer_progress"
    )

    clip(shape).drawWithCache {
        val bandWidth = size.width.coerceAtLeast(1f) * 0.7f
        val travel = size.width + bandWidth * 2f
        val bandStart = -bandWidth + travel * progress
        val brush = Brush.linearGradient(
            colors = listOf(
                base.copy(alpha = 0.55f),
                highlight.copy(alpha = 0.95f),
                base.copy(alpha = 0.55f)
            ),
            start = Offset(bandStart, 0f),
            end = Offset(bandStart + bandWidth, size.height.coerceAtLeast(1f))
        )
        onDrawBehind { drawRect(brush = brush) }
    }
}

/**
 * Bloque reutilizable que representa contenido pendiente de cargar.
 *
 * Permite construir esqueletos de fotografías, avatares o líneas de texto sin
 * duplicar la animación en cada pantalla.
 */
@Composable
fun ShimmerBox(
    modifier: Modifier = Modifier,
    shape: Shape = RoundedCornerShape(12.dp)
) {
    Box(modifier = modifier.shimmer(shape = shape))
}
