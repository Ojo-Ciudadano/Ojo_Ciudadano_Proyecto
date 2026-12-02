package cl.uct.ojociudadano.ui.profile

import java.io.File
import cl.uct.ojociudadano.data.model.EvidenceUploadConstraints
import cl.uct.ojociudadano.data.media.PassthroughEvidenceImageCompressor
import cl.uct.ojociudadano.data.media.EvidenceImageCompressor
import androidx.lifecycle.ViewModel
import androidx.lifecycle.ViewModelProvider
import androidx.lifecycle.viewModelScope
import cl.uct.ojociudadano.data.media.AvatarMultipartFactory
import cl.uct.ojociudadano.data.media.EvidencePhotoFileStore
import cl.uct.ojociudadano.data.media.ImageContentInspector
import cl.uct.ojociudadano.data.media.PhotoImportException
import cl.uct.ojociudadano.data.media.PhotoImportFailure
import cl.uct.ojociudadano.data.model.IncidentPhotoEvidence
import cl.uct.ojociudadano.data.remote.error.ApiException
import cl.uct.ojociudadano.data.repository.ProfileRepository
import cl.uct.ojociudadano.data.session.SessionIdentity
import cl.uct.ojociudadano.data.session.SessionManager
import cl.uct.ojociudadano.data.session.SessionRequiredException
import cl.uct.ojociudadano.data.session.requireIdentity
import java.io.IOException
import java.util.UUID
import kotlinx.coroutines.ensureActive
import kotlinx.coroutines.CoroutineStart
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import kotlin.coroutines.cancellation.CancellationException

/**
 * Mantiene el perfil del usuario autenticado.
 *
 * Descarta el perfil y el borrador cuando cambia la identidad de la sesión.
 */
class ProfileViewModel(
    private val repository: ProfileRepository,
    private val sessionManager: SessionManager,
    internal val avatarPhotoStore: EvidencePhotoFileStore? = null,
    private val avatarImageCompressor: EvidenceImageCompressor =
        PassthroughEvidenceImageCompressor
) : ViewModel() {

    private val _state = MutableStateFlow<ProfileUiState>(ProfileUiState.Loading)
    val state = _state.asStateFlow()

    private val _passwordChange = MutableStateFlow(PasswordChangeStatus.Idle)
    val passwordChange = _passwordChange.asStateFlow()
    private var passwordChangeJob: Job? = null

    private val _edit = MutableStateFlow<ProfileEditState?>(null)
    internal val edit = _edit.asStateFlow()

    private val _avatarChange = MutableStateFlow<ProfileAvatarChange>(ProfileAvatarChange.Idle())
    internal val avatarChange = _avatarChange.asStateFlow()
    private var avatarPreparationJob: Job? = null
    private var avatarUploadJob: Job? = null

    private var loadJob: Job? = null
    private var saveJob: Job? = null
    private var observedIdentity: SessionIdentity? = null
    private var loadedIdentity: SessionIdentity? = null

    init {
        viewModelScope.launch {
            sessionManager.state.collect {
                val identity = currentIdentity()
                if (identity == observedIdentity) return@collect
                observedIdentity = identity
                passwordChangeJob?.cancel()
                _passwordChange.value = PasswordChangeStatus.Idle
                loadJob?.cancel()
                loadJob = null
                saveJob?.cancel()
                resetAvatarChange()
                _edit.value = null
                loadedIdentity = null
                _state.value = ProfileUiState.Loading
                if (identity != null) load()
            }
        }
    }

    fun load() {
        // Una consulta en curso no se duplica: la pantalla puede pedir recarga
        // sin provocar dos peticiones simultáneas.
        if (loadJob?.isActive == true || _edit.value != null ||
            _avatarChange.value !is ProfileAvatarChange.Idle
        ) return
        val identity = currentIdentity() ?: return
        loadJob = viewModelScope.launch {
            _state.value = ProfileUiState.Loading
            try {
                val profile = repository.getProfile()
                if (currentIdentity() != identity) return@launch
                check(profile.id == identity.userId) { "El perfil recibido pertenece a otra cuenta" }
                loadedIdentity = identity
                _state.value = ProfileUiState.Success(profile)
            } catch (exception: CancellationException) {
                throw exception
            } catch (exception: Exception) {
                ensureActive()
                if (currentIdentity() != identity) return@launch
                _state.value = ProfileUiState.Error(
                    message = exception.profileMessage(),
                    canRetry = exception.isProfileRetryable()
                )
            }
        }
    }

    fun retry() = load()

    internal fun startAvatarSelection(): String {
        val token = UUID.randomUUID().toString()
        val state = _state.value as? ProfileUiState.Success
        val identity = loadedIdentity
        if (state != null && identity != null && currentIdentity() == identity &&
            _edit.value == null && _avatarChange.value is ProfileAvatarChange.Idle
        ) {
            _state.value = state.copy(avatarSaved = false)
            _avatarChange.value = ProfileAvatarChange.Selecting(token)
        }
        return token
    }

    internal fun finishAvatarSelection(token: String, error: String? = null) {
        if (_avatarChange.value == ProfileAvatarChange.Selecting(token)) {
            _avatarChange.value = ProfileAvatarChange.Idle(error)
        }
    }

    internal fun selectAvatar(token: String, uri: String) = prepareAvatar(token) { store ->
        store.import(uri)
    }

    internal fun captureAvatar(token: String, photo: IncidentPhotoEvidence) =
        prepareAvatar(token, photo) { photo }

    private fun prepareAvatar(
        token: String,
        captured: IncidentPhotoEvidence? = null,
        acquire: suspend (EvidencePhotoFileStore) -> IncidentPhotoEvidence
    ) {
        val store = avatarPhotoStore ?: return
        val identity = loadedIdentity
        if (identity == null || currentIdentity() != identity ||
            _avatarChange.value != ProfileAvatarChange.Selecting(token)
        ) {
            captured?.let { store.delete(it.fileName) }
            return
        }
        val preparing = ProfileAvatarChange.Preparing(token)
        _avatarChange.value = preparing
        avatarPreparationJob = viewModelScope.launch(start = CoroutineStart.UNDISPATCHED) {
            var photo = captured
            var preparedFile: File? = null
            var retained = false
            try {
                val preview = withContext(Dispatchers.IO) {
                    val candidate = acquire(store).also { photo = it }
                    val file = store.file(candidate.fileName)
                        ?: throw IOException("Archivo temporal inaccesible")
                    val detectedMime = if (captured != null) {
                        ImageContentInspector.inspect(file).mimeType
                    } else {
                        candidate.mimeType
                    }
                    require(file.length() <= EvidenceUploadConstraints.MAX_SOURCE_FILE_SIZE_BYTES) {
                        "La foto original supera los 20 MB"
                    }
                    val prepared = avatarImageCompressor.compress(file, detectedMime)
                    if (prepared.isTemporary) {
                        preparedFile = prepared.file
                        store.delete(candidate.fileName)
                    }
                    val mimeType = AvatarMultipartFactory.validate(prepared.file, prepared.mimeType)
                    ProfileAvatarChange.Preview(prepared.file, mimeType)
                }
                if (currentIdentity() == identity && _avatarChange.value == preparing) {
                    _avatarChange.value = preview
                    retained = true
                }
            } catch (exception: CancellationException) {
                throw exception
            } catch (exception: Exception) {
                if (currentIdentity() == identity && _avatarChange.value == preparing) {
                    _avatarChange.value = ProfileAvatarChange.Idle(exception.avatarSelectionError())
                }
            } finally {
                if (!retained) {
                    photo?.let { store.delete(it.fileName) }
                    preparedFile?.delete()
                }
            }
        }
    }

    internal fun dismissAvatarPreview() {
        val preview = _avatarChange.value as? ProfileAvatarChange.Preview ?: return
        avatarPhotoStore?.delete(preview.file.name)
        _avatarChange.value = ProfileAvatarChange.Idle()
    }

    internal fun confirmAvatar() {
        val preview = _avatarChange.value as? ProfileAvatarChange.Preview ?: return
        val confirmed = _state.value as? ProfileUiState.Success ?: return
        val identity = loadedIdentity ?: return
        if (currentIdentity() != identity) return
        _avatarChange.value = ProfileAvatarChange.Uploading(preview)
        avatarUploadJob = viewModelScope.launch {
            try {
                if (currentIdentity() != identity) return@launch
                val avatarUrl = repository.uploadAvatar(preview.file, preview.mimeType)
                if (currentIdentity() != identity) return@launch
                _state.value = confirmed.copy(
                    profile = confirmed.profile.copy(avatarUrl = avatarUrl),
                    avatarRevision = confirmed.avatarRevision + 1,
                    avatarSaved = true
                )
                avatarPhotoStore?.delete(preview.file.name)
                _avatarChange.value = ProfileAvatarChange.Idle()
            } catch (exception: CancellationException) {
                throw exception
            } catch (exception: Exception) {
                if (currentIdentity() != identity) return@launch
                val message = if (exception is IllegalArgumentException) {
                    exception.avatarSelectionError()
                } else {
                    when (exception) {
                        is ApiException.Http -> "El servidor no confirmó la foto de perfil (HTTP ${exception.statusCode}). " +
                            "Se conserva la foto anterior."
                        is ApiException.Network -> "No se recibió la confirmación de la foto de perfil. Revisa tu conexión."
                        else -> "No se pudo interpretar la confirmación de la foto de perfil."
                    }
                }
                _avatarChange.value = preview.copy(error = message)
            }
        }
    }

    private fun resetAvatarChange() {
        avatarPreparationJob?.cancel()
        avatarUploadJob?.cancel()
        val preview = when (val change = _avatarChange.value) {
            is ProfileAvatarChange.Preview -> change
            is ProfileAvatarChange.Uploading -> change.preview
            else -> null
        }
        preview?.let { avatarPhotoStore?.delete(it.file.name) }
        _avatarChange.value = ProfileAvatarChange.Idle()
    }

    override fun onCleared() {
        resetAvatarChange()
    }

    fun changePassword(currentPassword: String, newPassword: String, confirmation: String) {
        if (_passwordChange.value == PasswordChangeStatus.Submitting ||
            _passwordChange.value == PasswordChangeStatus.Success
        ) return
        if (!validatePasswordChange(currentPassword, newPassword, confirmation).isValid) return

        val identity = currentIdentity() ?: return
        _passwordChange.value = PasswordChangeStatus.Submitting
        passwordChangeJob = viewModelScope.launch {
            val result = try {
                repository.changePassword(currentPassword, newPassword)
                PasswordChangeStatus.Success
            } catch (exception: CancellationException) {
                throw exception
            } catch (exception: Exception) {
                exception.toPasswordChangeStatus()
            }
            ensureActive()
            if (currentIdentity() == identity) _passwordChange.value = result
        }
    }

    fun clearPasswordChangeResult() {
        if (_passwordChange.value != PasswordChangeStatus.Submitting) {
            _passwordChange.value = PasswordChangeStatus.Idle
        }
    }


    fun openEditor() {
        val confirmed = _state.value as? ProfileUiState.Success ?: return
        val identity = loadedIdentity ?: return
        if (_edit.value != null || currentIdentity() != identity ||
            _avatarChange.value !is ProfileAvatarChange.Idle
        ) return
        _state.value = confirmed.copy(changesSaved = false)
        _edit.value = ProfileEditState(confirmed.profile)
    }

    fun changeName(value: String) = changeDraft { copy(name = value, saveError = null) }

    fun changePhone(value: String) = changeDraft { copy(phone = value, saveError = null) }

    private fun changeDraft(update: ProfileEditState.() -> ProfileEditState) {
        val draft = _edit.value ?: return
        if (!draft.isSaving) _edit.value = draft.update()
    }

    fun dismissEditor() {
        if (_edit.value?.isSaving != true) _edit.value = null
    }

    fun saveProfile() {
        val draft = _edit.value ?: return
        val identity = loadedIdentity ?: return
        if (draft.isSaving || currentIdentity() != identity) return
        if (draft.nameError != null || draft.phoneError != null) {
            _edit.value = draft.copy(showValidation = true)
            return
        }
        if (!draft.hasChanges) {
            dismissEditor()
            return
        }

        _edit.value = draft.copy(isSaving = true, saveError = null)
        saveJob = viewModelScope.launch {
            try {
                val profile = repository.updateProfile(identity, draft.changedName, draft.changedPhone)
                if (currentIdentity() != identity) return@launch
                val confirmed = _state.value as? ProfileUiState.Success ?: return@launch
                _state.value = confirmed.copy(profile = profile, changesSaved = true)
                _edit.value = null
            } catch (exception: CancellationException) {
                throw exception
            } catch (exception: Exception) {
                if (currentIdentity() != identity || exception is SessionRequiredException ||
                    (exception is ApiException.Http && exception.statusCode == 401)
                ) {
                    _edit.value = null
                } else {
                    _edit.value = draft.copy(saveError = exception.profileSaveError())
                }
            }
        }
    }

    private fun currentIdentity(): SessionIdentity? = try {
        sessionManager.requireIdentity()
    } catch (_: SessionRequiredException) {
        null
    }

    class Factory(
        private val repository: ProfileRepository,
        private val sessionManager: SessionManager,
        private val avatarPhotoStore: EvidencePhotoFileStore,
        private val avatarImageCompressor: EvidenceImageCompressor =
            PassthroughEvidenceImageCompressor
    ) : ViewModelProvider.Factory {
        @Suppress("UNCHECKED_CAST")
        override fun <T : ViewModel> create(modelClass: Class<T>): T {
            require(modelClass.isAssignableFrom(ProfileViewModel::class.java)) {
                "Unsupported ViewModel: ${modelClass.name}"
            }
            return ProfileViewModel(repository, sessionManager, avatarPhotoStore, avatarImageCompressor) as T
        }
    }
}

private fun Exception.avatarSelectionError(): String = when (this) {
    is PhotoImportException -> if (failure == PhotoImportFailure.FILE_TOO_LARGE) {
        "La foto original debe pesar como máximo 20 MB; se optimizará antes de subirla."
    } else {
        "No se pudo leer la foto. Elige una imagen JPEG, PNG o WebP."
    }
    is IllegalArgumentException -> "Elige una foto JPEG, PNG o WebP de hasta 5 MB."
    else -> "No se pudo abrir la foto. Elige otra imagen o vuelve a tomarla."
}
