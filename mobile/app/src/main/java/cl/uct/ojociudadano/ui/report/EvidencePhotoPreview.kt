package cl.uct.ojociudadano.ui.report

import android.net.Uri
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.BrokenImage
import androidx.compose.material.icons.filled.Close
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.IconButtonDefaults
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.unit.dp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import coil3.compose.AsyncImage
import cl.uct.ojociudadano.data.model.IncidentPhotoEvidence
import cl.uct.ojociudadano.ui.theme.EvidenceCanvas
import cl.uct.ojociudadano.ui.theme.EvidenceScrim
import cl.uct.ojociudadano.ui.theme.OnEvidenceCanvas
import cl.uct.ojociudadano.ui.theme.Spacing

private val ThumbnailSize = 112.dp

/**
 * Miniatura de una fotografía agregada al formulario.
 *
 * La imagen se carga desde su URI local. Si el archivo ya no está disponible o
 * no puede decodificarse, se muestra un marcador visual en lugar de propagar
 * el error, se informa una sola vez mediante [onPreviewError] y la miniatura
 * sigue siendo eliminable.
 */
@Composable
internal fun EvidencePhotoThumbnail(
    photo: IncidentPhotoEvidence,
    position: Int,
    total: Int,
    enabled: Boolean,
    onRemove: () -> Unit,
    onOpenPreview: () -> Unit,
    onPreviewError: () -> Unit,
    modifier: Modifier = Modifier,
    uploadStatus: EvidenceUploadStatus? = null
) {
    var loaded by remember(photo.localUri) { mutableStateOf(false) }
    var loadFailed by remember(photo.localUri) { mutableStateOf(false) }
    var errorReported by remember(photo.localUri) { mutableStateOf(false) }

    Card(
        modifier = modifier
            .size(ThumbnailSize)
            .testTag(ReportPhotoTestTags.thumbnail(photo.fileName)),
        colors = CardDefaults.cardColors(
            containerColor = MaterialTheme.colorScheme.surfaceVariant
        )
    ) {
        Box(modifier = Modifier.fillMaxSize()) {
            AsyncImage(
                model = Uri.parse(photo.localUri),
                contentDescription = "Fotografía $position de $total",
                contentScale = ContentScale.Crop,
                modifier = Modifier
                    .fillMaxSize()
                    .then(
                        if (loaded) {
                            Modifier.testTag(ReportPhotoTestTags.loaded(photo.fileName))
                        } else {
                            Modifier
                        }
                    ),
                onSuccess = {
                    loaded = true
                    loadFailed = false
                },
                onError = {
                    loaded = false
                    loadFailed = true

                    if (!errorReported) {
                        errorReported = true
                        onPreviewError()
                    }
                }
            )

            if (loadFailed) {
                Box(
                    modifier = Modifier
                        .fillMaxSize()
                        .background(MaterialTheme.colorScheme.surfaceVariant)
                        .testTag(ReportPhotoTestTags.previewError(photo.fileName)),
                    contentAlignment = Alignment.Center
                ) {
                    Column(
                        horizontalAlignment = Alignment.CenterHorizontally,
                        verticalArrangement = Arrangement.spacedBy(4.dp)
                    ) {
                        Icon(
                            imageVector = Icons.Filled.BrokenImage,
                            contentDescription = null,
                            tint = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                        Text(
                            text = "No disponible",
                            style = MaterialTheme.typography.labelSmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                }
            }

            Box(
                modifier = Modifier
                    .matchParentSize()
                    .clickable(
                        onClickLabel = "Ver fotografía $position de $total",
                        onClick = onOpenPreview
                    )
            )

            EvidenceUploadBadge(
                status = uploadStatus,
                fileName = photo.fileName,
                modifier = Modifier
                    .align(Alignment.BottomStart)
                    .padding(6.dp)
            )

            IconButton(
                onClick = onRemove,
                enabled = enabled && (uploadStatus?.canRemove ?: true),
                modifier = Modifier
                    .align(Alignment.TopEnd)
                    .padding(4.dp)
                    .size(48.dp)
                    .background(EvidenceScrim, CircleShape)
                    .testTag(ReportPhotoTestTags.removeButton(photo.fileName))
            ) {
                Icon(
                    imageVector = Icons.Filled.Close,
                    contentDescription = "Eliminar fotografía $position",
                    tint = OnEvidenceCanvas
                )
            }
        }
    }
}

/**
 * Insignia con el estado de subida de una evidencia.
 *
 * Se dibuja encima de la miniatura para que el resultado parcial de la subida
 * sea legible sin abrir el detalle de cada fotografía.
 */
@Composable
private fun EvidenceUploadBadge(
    status: EvidenceUploadStatus?,
    fileName: String,
    modifier: Modifier = Modifier
) {
    if (status == null) return

    val containerColor = when (status) {
        EvidenceUploadStatus.COMPLETED -> MaterialTheme.colorScheme.primary
        EvidenceUploadStatus.ERROR -> MaterialTheme.colorScheme.error
        EvidenceUploadStatus.UPLOADING,
        EvidenceUploadStatus.PENDING,
        EvidenceUploadStatus.UNCERTAIN -> EvidenceScrim
    }
    val contentColor = when (status) {
        EvidenceUploadStatus.COMPLETED -> MaterialTheme.colorScheme.onPrimary
        EvidenceUploadStatus.ERROR -> MaterialTheme.colorScheme.onError
        EvidenceUploadStatus.UPLOADING,
        EvidenceUploadStatus.PENDING,
        EvidenceUploadStatus.UNCERTAIN -> OnEvidenceCanvas
    }

    Text(
        text = status.label,
        modifier = modifier
            .background(containerColor, RoundedCornerShape(6.dp))
            .padding(horizontal = 6.dp, vertical = 2.dp)
            .testTag(ReportPhotoTestTags.uploadStatus(fileName)),
        color = contentColor,
        style = MaterialTheme.typography.labelSmall
    )
}

private val EvidenceUploadStatus.label: String
    get() = when (this) {
        EvidenceUploadStatus.PENDING -> "Pendiente"
        EvidenceUploadStatus.UPLOADING -> "Subiendo…"
        EvidenceUploadStatus.COMPLETED -> "Subida"
        EvidenceUploadStatus.ERROR -> "Rechazada"
        EvidenceUploadStatus.UNCERTAIN -> "Sin confirmar"
    }

/**
 * Vista previa a pantalla completa de una fotografía.
 *
 * Se apoya en el mismo URI local que la miniatura. Un fallo de carga se
 * representa dentro del diálogo y se informa una sola vez mediante
 * [onPreviewError] para que la pantalla de creación no se cierre.
 */
@Composable
internal fun EvidencePhotoPreviewDialog(
    photo: IncidentPhotoEvidence,
    onDismiss: () -> Unit,
    onPreviewError: () -> Unit
) {
    var loadFailed by remember(photo.localUri) { mutableStateOf(false) }
    var errorReported by remember(photo.localUri) { mutableStateOf(false) }

    Dialog(
        onDismissRequest = onDismiss,
        properties = DialogProperties(usePlatformDefaultWidth = false)
    ) {
        Surface(
            modifier = Modifier
                .fillMaxSize()
                .testTag(ReportPhotoTestTags.PREVIEW_DIALOG),
            color = EvidenceCanvas
        ) {
            Box(modifier = Modifier.fillMaxSize()) {
                AsyncImage(
                    model = Uri.parse(photo.localUri),
                    contentDescription = "Vista previa de la fotografía",
                    contentScale = ContentScale.Fit,
                    modifier = Modifier
                        .fillMaxSize()
                        .padding(Spacing.medium),
                    onSuccess = { loadFailed = false },
                    onError = {
                        loadFailed = true

                        if (!errorReported) {
                            errorReported = true
                            onPreviewError()
                        }
                    }
                )

                if (loadFailed) {
                    Column(
                        modifier = Modifier.align(Alignment.Center),
                        horizontalAlignment = Alignment.CenterHorizontally,
                        verticalArrangement = Arrangement.spacedBy(Spacing.small)
                    ) {
                        Icon(
                            imageVector = Icons.Filled.BrokenImage,
                            contentDescription = null,
                            tint = OnEvidenceCanvas
                        )
                        Text(
                            text = "No fue posible mostrar la fotografía",
                            color = OnEvidenceCanvas,
                            style = MaterialTheme.typography.bodyMedium
                        )
                    }
                }

                IconButton(
                    onClick = onDismiss,
                    colors = IconButtonDefaults.iconButtonColors(
                        containerColor = EvidenceScrim,
                        contentColor = OnEvidenceCanvas
                    ),
                    modifier = Modifier
                        .align(Alignment.TopEnd)
                        .padding(Spacing.medium)
                        .testTag(ReportPhotoTestTags.CLOSE_PREVIEW_BUTTON)
                ) {
                    Icon(
                        imageVector = Icons.Filled.Close,
                        contentDescription = "Cerrar vista previa"
                    )
                }

                Text(
                    text = formatEvidencePhotoSize(photo.sizeBytes),
                    modifier = Modifier
                        .align(Alignment.BottomCenter)
                        .padding(Spacing.medium)
                        .background(EvidenceScrim, CircleShape)
                        .padding(horizontal = Spacing.small, vertical = Spacing.extraSmall),
                    color = OnEvidenceCanvas,
                    style = MaterialTheme.typography.bodySmall
                )
            }
        }
    }
}
