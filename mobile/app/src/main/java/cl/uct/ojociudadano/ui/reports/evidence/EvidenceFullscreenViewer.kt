package cl.uct.ojociudadano.ui.reports.evidence

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.pager.HorizontalPager
import androidx.compose.foundation.pager.rememberPagerState
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Close
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.unit.dp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import cl.uct.ojociudadano.domain.model.Evidence

/**
 * Visor modal de evidencias a pantalla completa.
 *
 * Mantiene su propio [HorizontalPager] sincronizado con el contador y los
 * indicadores. El zoom se reinicia al cambiar de página o al cerrar el visor.
 *
 * @param initialIndex foto del carrusel sobre la que se abrió el visor.
 * @param onClose recibe la última página vista para que el detalle pueda
 * sincronizar su carrusel al volver.
 */
@Composable
fun EvidenceFullscreenViewer(
    evidences: List<Evidence>,
    initialIndex: Int,
    onClose: (Int) -> Unit,
    modifier: Modifier = Modifier
) {
    val photos = remember(evidences) { evidences.photoEvidences() }
    if (photos.isEmpty()) {
        return
    }

    val startPage = initialIndex.coerceIn(0, photos.lastIndex)
    val pagerState = rememberPagerState(initialPage = startPage) { photos.size }
    var closed by remember { mutableStateOf(false) }

    val closeViewer = {
        if (!closed) {
            closed = true
            onClose(pagerState.currentPage)
        }
    }

    BackHandler(onBack = closeViewer)

    Dialog(
        onDismissRequest = closeViewer,
        properties = DialogProperties(
            dismissOnBackPress = true,
            dismissOnClickOutside = false,
            usePlatformDefaultWidth = false
        )
    ) {
        Box(
            modifier = modifier
                .fillMaxSize()
                .background(Color.Black)
                .testTag(IncidentEvidenceTestTags.FULLSCREEN_VIEWER)
        ) {
            HorizontalPager(
                state = pagerState,
                modifier = Modifier
                    .fillMaxSize()
                    .testTag(IncidentEvidenceTestTags.VIEWER_PAGER),
                key = { page -> photos[page].id }
            ) { page ->
                ZoomableImage(
                    evidence = photos[page],
                    position = page + 1,
                    total = photos.size,
                    resetSignal = pagerState.currentPage
                )
            }

            Row(
                modifier = Modifier
                    .align(Alignment.TopCenter)
                    .fillMaxWidth()
                    .statusBarsPadding()
                    .padding(horizontal = 12.dp, vertical = 8.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = "${pagerState.currentPage + 1} / ${photos.size}",
                    modifier = Modifier
                        .weight(1f)
                        .testTag(IncidentEvidenceTestTags.VIEWER_COUNTER),
                    style = MaterialTheme.typography.titleMedium,
                    color = Color.White
                )
                IconButton(
                    onClick = closeViewer,
                    modifier = Modifier.testTag(IncidentEvidenceTestTags.VIEWER_CLOSE)
                ) {
                    Icon(
                        imageVector = Icons.Filled.Close,
                        contentDescription = "Cerrar visor de evidencias",
                        tint = Color.White
                    )
                }
            }

            EvidencePageIndicator(
                currentPage = pagerState.currentPage,
                pageCount = photos.size,
                modifier = Modifier
                    .align(Alignment.BottomCenter)
                    .navigationBarsPadding()
                    .padding(bottom = 24.dp)
                    .testTag(IncidentEvidenceTestTags.VIEWER_INDICATOR),
                activeColor = Color.White,
                inactiveColor = Color.White.copy(alpha = 0.35f)
            )
        }
    }
}
