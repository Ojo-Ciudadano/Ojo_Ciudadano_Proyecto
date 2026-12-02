package cl.uct.ojociudadano.ui.profile

import androidx.activity.ComponentActivity
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.assertIsNotEnabled
import androidx.compose.ui.test.assertTextContains
import androidx.compose.ui.test.hasSetTextAction
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.onAllNodesWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import androidx.compose.ui.test.performTextReplacement
import androidx.test.espresso.Espresso.pressBack
import cl.uct.ojociudadano.data.model.UserProfile
import cl.uct.ojociudadano.data.preferences.ThemeMode
import cl.uct.ojociudadano.data.repository.ProfileRepository
import cl.uct.ojociudadano.data.session.AuthenticatedSession
import cl.uct.ojociudadano.data.session.DefaultSessionManager
import cl.uct.ojociudadano.data.session.SessionIdentity
import cl.uct.ojociudadano.data.session.SessionStorage
import cl.uct.ojociudadano.ui.theme.OjoCiudadanoTheme
import java.io.File
import java.util.Base64
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertEquals
import org.junit.Rule
import org.junit.Test

class ProfileEditingTest {
    @get:Rule val compose = createAndroidComposeRule<ComponentActivity>()

    private val original = UserProfile(
        id = "b0000000-0000-4000-8000-000000000002",
        name = "Camila Soto",
        email = "perfil@example.invalid",
        phone = "+56912345678",
        registeredAt = null,
        roles = listOf("CIUDADANO")
    )
    private val repository = RecordingRepository()

    @Test fun editsOnlyPersonalFieldsAndDiscardsDraftOnCancelOrBack() {
        showProfile()
        openEditor()
        field("Nombre").assertTextContains(original.name)
        field("Teléfono").assertTextContains(requireNotNull(original.phone))
        compose.onNodeWithText("Correo electrónico").performScrollTo().assertIsDisplayed()
        compose.onNode(hasSetTextAction() and hasText("Correo electrónico")).assertDoesNotExist()
        compose.onNode(hasSetTextAction() and hasText("Rol")).assertDoesNotExist()

        field("Nombre").performScrollTo().performTextReplacement("Borrador")
        compose.onNodeWithText("Cancelar").performClick()
        openEditor()
        field("Nombre").assertTextContains(original.name)
        field("Nombre").performTextReplacement("Otro borrador")
        pressBack()
        compose.onNodeWithText("Guardar cambios").assertDoesNotExist()
        openEditor()
        field("Nombre").assertTextContains(original.name)
        compose.runOnIdle { assertEquals(0, repository.saveCount) }
    }

    @Test fun rejectsInvalidDraftAndWaitsForConfirmationBeforeShowingSuccess() {
        showProfile()
        openEditor()
        field("Nombre").performTextReplacement(" ")
        field("Teléfono").performTextReplacement("123")
        compose.onNodeWithText("Guardar cambios").performClick()
        compose.onNodeWithText("Ingresa tu nombre.").performScrollTo().assertIsDisplayed()
        compose.onNodeWithText("Ingresa un teléfono válido con al menos 7 dígitos.")
            .performScrollTo().assertIsDisplayed()
        compose.runOnIdle { assertEquals(0, repository.saveCount) }

        field("Nombre").performScrollTo().performTextReplacement("Camila solicitada")
        field("Teléfono").performScrollTo().performTextReplacement("")
        compose.onNodeWithText("Guardar cambios").performClick()
        compose.onNodeWithText("Guardando…").assertIsDisplayed().assertIsNotEnabled()
        compose.onNodeWithText("Datos personales actualizados.").assertDoesNotExist()
        compose.runOnIdle { assertEquals(1, repository.saveCount) }

        repository.response.complete(original.copy(name = "Camila confirmada", phone = null))
        compose.onNodeWithText("Datos personales actualizados.").performScrollTo().assertIsDisplayed()
        openEditor()
        field("Nombre").assertTextContains("Camila confirmada")
    }

    private fun showProfile() {
        val storage = object : SessionStorage {
            private var session: AuthenticatedSession? = null

            override fun currentToken() = session?.accessToken
            override fun currentSession() = session
            override fun save(session: AuthenticatedSession) { this.session = session }
            override fun clear() { session = null }
        }
        val manager = DefaultSessionManager(storage)
        val claims = Base64.getUrlEncoder().withoutPadding().encodeToString(
            """{"sub":"${original.id}","exp":4102444800}""".toByteArray()
        )
        runBlocking {
            manager.establish(
                AuthenticatedSession("test.$claims.signature", "Bearer", original.id,
                    original.email, original.name, original.roles)
            )
        }
        val model = ProfileViewModel(repository, manager)
        compose.setContent {
            OjoCiudadanoTheme {
                ProfileContent(model = model, onLogout = {}, themeMode = ThemeMode.SYSTEM, onThemeModeChange = {}, passwordChange = PasswordChangeStatus.Idle, onChangePassword = { _, _, _ -> }, onPasswordChangeResultHandled = {})
            }
        }
    }

    private fun openEditor() {
        compose.onAllNodesWithText("Editar datos personales").get(0).performScrollTo().performClick()
    }

    private fun field(label: String) = compose.onNode(hasSetTextAction() and hasText(label))

    private inner class RecordingRepository : ProfileRepository {
        var saveCount = 0
        val response = CompletableDeferred<UserProfile>()

        override suspend fun uploadAvatar(file: java.io.File, mimeType: String): UserProfile = error("Unused in profile editing tests")

        override suspend fun getProfile() = original

        override suspend fun uploadAvatar(file: File, mimeType: String): String =
            throw UnsupportedOperationException()

        override suspend fun changePassword(currentPassword: String, newPassword: String) = Unit

        override suspend fun updateProfile(expectedIdentity: SessionIdentity, name: String?, phone: String?): UserProfile {
            saveCount++
            return response.await()
        }
    }
}
