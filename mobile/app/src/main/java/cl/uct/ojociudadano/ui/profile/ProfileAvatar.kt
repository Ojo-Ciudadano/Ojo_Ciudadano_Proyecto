package cl.uct.ojociudadano.ui.profile

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import cl.uct.ojociudadano.R
import cl.uct.ojociudadano.data.media.ProfileAvatarImage
import cl.uct.ojociudadano.ui.components.CitizenMessage
import coil3.compose.AsyncImage
import coil3.request.CachePolicy
import coil3.request.ImageRequest
import java.util.Locale

@Composable
internal fun ProfileAvatar(state: ProfileUiState.Success, isBusy: Boolean) {
    val profile = state.profile
    val initials = remember(profile.name, profile.email) {
        profile.name.trim().split(Regex("\\s+")).filter(String::isNotEmpty)
            .let { words -> if (words.size > 1) listOf(words.first(), words.last()) else words }
            .joinToString("") { it.take(1) }
            .ifEmpty { profile.email.take(1) }
            .uppercase(Locale.ROOT)
    }
    val image = profile.avatarUrl?.let { ProfileAvatarImage(it, profile.id, state.avatarRevision) }
    val context = LocalContext.current
    val request = remember(context, image) {
        image?.let {
            // El Gateway reutiliza la URL para todas las fotos de una cuenta.
            ImageRequest.Builder(context).data(it)
                .memoryCachePolicy(CachePolicy.DISABLED)
                .diskCachePolicy(CachePolicy.DISABLED)
                .build()
        }
    }
    var imageLoaded by remember(request) { mutableStateOf(false) }
    val description = stringResource(R.string.profile_avatar_description)
    Box(
        modifier = Modifier.size(56.dp).clip(CircleShape)
            .background(MaterialTheme.colorScheme.surface),
        contentAlignment = Alignment.Center
    ) {
        if (!imageLoaded) {
            Text(initials, style = MaterialTheme.typography.titleMedium)
        }
        if (request != null) {
            AsyncImage(
                model = request,
                contentDescription = if (imageLoaded) description else null,
                modifier = Modifier.fillMaxSize(),
                contentScale = ContentScale.Crop,
                onLoading = { imageLoaded = false },
                onSuccess = { imageLoaded = true },
                onError = { imageLoaded = false }
            )
        }
        if (isBusy) {
            val progressLabel = stringResource(R.string.profile_avatar_progress)
            Box(
                modifier = Modifier.fillMaxSize()
                    .background(MaterialTheme.colorScheme.surface.copy(alpha = 0.82f)),
                contentAlignment = Alignment.Center
            ) {
                CircularProgressIndicator(
                    modifier = Modifier.size(28.dp).semantics {
                        contentDescription = progressLabel
                    },
                    strokeWidth = 3.dp
                )
            }
        }
    }
}

@Composable
internal fun AvatarSourceDialog(onGallery: () -> Unit, onCamera: () -> Unit, onDismiss: () -> Unit) {
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text(stringResource(R.string.profile_avatar_change)) },
        text = {
            Column {
                TextButton(onClick = onGallery, modifier = Modifier.fillMaxWidth()) {
                    Text(stringResource(R.string.profile_avatar_gallery))
                }
                TextButton(onClick = onCamera, modifier = Modifier.fillMaxWidth()) {
                    Text(stringResource(R.string.profile_avatar_camera))
                }
            }
        },
        confirmButton = { TextButton(onClick = onDismiss) { Text(stringResource(R.string.profile_edit_cancel)) } }
    )
}

@Composable
internal fun AvatarPreviewDialog(
    preview: ProfileAvatarChange.Preview,
    onConfirm: () -> Unit,
    onDismiss: () -> Unit
) {
    var loaded by remember(preview.file) { mutableStateOf(false) }
    var failed by remember(preview.file) { mutableStateOf(false) }
    val context = LocalContext.current
    val request = remember(context, preview.file) {
        ImageRequest.Builder(context).data(preview.file)
            .memoryCachePolicy(CachePolicy.DISABLED)
            .build()
    }
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text(stringResource(R.string.profile_avatar_preview)) },
        text = {
            Column(
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                if (failed) {
                    CitizenMessage(stringResource(R.string.profile_avatar_preview_error), isError = true)
                } else {
                    AsyncImage(
                        model = request,
                        contentDescription = stringResource(R.string.profile_avatar_preview),
                        modifier = Modifier.fillMaxWidth().heightIn(min = 96.dp, max = 220.dp),
                        contentScale = ContentScale.Fit,
                        onSuccess = { loaded = true },
                        onError = { failed = true }
                    )
                }
                preview.error?.let { CitizenMessage(it, isError = true) }
            }
        },
        confirmButton = {
            Button(onClick = onConfirm, enabled = loaded && !failed) {
                Text(stringResource(
                    if (preview.error == null) R.string.profile_avatar_save else R.string.profile_avatar_retry
                ))
            }
        },
        dismissButton = { TextButton(onClick = onDismiss) { Text(stringResource(R.string.profile_edit_cancel)) } }
    )
}
