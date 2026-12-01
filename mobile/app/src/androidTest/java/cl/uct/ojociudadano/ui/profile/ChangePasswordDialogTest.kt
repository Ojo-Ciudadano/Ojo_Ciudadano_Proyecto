package cl.uct.ojociudadano.ui.profile

import androidx.activity.ComponentActivity
import androidx.compose.runtime.Composable
import androidx.compose.runtime.mutableStateOf
import androidx.compose.ui.test.assertIsNotEnabled
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.hasSetTextAction
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.junit4.StateRestorationTester
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import androidx.compose.ui.test.performSemanticsAction
import androidx.compose.ui.test.performTextReplacement
import androidx.compose.ui.text.TextLayoutResult
import androidx.test.espresso.Espresso.pressBack
import cl.uct.ojociudadano.data.preferences.ThemeMode
import cl.uct.ojociudadano.ui.theme.OjoCiudadanoTheme
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test

class ChangePasswordDialogTest {
    @get:Rule val compose = createAndroidComposeRule<ComponentActivity>()

    @Test fun showsLocalErrorsAndSubmitsOnlyValidFields() {
        var submissions = 0
        compose.setContent { Profile(onSubmit = { _, _, _ -> submissions++ }) }
        openForm()
        compose.onNodeWithTag("changePasswordSubmit").performClick()
        assertRequiredErrors()

        field("Contraseña actual").performTextReplacement("actualLocal289_Q7")
        field("Nueva contraseña").performTextReplacement("abcde")
        field("Confirmación").performTextReplacement("abcde")
        field("Nueva contraseña", "Usa al menos 6 caracteres.").performScrollTo().assertIsDisplayed()

        field("Nueva contraseña").performTextReplacement("actualLocal289_Q7")
        field("Nueva contraseña", "Debe ser distinta de la contraseña actual.")
            .performScrollTo().assertIsDisplayed()
        field("Confirmación", "Las contraseñas no coinciden.").performScrollTo().assertIsDisplayed()

        compose.onNodeWithTag("changePasswordSubmit").performClick()
        compose.runOnIdle { assertEquals(0, submissions) }

        field("Nueva contraseña").performTextReplacement("abcdef")
        field("Confirmación").performTextReplacement("abcdef")
        compose.onNodeWithTag("changePasswordSubmit").performClick()
        compose.onNodeWithText("Usa al menos 6 caracteres.").assertDoesNotExist()
        compose.onNodeWithText("Debe ser distinta de la contraseña actual.").assertDoesNotExist()
        compose.onNodeWithText("Las contraseñas no coinciden.").assertDoesNotExist()
        compose.runOnIdle { assertEquals(1, submissions) }
    }

    @Test fun eachVisibilityToggleChangesOnlyItsOwnField() {
        compose.setContent { Profile() }
        openForm()
        fillFields()
        val values = mapOf("Contraseña actual" to "actualLocal289_Q7", "Nueva contraseña" to "abcdef", "Confirmación" to "abcdef")
        val hidden = values.mapValues { (label, password) ->
            displayedText(label).also { maskedText -> assertEquals("•".repeat(password.length), maskedText) }
        }

        values.forEach { (label, password) ->
            val description = label.replaceFirstChar { it.lowercase() }
            compose.onNodeWithContentDescription("Mostrar $description").performScrollTo().performClick()
            values.keys.forEach { otherLabel ->
                assertEquals(if (otherLabel == label) password else hidden.getValue(otherLabel), displayedText(otherLabel))
            }
            compose.onNodeWithContentDescription("Ocultar $description").performScrollTo().performClick()
            assertEquals(hidden.getValue(label), displayedText(label))
        }
    }

    @Test fun cancelAndSystemBackDiscardTheFieldsWhenReopening() {
        compose.setContent { Profile() }
        openForm()
        fillFields()
        compose.onNodeWithText("Cancelar").performClick()
        openForm()
        compose.onNodeWithTag("changePasswordSubmit").performClick()
        assertRequiredErrors()

        fillFields()
        compose.onNodeWithTag("changePasswordSubmit").performClick()
        pressBack()
        compose.onNodeWithTag("changePasswordSubmit").assertDoesNotExist()
        openForm()
        compose.onNodeWithTag("changePasswordSubmit").performClick()
        assertRequiredErrors()
    }

    @Test fun stateRestorationDoesNotRestoreTheDialogOrItsPasswords() {
        val restoration = StateRestorationTester(compose)
        restoration.setContent { Profile() }
        openForm()
        fillFields()

        restoration.emulateSavedInstanceStateRestore()

        compose.onNodeWithTag("changePasswordSubmit").assertDoesNotExist()
        openForm()
        compose.onNodeWithTag("changePasswordSubmit").performClick()
        assertRequiredErrors()
    }

    @Test fun showsProgressAndClosesWithConfirmationOnSuccess() {
        val status = mutableStateOf(PasswordChangeStatus.Idle)
        compose.setContent {
            Profile(
                status = status.value,
                onSubmit = { _, _, _ -> status.value = PasswordChangeStatus.Submitting },
                onResultHandled = { status.value = PasswordChangeStatus.Idle }
            )
        }
        openForm()
        fillFields()
        compose.onNodeWithTag("changePasswordSubmit").performClick()
        compose.onNodeWithTag("changePasswordSubmit").assertIsNotEnabled()
        compose.onNodeWithText("Cambiando la contraseña…").assertIsDisplayed()
        compose.onNodeWithText("Cancelar").assertIsNotEnabled()

        compose.runOnIdle { status.value = PasswordChangeStatus.IncorrectCurrentPassword }
        field("Contraseña actual", "La contraseña actual es incorrecta.").performScrollTo().assertIsDisplayed()
        compose.onNodeWithTag("changePasswordSubmit").performClick()
        compose.runOnIdle { status.value = PasswordChangeStatus.Success }
        compose.onNodeWithTag("changePasswordSubmit").assertDoesNotExist()
        compose.onNodeWithText("Contraseña actualizada correctamente.").assertIsDisplayed()
        openForm()
        compose.onNodeWithTag("changePasswordSubmit").performClick()
        assertRequiredErrors()
    }

    @Composable
    private fun Profile(
        status: PasswordChangeStatus = PasswordChangeStatus.Idle,
        onSubmit: (String, String, String) -> Unit = { _, _, _ -> },
        onResultHandled: () -> Unit = {}
    ) {
        OjoCiudadanoTheme {
            ProfileContent(
                ProfileUiState.Loading, {}, {}, ThemeMode.SYSTEM, {},
                passwordChange = status,
                onChangePassword = onSubmit,
                onPasswordChangeResultHandled = onResultHandled
            )
        }
    }

    private fun openForm() {
        compose.onNodeWithText("Cambiar contraseña").performScrollTo().performClick()
    }

    private fun fillFields() {
        field("Contraseña actual").performTextReplacement("actualLocal289_Q7")
        field("Nueva contraseña").performTextReplacement("abcdef")
        field("Confirmación").performTextReplacement("abcdef")
    }

    private fun assertRequiredErrors() {
        field("Contraseña actual", "Ingresa tu contraseña actual.").performScrollTo().assertIsDisplayed()
        field("Nueva contraseña", "Ingresa una nueva contraseña.").performScrollTo().assertIsDisplayed()
        field("Confirmación", "Confirma la nueva contraseña.").performScrollTo().assertIsDisplayed()
    }

    private fun field(label: String, error: String? = null) = compose.onNode(
        if (error == null) hasSetTextAction() and hasText(label)
        else hasSetTextAction() and hasText(label) and hasText(error)
    )

    private fun displayedText(label: String): String {
        val results = mutableListOf<TextLayoutResult>()
        field(label).performSemanticsAction(SemanticsActions.GetTextLayoutResult) { action ->
            assertTrue(action(results))
        }
        return results.single().layoutInput.text.text
    }
}
