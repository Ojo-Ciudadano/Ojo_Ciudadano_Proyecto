package cl.uct.ojociudadano.ui.profile

import androidx.lifecycle.ViewModel
import androidx.lifecycle.ViewModelProvider
import androidx.lifecycle.viewModelScope
import cl.uct.ojociudadano.data.remote.error.ApiException
import cl.uct.ojociudadano.data.repository.ProfileRepository
import cl.uct.ojociudadano.data.session.SessionIdentity
import cl.uct.ojociudadano.data.session.SessionManager
import cl.uct.ojociudadano.data.session.SessionRequiredException
import cl.uct.ojociudadano.data.session.requireIdentity
import kotlinx.coroutines.Job
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import kotlin.coroutines.cancellation.CancellationException

/**
 * Mantiene el perfil del usuario autenticado.
 *
 * Descarta el perfil y el borrador cuando cambia la identidad de la sesión.
 */
class ProfileViewModel(
    private val repository: ProfileRepository,
    private val sessionManager: SessionManager
) : ViewModel() {

    private val _state = MutableStateFlow<ProfileUiState>(ProfileUiState.Loading)
    val state = _state.asStateFlow()

    private val _passwordChange = MutableStateFlow(PasswordChangeStatus.Idle)
    val passwordChange = _passwordChange.asStateFlow()
    private var passwordChangeJob: Job? = null

    private val _edit = MutableStateFlow<ProfileEditState?>(null)
    internal val edit = _edit.asStateFlow()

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
        if (loadJob?.isActive == true || _edit.value != null) return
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
                _state.value = ProfileUiState.Error(
                    message = exception.profileMessage(),
                    canRetry = exception.isProfileRetryable()
                )
            }
        }
    }

    fun retry() = load()

    fun changePassword(currentPassword: String, newPassword: String, confirmation: String) {
        if (_passwordChange.value == PasswordChangeStatus.Submitting ||
            _passwordChange.value == PasswordChangeStatus.Success
        ) return
        if (!validatePasswordChange(currentPassword, newPassword, confirmation).isValid) return

        _passwordChange.value = PasswordChangeStatus.Submitting
        passwordChangeJob = viewModelScope.launch {
            _passwordChange.value = try {
                repository.changePassword(currentPassword, newPassword)
                PasswordChangeStatus.Success
            } catch (exception: CancellationException) {
                throw exception
            } catch (exception: Exception) {
                exception.toPasswordChangeStatus()
            }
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
        if (_edit.value != null || currentIdentity() != identity) return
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
                _state.value = ProfileUiState.Success(profile, changesSaved = true)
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
        private val sessionManager: SessionManager
    ) : ViewModelProvider.Factory {
        @Suppress("UNCHECKED_CAST")
        override fun <T : ViewModel> create(modelClass: Class<T>): T {
            require(modelClass.isAssignableFrom(ProfileViewModel::class.java)) {
                "Unsupported ViewModel: ${modelClass.name}"
            }
            return ProfileViewModel(repository, sessionManager) as T
        }
    }
}
