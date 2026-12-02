package cl.uct.ojociudadano.ui.profile

import androidx.annotation.StringRes
import cl.uct.ojociudadano.R
import cl.uct.ojociudadano.data.model.UserProfile
import cl.uct.ojociudadano.data.remote.error.ApiException

// Espacios reconocidos por trim() y \s en el contrato JavaScript.
private const val PROFILE_WHITESPACE = "\u0009-\u000D\u0020\u00A0\u1680\u2000-\u200A\u2028\u2029\u202F\u205F\u3000\uFEFF"
private val surroundingWhitespace = Regex("^[$PROFILE_WHITESPACE]+|[$PROFILE_WHITESPACE]+$")
private val phonePattern = Regex("""^(?=(?:[^\r\n\u2028\u2029]*[0-9]){7,15})\+?[0-9$PROFILE_WHITESPACE\-()]{7,20}$""")

internal data class ProfileEditState(
    val original: UserProfile,
    val name: String = original.name,
    val phone: String = original.phone.orEmpty(),
    val showValidation: Boolean = false,
    val isSaving: Boolean = false,
    @get:StringRes val saveError: Int? = null
) {
    private val normalizedName get() = name.replace(surroundingWhitespace, "")
    private val normalizedPhone get() = phone.replace(surroundingWhitespace, "")

    val changedName get() = normalizedName.takeIf { it != original.name.replace(surroundingWhitespace, "") }
    val changedPhone get() = normalizedPhone.takeIf { it != original.phone.orEmpty().replace(surroundingWhitespace, "") }
    val hasChanges get() = changedName != null || changedPhone != null

    val nameError: Int?
        get() = when {
            normalizedName.isEmpty() -> R.string.profile_edit_name_required
            changedName?.let { it.codePointCount(0, it.length) > 120 } == true ->
                R.string.profile_edit_name_too_long
            else -> null
        }
    val phoneError: Int?
        get() = R.string.profile_edit_phone_invalid.takeIf {
            changedPhone?.let { it.isNotEmpty() && (it.length > 21 || !phonePattern.matches(it)) } == true
        }
}

@StringRes
internal fun Exception.profileSaveError(): Int = when (this) {
    is ApiException.Network -> R.string.profile_edit_network_error
    is ApiException.Http -> if (statusCode == 400) {
        R.string.profile_edit_invalid_data
    } else {
        R.string.profile_edit_save_failed
    }
    else -> R.string.profile_edit_save_failed
}
