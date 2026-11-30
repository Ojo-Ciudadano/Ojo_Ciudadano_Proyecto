package cl.uct.ojociudadano.ui.profile

import android.view.View
import androidx.annotation.StringRes
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.foundation.text.input.TextObfuscationMode
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Visibility
import androidx.compose.material.icons.filled.VisibilityOff
import androidx.compose.material3.AlertDialog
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
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.platform.LocalSoftwareKeyboardController
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.window.DialogProperties
import androidx.compose.ui.window.SecureFlagPolicy
import cl.uct.ojociudadano.R
import cl.uct.ojociudadano.ui.components.CitizenMessage
import cl.uct.ojociudadano.ui.theme.Spacing

@Composable
internal fun ChangePasswordDialog(onDismiss: () -> Unit) {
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

    AlertDialog(
        onDismissRequest = onDismiss,
        properties = DialogProperties(securePolicy = SecureFlagPolicy.SecureOn),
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
                CitizenMessage(stringResource(R.string.change_password_unavailable))
                PasswordChangeField(
                    currentPassword, R.string.change_password_current, errors.currentPassword, ImeAction.Next
                )
                PasswordChangeField(
                    newPassword, R.string.change_password_new, errors.newPassword, ImeAction.Next
                )
                PasswordChangeField(
                    confirmation, R.string.change_password_confirmation, errors.confirmation, ImeAction.Done
                )
            }
        },
        confirmButton = {
            val focus = LocalFocusManager.current
            val keyboard = LocalSoftwareKeyboardController.current
            TextButton(onClick = {
                keyboard?.hide()
                focus.clearFocus()
                showErrors = true
            }) {
                Text(stringResource(R.string.change_password_validate))
            }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) { Text(stringResource(R.string.change_password_cancel)) }
        }
    )
}

@Composable
private fun PasswordChangeField(
    state: TextFieldState,
    @StringRes labelRes: Int,
    @StringRes error: Int?,
    imeAction: ImeAction
) {
    var visible by remember { mutableStateOf(false) }
    val label = stringResource(labelRes)
    OutlinedSecureTextField(
        state = state,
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
            IconButton(onClick = { visible = !visible }) {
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
