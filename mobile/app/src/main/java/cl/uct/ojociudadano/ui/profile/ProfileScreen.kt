package cl.uct.ojociudadano.ui.profile

import coil3.request.CachePolicy
import coil3.request.ImageRequest
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.Logout
import androidx.compose.foundation.background
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.TextButton
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.layout.ContentScale
import coil3.compose.AsyncImage
import cl.uct.ojociudadano.data.media.ProfileAvatar
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.RadioButton
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.lifecycle.viewmodel.compose.viewModel
import cl.uct.ojociudadano.OjoCiudadanoApplication
import cl.uct.ojociudadano.R
import cl.uct.ojociudadano.data.model.UserProfile
import cl.uct.ojociudadano.data.preferences.ThemeMode
import cl.uct.ojociudadano.data.session.SessionManager
import cl.uct.ojociudadano.ui.components.CitizenHeader
import cl.uct.ojociudadano.ui.components.CitizenMessage
import cl.uct.ojociudadano.ui.components.ShimmerBox
import cl.uct.ojociudadano.ui.report.photo.rememberGalleryPhotoPickerLauncher
import cl.uct.ojociudadano.ui.report.photo.rememberPhotoCaptureLauncher
import cl.uct.ojociudadano.ui.reports.incidentDate
import cl.uct.ojociudadano.ui.theme.Spacing
import kotlinx.coroutines.launch

/**
 * Perfil del usuario autenticado.
 *
 * El `SessionManager` se recibe por parámetro (en lugar de leerlo del
 * contenedor global) para que la pantalla use exactamente la sesión del grafo
 * de navegación que la muestra.
 */
@Composable
fun ProfileScreen(
    sessionManager: SessionManager,
    modifier: Modifier = Modifier,
    onLogout: () -> Unit = {},
    onBack: (() -> Unit)? = null
) {
    val application = LocalContext.current.applicationContext as OjoCiudadanoApplication
    val model: ProfileViewModel = viewModel(
        factory = remember(application, sessionManager) {
            ProfileViewModel.Factory(
                application.container.profileRepository,
                sessionManager,
                application.container.avatarPhotoStore,
                application.container.avatarImageCompressor
            )
        }
    )
    val themePreferences = application.container.themePreferences
    val themeMode by themePreferences.mode.collectAsState()
    val passwordChange by model.passwordChange.collectAsState()
    ProfileContent(
        model = model,
        onLogout = onLogout,
        themeMode = themeMode,
        onThemeModeChange = themePreferences::setMode,
        modifier = modifier,
        onBack = onBack,
        passwordChange = passwordChange,
        onChangePassword = model::changePassword,
        onPasswordChangeResultHandled = model::clearPasswordChangeResult
    )
}

@Composable
internal fun ProfileContent(
    model: ProfileViewModel,
    onLogout: () -> Unit,
    themeMode: ThemeMode,
    onThemeModeChange: (ThemeMode) -> Unit,
    modifier: Modifier = Modifier,
    onBack: (() -> Unit)? = null,
    passwordChange: PasswordChangeStatus,
    onChangePassword: (String, String, String) -> Unit,
    onPasswordChangeResultHandled: () -> Unit
) {
    val state by model.state.collectAsState()
    val edit by model.edit.collectAsState()
    val avatarChange by model.avatarChange.collectAsState()
    val profileId = (state as? ProfileUiState.Success)?.profile?.id
    var showAvatarSources by rememberSaveable(profileId) { mutableStateOf(false) }
    val avatarStore = model.avatarPhotoStore
    if (avatarStore != null) {
        val gallery = rememberGalleryPhotoPickerLauncher(
            onStart = model::startAvatarSelection,
            onSelected = model::selectAvatar,
            onCancelled = { model.finishAvatarSelection(it) },
            onError = model::finishAvatarSelection
        )
        val camera = rememberPhotoCaptureLauncher(
            fileStore = avatarStore,
            onStart = model::startAvatarSelection,
            onCaptured = model::captureAvatar,
            onCancelled = { model.finishAvatarSelection(it) },
            onError = model::finishAvatarSelection
        )
        if (profileId != null && showAvatarSources && avatarChange is ProfileAvatarChange.Idle) {
            AvatarSourceDialog(
                onGallery = {
                    showAvatarSources = false
                    gallery.launch()
                },
                onCamera = {
                    showAvatarSources = false
                    camera.launch()
                },
                onDismiss = { showAvatarSources = false }
            )
        }
        (avatarChange as? ProfileAvatarChange.Preview)?.let { preview ->
            AvatarPreviewDialog(preview, model::confirmAvatar, model::dismissAvatarPreview)
        }
    }
    ProfileContent(
        state = state,
        onRetry = model::retry,
        onLogout = onLogout,
        themeMode = themeMode,
        onThemeModeChange = onThemeModeChange,
        modifier = modifier,
        onBack = onBack,
        onEditProfile = model::openEditor,
        passwordChange = passwordChange,
        onChangePassword = onChangePassword,
        onPasswordChangeResultHandled = onPasswordChangeResultHandled,
        onChangeAvatar = if (avatarStore != null) ({ showAvatarSources = true }) else null,
        avatarControlsEnabled = avatarChange is ProfileAvatarChange.Idle && edit == null,
        avatarBusy = avatarChange is ProfileAvatarChange.Preparing ||
            avatarChange is ProfileAvatarChange.Uploading,
        avatarError = (avatarChange as? ProfileAvatarChange.Idle)?.error
    )
    edit?.let { draft ->
        EditProfileDialog(
            draft = draft,
            role = roleLabel(draft.original.roles),
            onNameChange = model::changeName,
            onPhoneChange = model::changePhone,
            onSave = model::saveProfile,
            onDismiss = model::dismissEditor
        )
    }
}

@Composable
fun ProfileContent(
    state: ProfileUiState,
    onRetry: () -> Unit,
    onLogout: () -> Unit,
    themeMode: ThemeMode,
    onThemeModeChange: (ThemeMode) -> Unit,
    modifier: Modifier = Modifier,
    onBack: (() -> Unit)? = null,
    onEditProfile: (() -> Unit)? = null,
    passwordChange: PasswordChangeStatus = PasswordChangeStatus.Idle,
    onChangePassword: (String, String, String) -> Unit = { _, _, _ -> },
    onPasswordChangeResultHandled: () -> Unit = {},
    onChangeAvatar: (() -> Unit)? = null,
    avatarControlsEnabled: Boolean = true,
    avatarBusy: Boolean = false,
    avatarError: String? = null
) {
    var showChangePassword by remember { mutableStateOf(false) }
    val snackbarHost = remember { SnackbarHostState() }
    val scope = rememberCoroutineScope()
    val successMessage = stringResource(R.string.change_password_success)
    LaunchedEffect(passwordChange) {
        if (passwordChange == PasswordChangeStatus.Success) {
            showChangePassword = false
            onPasswordChangeResultHandled()
            scope.launch { snackbarHost.showSnackbar(successMessage) }
        }
    }
    Box(modifier = modifier.fillMaxSize()) {
        Column(Modifier.fillMaxSize()) {
            CitizenHeader("Mi perfil", onBack = onBack)
            Column(Modifier.weight(1f).verticalScroll(rememberScrollState()).padding(Spacing.page),
                verticalArrangement = Arrangement.spacedBy(Spacing.page)) {
                when (state) {
                    ProfileUiState.Loading -> ProfileLoading()
                    is ProfileUiState.Error -> ProfileError(state, onRetry)
                    is ProfileUiState.Success -> {
                        ProfileIdentity(state, avatarBusy)
                        if (onChangeAvatar != null) {
                            OutlinedButton(
                                onClick = onChangeAvatar,
                                enabled = avatarControlsEnabled,
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                Text(stringResource(R.string.profile_avatar_change))
                            }
                        }
                        avatarError?.let { CitizenMessage(it, isError = true) }
                        if (state.avatarSaved) {
                            CitizenMessage(stringResource(R.string.profile_avatar_saved))
                        }
                        if (state.changesSaved) CitizenMessage(stringResource(R.string.profile_edit_success))
                        ProfileDetails(state.profile, onEditProfile, avatarControlsEnabled)
                    }
                }
                Card(colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surfaceContainerLow)) {
                    Column(Modifier.fillMaxWidth().padding(Spacing.page), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                        Text("Seguridad", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
                        Text("Protege el acceso a tu cuenta.", style = MaterialTheme.typography.bodyMedium,
                            color = MaterialTheme.colorScheme.onSurfaceVariant)
                        OutlinedButton(onClick = { onPasswordChangeResultHandled(); showChangePassword = true },
                            enabled = passwordChange != PasswordChangeStatus.Submitting, modifier = Modifier.fillMaxWidth()) {
                            Text(stringResource(R.string.change_password_title))
                        }
                    }
                }
                ThemeSettingsCard(themeMode, onThemeModeChange)
                HorizontalDivider()
                Text("Sesión", style = MaterialTheme.typography.titleMedium)
                OutlinedButton(onClick = onLogout, modifier = Modifier.fillMaxWidth().heightIn(min = 52.dp),
                    colors = ButtonDefaults.outlinedButtonColors(contentColor = MaterialTheme.colorScheme.error)) {
                    Icon(Icons.AutoMirrored.Filled.Logout, contentDescription = null)
                    Text("Cerrar sesión", Modifier.padding(start = 8.dp))
                }
            }
        }
        SnackbarHost(snackbarHost, modifier = Modifier.align(Alignment.BottomCenter))
    }
    if (showChangePassword) {
        ChangePasswordDialog(
            status = passwordChange,
            onSubmit = onChangePassword,
            onDismiss = { showChangePassword = false }
        )
    }
}

@Composable
private fun ProfileLoading() {
    Card {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(Spacing.page),
            verticalArrangement = Arrangement.spacedBy(Spacing.medium)
        ) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(Spacing.medium)
            ) {
                // Esqueleto del avatar: acompaña la espera del perfil remoto y
                // se reemplaza por la identidad cuando llega la respuesta.
                ShimmerBox(
                    modifier = Modifier.size(56.dp),
                    shape = CircleShape
                )
                Column(
                    modifier = Modifier.weight(1f),
                    verticalArrangement = Arrangement.spacedBy(Spacing.small)
                ) {
                    ShimmerBox(
                        modifier = Modifier
                            .width(160.dp)
                            .height(18.dp)
                    )
                    ShimmerBox(
                        modifier = Modifier
                            .width(220.dp)
                            .height(14.dp)
                    )
                }
            }
            Text("Cargando tu perfil…", style = MaterialTheme.typography.bodyMedium)
        }
    }
}

@Composable
private fun ProfileError(state: ProfileUiState.Error, onRetry: () -> Unit) {
    CitizenMessage(state.message, isError = true)
    if (state.canRetry) {
        OutlinedButton(onClick = onRetry, modifier = Modifier.fillMaxWidth()) {
            Text("Reintentar")
        }
    }
}

@Composable
private fun ProfileIdentity(state: ProfileUiState.Success, avatarBusy: Boolean) {
    val profile = state.profile
    val context = LocalContext.current
    var failed by remember(profile.id, profile.avatarUrl, state.avatarRevision) { mutableStateOf(false) }
    var loading by remember(profile.id, profile.avatarUrl, state.avatarRevision) { mutableStateOf(profile.avatarUrl != null) }
    var revision by remember(profile.id) { mutableStateOf(0) }
    Card(colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.primaryContainer)) {
        Column(Modifier.fillMaxWidth().padding(24.dp), horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(12.dp)) {
            Box(Modifier.size(80.dp).clip(CircleShape).background(MaterialTheme.colorScheme.surface), contentAlignment = Alignment.Center) {
                Text(profile.name.trim().split(Regex("\\s+")).filter { it.isNotBlank() }.take(2)
                    .mapNotNull { it.firstOrNull() }.joinToString("").uppercase(java.util.Locale.ROOT),
                    style = MaterialTheme.typography.headlineMedium, color = MaterialTheme.colorScheme.primary)
                if (profile.avatarUrl != null && !failed) {
                    AsyncImage(model = ImageRequest.Builder(context)
                        .data(ProfileAvatar(profile.id, profile.avatarUrl, state.avatarRevision.toInt() + revision))
                        .memoryCachePolicy(CachePolicy.DISABLED)
                        .diskCachePolicy(CachePolicy.DISABLED)
                        .build(),
                        contentDescription = "Foto de perfil de ${profile.name}", contentScale = ContentScale.Crop,
                        modifier = Modifier.size(80.dp).clip(CircleShape),
                        onLoading = { loading = true }, onSuccess = { loading = false }, onError = { loading = false; failed = true })
                }
                if (loading && !failed) ShimmerBox(Modifier.size(80.dp), shape = CircleShape)
                if (avatarBusy) {
                    val progressLabel = stringResource(R.string.profile_avatar_progress)
                    Box(
                        Modifier.fillMaxSize().background(MaterialTheme.colorScheme.surface.copy(alpha = 0.82f)),
                        contentAlignment = Alignment.Center
                    ) {
                        CircularProgressIndicator(
                            modifier = Modifier.size(28.dp).semantics { contentDescription = progressLabel },
                            strokeWidth = 3.dp
                        )
                    }
                }
            }
            Text(profile.name, style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.Bold)
            Text(profile.email, style = MaterialTheme.typography.bodyMedium)
            Surface(shape = MaterialTheme.shapes.large, color = MaterialTheme.colorScheme.surface,
                contentColor = MaterialTheme.colorScheme.primary) {
                Text(roleLabel(profile.roles), Modifier.padding(horizontal = 14.dp, vertical = 6.dp),
                    style = MaterialTheme.typography.labelLarge)
            }
            if (failed) TextButton(onClick = { revision++; loading = true; failed = false }) { Text("Reintentar foto") }
        }
    }
}

@Composable
private fun ProfileDetails(profile: UserProfile, onEdit: (() -> Unit)?, controlsEnabled: Boolean) {
    Card(colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surfaceContainerLow)) {
        Column(Modifier.fillMaxWidth().padding(Spacing.page), verticalArrangement = Arrangement.spacedBy(16.dp)) {
            Text("Datos personales", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
            ProfileDetail("Teléfono", profile.phone?.takeIf { it.isNotBlank() } ?: "No registrado")
            ProfileDetail("Miembro desde", profile.registeredAt?.let(::incidentDate) ?: "No disponible")
            Text("El correo y el rol son información de solo lectura.", style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant)
            if (onEdit != null) OutlinedButton(onClick = onEdit, enabled = controlsEnabled, modifier = Modifier.fillMaxWidth()) {
                Text(stringResource(R.string.profile_edit_title))
            }
        }
    }
}

@Composable
internal fun ProfileDetail(label: String, value: String) {
    Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
        Text(
            label,
            style = MaterialTheme.typography.labelMedium,
            color = MaterialTheme.colorScheme.onSurfaceVariant
        )
        Text(value, style = MaterialTheme.typography.bodyLarge)
    }
}

@Composable
private fun ThemeSettingsCard(mode: ThemeMode, onModeChange: (ThemeMode) -> Unit) {
    Card(colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surfaceContainerLow)) {
        Column(
            modifier = Modifier.fillMaxWidth().padding(vertical = Spacing.medium)
        ) {
            Text("Preferencias", Modifier.padding(horizontal = Spacing.page), style = MaterialTheme.typography.titleMedium,
                fontWeight = FontWeight.Bold)
            Text(
                stringResource(R.string.app_theme),
                modifier = Modifier.padding(horizontal = Spacing.page),
                style = MaterialTheme.typography.titleMedium
            )
            Column(Modifier.selectableGroup()) {
                ThemeMode.entries.forEach { option ->
                    val selected = option == mode
                    Row(
                        modifier = Modifier.fillMaxWidth()
                            .heightIn(min = Spacing.touchTarget)
                            .selectable(selected, role = Role.RadioButton, onClick = { onModeChange(option) })
                            .padding(horizontal = Spacing.page),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(Spacing.medium)
                    ) {
                        RadioButton(selected = selected, onClick = null)
                        Text(stringResource(when (option) {
                            ThemeMode.SYSTEM -> R.string.app_theme_system
                            ThemeMode.LIGHT -> R.string.app_theme_light
                            ThemeMode.DARK -> R.string.app_theme_dark
                        }))
                    }
                }
            }
        }
    }
}

private fun roleLabel(roles: List<String>): String = when {
    roles.isEmpty() -> "Sin rol asignado"
    else -> roles.joinToString(", ") { role ->
        when (role) {
            "ADMIN" -> "Administrador"
            "CIUDADANO" -> "Ciudadano"
            else -> role
        }
    }
}
