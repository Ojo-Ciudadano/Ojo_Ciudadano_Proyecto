package cl.uct.ojociudadano.ui.profile

import androidx.annotation.StringRes
import cl.uct.ojociudadano.R

internal data class PasswordChangeErrors(
    @get:StringRes val currentPassword: Int? = null,
    @get:StringRes val newPassword: Int? = null,
    @get:StringRes val confirmation: Int? = null
)

internal fun validatePasswordChange(
    currentPassword: CharSequence,
    newPassword: CharSequence,
    confirmation: CharSequence
): PasswordChangeErrors = PasswordChangeErrors(
    currentPassword = R.string.change_password_current_required.takeIf { currentPassword.isEmpty() },
    newPassword = when {
        newPassword.isEmpty() -> R.string.change_password_new_required
        newPassword.length < 6 -> R.string.change_password_new_too_short
        newPassword.contentEquals(currentPassword) -> R.string.change_password_new_unchanged
        else -> null
    },
    confirmation = when {
        confirmation.isEmpty() -> R.string.change_password_confirmation_required
        !confirmation.contentEquals(newPassword) -> R.string.change_password_confirmation_mismatch
        else -> null
    }
)
