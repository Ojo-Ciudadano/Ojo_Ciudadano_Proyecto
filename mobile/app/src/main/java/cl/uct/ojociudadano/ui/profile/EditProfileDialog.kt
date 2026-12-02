package cl.uct.ojociudadano.ui.profile

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.compose.ui.window.DialogProperties
import cl.uct.ojociudadano.R
import cl.uct.ojociudadano.ui.components.CitizenMessage
import cl.uct.ojociudadano.ui.theme.Spacing

@Composable
internal fun EditProfileDialog(
    draft: ProfileEditState,
    role: String,
    onNameChange: (String) -> Unit,
    onPhoneChange: (String) -> Unit,
    onSave: () -> Unit,
    onDismiss: () -> Unit
) {
    val focus = LocalFocusManager.current
    val nameError = draft.nameError.takeIf { draft.showValidation }
    val phoneError = draft.phoneError.takeIf { draft.showValidation }

    AlertDialog(
        onDismissRequest = onDismiss,
        properties = DialogProperties(
            dismissOnBackPress = !draft.isSaving,
            dismissOnClickOutside = !draft.isSaving
        ),
        title = { Text(stringResource(R.string.profile_edit_title)) },
        text = {
            Column(
                modifier = Modifier.verticalScroll(rememberScrollState()),
                verticalArrangement = Arrangement.spacedBy(Spacing.small)
            ) {
                draft.saveError?.let { CitizenMessage(stringResource(it), isError = true) }
                OutlinedTextField(
                    value = draft.name,
                    onValueChange = onNameChange,
                    modifier = Modifier.fillMaxWidth(),
                    label = { Text(stringResource(R.string.profile_edit_name)) },
                    enabled = !draft.isSaving,
                    isError = nameError != null,
                    supportingText = nameError?.let { { Text(stringResource(it)) } },
                    keyboardOptions = KeyboardOptions(imeAction = ImeAction.Next),
                    singleLine = true
                )
                OutlinedTextField(
                    value = draft.phone,
                    onValueChange = onPhoneChange,
                    modifier = Modifier.fillMaxWidth(),
                    label = { Text(stringResource(R.string.profile_edit_phone)) },
                    enabled = !draft.isSaving,
                    isError = phoneError != null,
                    supportingText = {
                        Text(stringResource(phoneError ?: R.string.profile_edit_phone_hint))
                    },
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Phone),
                    singleLine = true
                )
                ProfileDetail(stringResource(R.string.profile_edit_email), draft.original.email)
                ProfileDetail(stringResource(R.string.profile_edit_role), role)
            }
        },
        confirmButton = {
            TextButton(
                onClick = {
                    focus.clearFocus()
                    onSave()
                },
                enabled = !draft.isSaving
            ) {
                if (draft.isSaving) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(Spacing.small)
                    ) {
                        CircularProgressIndicator(modifier = Modifier.size(16.dp), strokeWidth = 2.dp)
                        Text(stringResource(R.string.profile_edit_saving))
                    }
                } else {
                    Text(stringResource(R.string.profile_edit_save))
                }
            }
        },
        dismissButton = {
            TextButton(onClick = onDismiss, enabled = !draft.isSaving) {
                Text(stringResource(R.string.profile_edit_cancel))
            }
        }
    )
}
