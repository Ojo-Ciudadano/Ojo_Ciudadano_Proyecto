package cl.uct.ojociudadano.ui.profile

import cl.uct.ojociudadano.data.remote.error.ApiException
import cl.uct.ojociudadano.data.session.SessionRequiredException

enum class PasswordChangeStatus {
    Idle,
    Submitting,
    Success,
    IncorrectCurrentPassword,
    InvalidInput,
    NetworkError,
    Failure
}

internal fun Exception.toPasswordChangeStatus(): PasswordChangeStatus = when (this) {
    is SessionRequiredException -> PasswordChangeStatus.Idle
    is ApiException.Network -> PasswordChangeStatus.NetworkError
    is ApiException.Http -> when (statusCode) {
        401 -> PasswordChangeStatus.Idle // El interceptor notifica la expiración de la sesión.
        400 -> if ("La contraseña actual es incorrecta." in serverMessages) {
            PasswordChangeStatus.IncorrectCurrentPassword
        } else {
            PasswordChangeStatus.InvalidInput
        }
        else -> PasswordChangeStatus.Failure
    }
    else -> PasswordChangeStatus.Failure
}
