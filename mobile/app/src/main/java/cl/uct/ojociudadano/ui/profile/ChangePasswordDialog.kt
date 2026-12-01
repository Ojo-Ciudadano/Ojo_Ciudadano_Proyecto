package cl.uct.ojociudadano.ui.profile

import android.view.View
import androidx.annotation.StringRes
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.foundation.text.input.TextObfuscationMode
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Visibility
import androidx.compose.material.icons.filled.VisibilityOff
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.OutlinedSecureTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.platform.LocalSoftwareKeyboardController
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.compose.ui.window.DialogProperties
import androidx.compose.ui.window.SecureFlagPolicy
import cl.uct.ojociudadano.R
import cl.uct.ojociudadano.ui.components.CitizenMessage
import cl.uct.ojociudadano.ui.theme.Spacing

@Composable
internal fun ChangePasswordDialog(
    status: PasswordChangeStatus,
    onSubmit: (String, String, String) -> Unit,
    onDismiss: () -> Unit
) {
    // El diálogo es dueño de los campos y no los registra para restauración de estado.
    val currentPassword = remember { TextFieldState() }
    val newPassword = remember { TextFieldState() }
    val confirmation = remember { TextFieldState() }
    var showErrors by remember { mutableStateOf(false) }
    val errors = if (showErrors) {
        validatePasswordChange(currentPassword.text, newPassword.text, confirmation.text)
    } else {
        PasswordChangeErrors()
    }

    val submitting = status == PasswordChangeStatus.Submitting
    val currentPasswordError = errors.currentPassword
        ?: R.string.change_password_current_incorrect.takeIf {
            status == PasswordChangeStatus.IncorrectCurrentPassword
        }
    val requestError = when (status) {
        PasswordChangeStatus.InvalidInput -> R.string.change_password_invalid_input
        PasswordChangeStatus.NetworkError -> R.string.change_password_network_error
        PasswordChangeStatus.Failure -> R.string.change_password_failure
        else -> null
    }

    AlertDialog(
        onDismissRequest = onDismiss,
        properties = DialogProperties(
            dismissOnBackPress = !submitting,
            dismissOnClickOutside = !submitting,
            securePolicy = SecureFlagPolicy.SecureOn
        ),
        title = { Text(stringResource(R.string.change_password_title)) },
        text = {
            val view = LocalView.current
            DisposableEffect(view) {
                val previousAutofillMode = view.importantForAutofill
                view.importantForAutofill = View.IMPORTANT_FOR_AUTOFILL_NO_EXCLUDE_DESCENDANTS
                onDispose { view.importantForAutofill = previousAutofillMode }
            }
            Column(
                modifier = Modifier.verticalScroll(rememberScrollState()),
                verticalArrangement = Arrangement.spacedBy(Spacing.small)
            ) {
                PasswordChangeField(
                    currentPassword, R.string.change_password_current, currentPasswordError, ImeAction.Next, !submitting
                )
                PasswordChangeField(
                    newPassword, R.string.change_password_new, errors.newPassword, ImeAction.Next, !submitting
                )
                PasswordChangeField(
                    confirmation, R.string.change_password_confirmation, errors.confirmation, ImeAction.Done, !submitting
                )
                if (requestError != null) {
                    CitizenMessage(stringResource(requestError), isError = true)
                }
            }
        },
        confirmButton = {
            val focus = LocalFocusManager.current
            val keyboard = LocalSoftwareKeyboardController.current
            TextButton(
                modifier = Modifier.testTag("changePasswordSubmit"),
                enabled = !submitting,
                onClick = {
                    keyboard?.hide()
                    focus.clearFocus()
                    showErrors = true
                    if (validatePasswordChange(currentPassword.text, newPassword.text, confirmation.text).isValid) {
                        onSubmit(
                            currentPassword.text.toString(),
                            newPassword.text.toString(),
                            confirmation.text.toString()
                        )
                    }
                }
            ) {
                if (submitting) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(Spacing.small)
                    ) {
                        CircularProgressIndicator(modifier = Modifier.size(16.dp), strokeWidth = 2.dp)
                        Text(stringResource(R.string.change_password_submitting))
                    }
                } else {
                    Text(stringResource(R.string.change_password_title))
                }
            }
        },
        dismissButton = {
            TextButton(onClick = onDismiss, enabled = !submitting) {
                Text(stringResource(R.string.change_password_cancel))
            }
        }
    )
}

@Composable
private fun PasswordChangeField(
    state: TextFieldState,
    @StringRes labelRes: Int,
    @StringRes error: Int?,
    imeAction: ImeAction,
    enabled: Boolean
) {
    var visible by remember { mutableStateOf(false) }
    val label = stringResource(labelRes)
    OutlinedSecureTextField(
        state = state,
        enabled = enabled,
        modifier = Modifier.fillMaxWidth(),
        label = { Text(label) },
        isError = error != null,
        supportingText = error?.let { { Text(stringResource(it)) } },
        keyboardOptions = KeyboardOptions(
            keyboardType = KeyboardType.Password,
            autoCorrectEnabled = false,
            imeAction = imeAction
        ),
        textObfuscationMode = if (visible) TextObfuscationMode.Visible else TextObfuscationMode.Hidden,
        trailingIcon = {
            IconButton(onClick = { visible = !visible }, enabled = enabled) {
                Icon(
                    imageVector = if (visible) Icons.Filled.VisibilityOff else Icons.Filled.Visibility,
                    contentDescription = stringResource(
                        if (visible) R.string.change_password_hide else R.string.change_password_show,
                        label.replaceFirstChar { it.lowercase() }
                    )
                )
            }
        }
    )
}
