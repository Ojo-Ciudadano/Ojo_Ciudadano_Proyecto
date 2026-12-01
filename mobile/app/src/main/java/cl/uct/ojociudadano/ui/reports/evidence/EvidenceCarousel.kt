package cl.uct.ojociudadano.ui.reports.evidence

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.pager.HorizontalPager
import androidx.compose.foundation.pager.rememberPagerState
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.unit.dp
import cl.uct.ojociudadano.domain.model.Evidence
import cl.uct.ojociudadano.ui.theme.Spacing
import kotlinx.coroutines.launch

private val CarouselPhotoHeight = 220.dp

/**
 * Carrusel horizontal de evidencias fotográficas del detalle.
 *
 * Al tocar una fotografía abre [EvidenceFullscreenViewer] en ese índice. Al
 * cerrar el visor, el carrusel se sincroniza con la última página vista.
 */
@Composable
fun EvidenceCarousel(
    evidences: List<Evidence>,
    modifier: Modifier = Modifier
) {
    val photos = remember(evidences) { evidences.photoEvidences() }
    if (photos.isEmpty()) {
        return
    }

    val pagerState = rememberPagerState { photos.size }
    val scope = rememberCoroutineScope()
    var viewerVisible by rememberSaveable { mutableStateOf(false) }
    var viewerIndex by rememberSaveable { mutableIntStateOf(0) }

    Column(
        modifier = modifier.fillMaxWidth(),
        verticalArrangement = Arrangement.spacedBy(Spacing.small)
    ) {
        HorizontalPager(
            state = pagerState,
            modifier = Modifier
                .fillMaxWidth()
                .height(CarouselPhotoHeight)
                .testTag(IncidentEvidenceTestTags.GALLERY),
            key = { page -> photos[page].id }
        ) { page ->
            IncidentEvidencePhoto(
                evidence = photos[page],
                position = page + 1,
                total = photos.size,
                compact = false,
                modifier = Modifier.fillMaxSize(),
                onClick = {
                    viewerIndex = page
                    viewerVisible = true
                }
            )
        }

        Row(verticalAlignment = Alignment.CenterVertically) {
            EvidencePageIndicator(
                currentPage = pagerState.currentPage,
                pageCount = photos.size,
                modifier = Modifier
                    .weight(1f)
                    .testTag(IncidentEvidenceTestTags.PAGE_INDICATOR)
            )
            Text(
                text = "${pagerState.currentPage + 1} / ${photos.size}",
                modifier = Modifier.testTag(IncidentEvidenceTestTags.PAGE_COUNTER),
                style = MaterialTheme.typography.labelMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
        }
    }

    if (viewerVisible && viewerIndex in photos.indices) {
        EvidenceFullscreenViewer(
            evidences = photos,
            initialIndex = viewerIndex,
            onClose = { lastIndex ->
                viewerVisible = false
                val target = lastIndex.coerceIn(photos.indices)
                if (target != pagerState.currentPage) {
                    scope.launch { pagerState.animateScrollToPage(target) }
                }
            }
        )
    }
}
