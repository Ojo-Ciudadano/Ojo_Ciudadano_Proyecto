package cl.uct.ojociudadano.ui.profile

import androidx.activity.ComponentActivity
import androidx.compose.runtime.Composable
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

    @Test fun showsErrorsOnTheirFieldsAndKeepsTheUnavailableNotice() {
        compose.setContent { Profile() }
        openForm()
        compose.onNodeWithText("Validar campos").performClick()
        assertRequiredErrors()

        field("Contraseña actual").performTextReplacement("anterior")
        field("Nueva contraseña").performTextReplacement("abcde")
        field("Confirmación").performTextReplacement("abcde")
        field("Nueva contraseña", "Usa al menos 6 caracteres.").performScrollTo().assertIsDisplayed()

        field("Nueva contraseña").performTextReplacement("anterior")
        field("Nueva contraseña", "Debe ser distinta de la contraseña actual.")
            .performScrollTo().assertIsDisplayed()
        field("Confirmación", "Las contraseñas no coinciden.").performScrollTo().assertIsDisplayed()

        field("Nueva contraseña").performTextReplacement("abcdef")
        field("Confirmación").performTextReplacement("abcdef")
        compose.onNodeWithText("Validar campos").performClick()
        compose.onNodeWithText("Usa al menos 6 caracteres.").assertDoesNotExist()
        compose.onNodeWithText("Debe ser distinta de la contraseña actual.").assertDoesNotExist()
        compose.onNodeWithText("Las contraseñas no coinciden.").assertDoesNotExist()
        compose.onNodeWithText("El envío del cambio de contraseña aún no está disponible.")
            .performScrollTo().assertIsDisplayed()
    }

    @Test fun eachVisibilityToggleChangesOnlyItsOwnField() {
        compose.setContent { Profile() }
        openForm()
        fillFields()
        val values = mapOf("Contraseña actual" to "anterior", "Nueva contraseña" to "abcdef", "Confirmación" to "abcdef")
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
        compose.onNodeWithText("Validar campos").performClick()
        assertRequiredErrors()

        fillFields()
        compose.onNodeWithText("Validar campos").performClick()
        pressBack()
        compose.onNodeWithText("Validar campos").assertDoesNotExist()
        openForm()
        compose.onNodeWithText("Validar campos").performClick()
        assertRequiredErrors()
    }

    @Test fun stateRestorationDoesNotRestoreTheDialogOrItsPasswords() {
        val restoration = StateRestorationTester(compose)
        restoration.setContent { Profile() }
        openForm()
        fillFields()

        restoration.emulateSavedInstanceStateRestore()

        compose.onNodeWithText("Validar campos").assertDoesNotExist()
        openForm()
        compose.onNodeWithText("Validar campos").performClick()
        assertRequiredErrors()
    }

    @Composable
    private fun Profile() {
        OjoCiudadanoTheme {
            ProfileContent(ProfileUiState.Loading, {}, {}, ThemeMode.SYSTEM, {})
        }
    }

    private fun openForm() {
        compose.onNodeWithText("Cambiar contraseña").performScrollTo().performClick()
    }

    private fun fillFields() {
        field("Contraseña actual").performTextReplacement("anterior")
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
