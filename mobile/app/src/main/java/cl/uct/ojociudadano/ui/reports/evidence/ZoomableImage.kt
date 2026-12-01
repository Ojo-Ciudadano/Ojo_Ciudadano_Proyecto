package cl.uct.ojociudadano.ui.reports.evidence

import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.foundation.gestures.calculateCentroid
import androidx.compose.foundation.gestures.calculatePan
import androidx.compose.foundation.gestures.calculateZoom
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.isSpecified
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.pointer.PointerEvent
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.input.pointer.positionChanged
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.unit.IntSize
import cl.uct.ojociudadano.domain.model.Evidence

private const val MinScale = 1f
private const val MaxScale = 5f
private const val DoubleTapScale = 2.5f

/**
 * Fotografía con pinch-to-zoom, doble toque y paneo.
 *
 * A escala 1x los gestos de un dedo no se consumen, de modo que el
 * `HorizontalPager` que la contiene puede cambiar de página. Con zoom activo
 * el arrastre mueve la fotografía dentro de sus límites.
 *
 * @param resetSignal al cambiar este valor se restablece el zoom. El visor le
 * pasa la página actual para que cada cambio de foto vuelva a 1x.
 */
@Composable
internal fun ZoomableImage(
    evidence: Evidence,
    position: Int,
    total: Int,
    resetSignal: Any?,
    modifier: Modifier = Modifier
) {
    var scale by remember { mutableFloatStateOf(MinScale) }
    var offset by remember { mutableStateOf(Offset.Zero) }
    var viewport by remember { mutableStateOf(IntSize.Zero) }

    LaunchedEffect(resetSignal) {
        scale = MinScale
        offset = Offset.Zero
    }

    Box(
        modifier = modifier
            .fillMaxSize()
            .onSizeChanged { viewport = it }
            .pointerInput(evidence.id) {
                detectTapGestures(
                    onDoubleTap = { tap ->
                        if (scale > MinScale) {
                            scale = MinScale
                            offset = Offset.Zero
                        } else {
                            val newScale = DoubleTapScale
                            val center = viewport.center
                            scale = newScale
                            offset = clampOffset(
                                offset = -(tap - center) * (newScale - MinScale),
                                scale = newScale,
                                viewport = viewport
                            )
                        }
                    }
                )
            }
            .pointerInput(evidence.id) {
                awaitEachGesture {
                    awaitFirstDown(requireUnconsumed = false)
                    var event: PointerEvent
                    do {
                        event = awaitPointerEvent()
                        val pressedPointers = event.changes.count { it.pressed }
                        val handleGesture = pressedPointers > 1 || scale > MinScale
                        if (handleGesture) {
                            val zoomChange = event.calculateZoom()
                            val panChange = event.calculatePan()
                            val newScale = (scale * zoomChange).coerceIn(MinScale, MaxScale)
                            val previousScale = scale
                            val centroid = event.calculateCentroid(useCurrent = false)
                            val anchor = if (centroid.isSpecified) {
                                centroid - viewport.center
                            } else {
                                Offset.Zero
                            }
                            val scaleRatio = newScale / previousScale
                            offset = clampOffset(
                                offset = (offset - anchor) * scaleRatio + anchor + panChange,
                                scale = newScale,
                                viewport = viewport
                            )
                            scale = newScale
                            event.changes.forEach { change ->
                                if (change.positionChanged()) {
                                    change.consume()
                                }
                            }
                        }
                    } while (event.changes.any { it.pressed })
                }
            }
            .graphicsLayer {
                scaleX = scale
                scaleY = scale
                translationX = offset.x
                translationY = offset.y
            }
            .testTag(IncidentEvidenceTestTags.viewerPhoto(evidence.id))
    ) {
        IncidentEvidencePhoto(
            evidence = evidence,
            position = position,
            total = total,
            compact = false,
            modifier = Modifier.fillMaxSize()
        )
    }
}

private val IntSize.center: Offset
    get() = Offset(width / 2f, height / 2f)

private fun clampOffset(offset: Offset, scale: Float, viewport: IntSize): Offset {
    val maxX = (viewport.width * (scale - MinScale)) / 2f
    val maxY = (viewport.height * (scale - MinScale)) / 2f
    return Offset(
        x = offset.x.coerceIn(-maxX, maxX),
        y = offset.y.coerceIn(-maxY, maxY)
    )
}
