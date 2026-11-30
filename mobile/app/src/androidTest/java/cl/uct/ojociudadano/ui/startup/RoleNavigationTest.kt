package cl.uct.ojociudadano.ui.startup

import androidx.activity.ComponentActivity
import androidx.compose.runtime.mutableStateOf
import androidx.compose.ui.test.assertCountEquals
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.junit4.StateRestorationTester
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import androidx.compose.ui.test.onAllNodesWithText
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import androidx.compose.ui.test.captureToImage
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.graphics.asAndroidBitmap
import android.graphics.Bitmap
import java.io.File
import androidx.compose.ui.test.performTextInput
import androidx.navigation.NavHostController
import androidx.navigation.compose.rememberNavController
import cl.uct.ojociudadano.data.repository.AuthRepository
import cl.uct.ojociudadano.data.session.AuthenticatedSession
import cl.uct.ojociudadano.data.session.DefaultSessionManager
import cl.uct.ojociudadano.data.session.SessionManager
import cl.uct.ojociudadano.data.session.SessionStorage
import cl.uct.ojociudadano.data.session.SessionState
import cl.uct.ojociudadano.navigation.AppNavigation
import cl.uct.ojociudadano.navigation.navigateIfAllowed
import cl.uct.ojociudadano.navigation.AppRoutes
import cl.uct.ojociudadano.navigation.AdminFutureSection
import cl.uct.ojociudadano.ui.theme.OjoCiudadanoTheme
import cl.uct.ojociudadano.ui.login.LoginTestTags
import java.util.Base64
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import cl.uct.ojociudadano.data.model.RegisteredUser
import cl.uct.ojociudadano.data.model.RegistrationInput

class RoleNavigationTest {
    @get:Rule val compose = createAndroidComposeRule<ComponentActivity>()

    @Test fun citizenRestorationAccountChangeAndLogoutResetNavigation() {
        val manager = DefaultSessionManager(Storage(session("CIUDADANO")))
        showGate(manager)
        compose.waitUntil(5_000) { manager.state.value is SessionState.Authenticated }
        compose.onNodeWithTag("citizen_home").assertIsDisplayed()
        compose.onNodeWithText("Administrador").assertDoesNotExist()
        compose.onNodeWithText("Perfil").performClick()
        compose.runOnIdle { assertTrue(compose.activity.onBackPressedDispatcher.hasEnabledCallbacks()) }
        runBlocking { manager.establish(session("CIUDADANO").copy(userId = "another-citizen")) }
        compose.onNodeWithTag("citizen_home").assertIsDisplayed()
        compose.onNodeWithText("Perfil").performClick()
        compose.onNodeWithText("Cerrar sesión").performClick()
        compose.waitUntil(5_000) { manager.state.value == SessionState.Unauthenticated }
        compose.onNodeWithTag(LoginTestTags.EMAIL_FIELD).assertIsDisplayed()
        compose.onNodeWithTag("citizen_home").assertDoesNotExist()
        compose.runOnIdle { assertFalse(compose.activity.onBackPressedDispatcher.hasEnabledCallbacks()) }
    }

    @Test fun authenticatedCitizenOpensChangePasswordFromProfile() {
        val manager = DefaultSessionManager(Storage(session("CIUDADANO")))
        showGate(manager)
        compose.waitUntil(5_000) { manager.state.value is SessionState.Authenticated }
        compose.onNodeWithText("Perfil").performClick()
        compose.onNodeWithText("Cambiar contraseña").performScrollTo().performClick()
        compose.onNodeWithText("El envío del cambio de contraseña aún no está disponible.").assertIsDisplayed()
        compose.onNodeWithText("Cancelar").performClick()
        compose.onNodeWithText("Mi perfil").assertIsDisplayed()
    }

    @Test fun successfulLoginShowsAdministratorAndLogoutReturnsToFreshLogin() {
        val manager = DefaultSessionManager(Storage(null))
        compose.setContent {
            OjoCiudadanoTheme {
                SessionStartupGate(manager, object : AuthRepository {
                    override suspend fun register(input: RegistrationInput): RegisteredUser =
                        error("Registration is not used by this test")

                    override suspend fun login(email: String, password: String) = session("ADMIN")
                })
            }
        }
        compose.waitUntil(5_000) { manager.state.value == SessionState.Unauthenticated }
        compose.onNodeWithTag(LoginTestTags.EMAIL_FIELD).performTextInput("test@example.invalid")
        compose.onNodeWithTag(LoginTestTags.PASSWORD_FIELD).performTextInput("Password123!")
        compose.onNodeWithTag(LoginTestTags.SUBMIT_BUTTON).performClick()
        compose.waitUntil(5_000) { manager.state.value is SessionState.Authenticated }
        compose.onNodeWithText("Administrador").assertIsDisplayed()
        compose.onNodeWithText("Cerrar sesión").performClick()
        compose.waitUntil(5_000) { manager.state.value == SessionState.Unauthenticated }
        compose.onNodeWithTag(LoginTestTags.EMAIL_FIELD).assertIsDisplayed()
        compose.onNodeWithText("Administrador").assertDoesNotExist()
    }

    @Test fun restorationWaitsBeforeShowingAdministratorAndLogoutRemovesIt() {
        val manager = DefaultSessionManager(Storage(session("ADMIN")))
        val ready = CompletableDeferred<Unit>()
        val delayed = object : SessionManager by manager {
            override suspend fun restore() = run { ready.await(); manager.restore() }
        }
        showGate(delayed)
        compose.onNodeWithText("Conectando...").assertIsDisplayed()
        compose.onNodeWithText("Administrador").assertDoesNotExist()
        compose.onNodeWithTag("citizen_home").assertDoesNotExist()
        ready.complete(Unit)
        compose.waitForIdle()
        compose.waitUntil(5_000) { manager.state.value is SessionState.Authenticated }
        compose.onNodeWithText("Administrador").assertIsDisplayed()
        compose.onNodeWithText("Cerrar sesión").performClick()
        compose.waitUntil(5_000) { manager.state.value == SessionState.Unauthenticated }
        compose.onNodeWithText("Administrador").assertDoesNotExist()
    }

    @Test fun changingRoleForSameAccountDisposesPreviousNavigation() {
        val manager = DefaultSessionManager(Storage(session("ADMIN")))
        showGate(manager)
        compose.waitUntil(5_000) { manager.state.value is SessionState.Authenticated }
        compose.onNodeWithText("Administrador").assertIsDisplayed()
        runBlocking { manager.establish(session()) }
        compose.onNodeWithText("No se puede determinar tu acceso").assertIsDisplayed()
        compose.onNodeWithText("Administrador").assertDoesNotExist()
        runBlocking { manager.establish(session("ADMIN").copy(userId = "another-user")) }
        compose.onNodeWithText("Administrador").assertIsDisplayed()
        compose.onNodeWithText("No se puede determinar tu acceso").assertDoesNotExist()
    }

    @Test fun recompositionPreservesCurrentDestinationWithoutAddingEntries() {
        val manager = DefaultSessionManager(Storage(null))
        runBlocking { manager.restore() }
        val revision = mutableStateOf(0)
        lateinit var controller: NavHostController
        var changes = 0
        compose.setContent {
            revision.value
            controller = rememberNavController()
            OjoCiudadanoTheme {
                AppNavigation(manager, controller, startDestination = AppRoutes.LOGIN,
                    loginContent = {}, registrationContent = {})
            }
        }
        compose.runOnIdle {
            controller.addOnDestinationChangedListener { _, _, _ -> changes++ }
            controller.navigate(AppRoutes.REGISTER)
        }
        compose.runOnIdle { revision.value++ }
        compose.runOnIdle {
            assertEquals(2, changes)
            assertEquals(AppRoutes.REGISTER, controller.currentDestination?.route)
            assertTrue(controller.popBackStack())
            assertFalse(controller.popBackStack())
        }
    }

    @Test fun citizenSeesTheNotificationsShortcutAndCanOpenIt() {
        val manager = DefaultSessionManager(Storage(session("CIUDADANO")))
        runBlocking { manager.restore() }
        lateinit var controller: NavHostController
        compose.setContent {
            controller = rememberNavController()
            OjoCiudadanoTheme { AppNavigation(manager, controller, startDestination = AppRoutes.HOME) }
        }
        compose.waitUntil(5_000) { controller.currentDestination?.route == AppRoutes.HOME }
        compose.onNodeWithText("Avisos").assertIsDisplayed()
        compose.onNodeWithText("Avisos").performClick()
        compose.runOnIdle { assertEquals(AppRoutes.NOTIFICATIONS, controller.currentDestination?.route) }
    }

    @Test fun administratorDoesNotSeeTheNotificationsShortcut() {
        val manager = DefaultSessionManager(Storage(session("ADMIN")))
        runBlocking { manager.restore() }
        lateinit var controller: NavHostController
        compose.setContent {
            controller = rememberNavController()
            OjoCiudadanoTheme { AppNavigation(manager, controller, startDestination = AppRoutes.ADMIN) }
        }
        compose.onNodeWithText("Panel de administración").assertIsDisplayed()
        compose.onNodeWithText("Avisos").assertDoesNotExist()
    }

    @Test fun administratorCannotNavigateToCitizenDestinationsEvenBypassingActionGuard() {
        val manager = DefaultSessionManager(Storage(session("ADMIN")))
        runBlocking { manager.restore() }
        lateinit var controller: NavHostController
        compose.setContent {
            controller = rememberNavController()
            OjoCiudadanoTheme {
                AppNavigation(manager, controller, startDestination = AppRoutes.ADMIN)
            }
        }
        compose.onNodeWithText("Administrador").assertIsDisplayed()
        for (route in listOf(AppRoutes.HOME, AppRoutes.CREATE_REPORT, AppRoutes.REPORTS,
            AppRoutes.MAP, AppRoutes.NOTIFICATIONS, "incident/test-id")) {
            compose.runOnIdle {
                assertFalse(controller.navigateIfAllowed(manager, route))
                assertEquals(AppRoutes.ADMIN, controller.currentDestination?.route)
                // Simulate a future caller that bypasses the action guard.
                controller.navigate(route)
            }
            compose.waitForIdle()
            compose.onNodeWithText("Administrador").assertIsDisplayed()
            compose.onNodeWithTag("citizen_home").assertDoesNotExist()
            compose.onNodeWithText("Reportar").assertDoesNotExist()
            compose.runOnIdle {
                assertEquals(AppRoutes.ADMIN, controller.currentDestination?.route)
                assertNull(controller.previousBackStackEntry)
            }
        }
    }

    @Test fun administratorOpensIncidentsReturnsAndLogsOutWithoutProtectedHistory() {
        val manager = DefaultSessionManager(Storage(session("ADMIN")))
        showGate(manager)
        compose.waitUntil(5_000) { manager.state.value is SessionState.Authenticated }
        compose.onNodeWithText("Panel de administración").assertIsDisplayed()
        compose.onNodeWithText("test@example.invalid").assertIsDisplayed()
        compose.onNodeWithContentDescription("Mi perfil").performClick()
        compose.onNodeWithText("Tema de la aplicación").performScrollTo().assertIsDisplayed()
        compose.onNodeWithText("Reportar").assertDoesNotExist()
        compose.onNodeWithContentDescription("Volver").performClick()
        compose.onNodeWithText("Gestión de incidentes").performClick()
        compose.onNodeWithText("Listado de incidentes").assertIsDisplayed()
        compose.onNodeWithContentDescription("Volver").performClick()
        compose.onNodeWithText("Panel de administración").assertIsDisplayed()
        compose.onNodeWithText("Gestión de incidentes").performClick()
        compose.onNodeWithText("Listado de incidentes").assertIsDisplayed()
        compose.runOnIdle { compose.activity.onBackPressedDispatcher.onBackPressed() }
        compose.onNodeWithText("Panel de administración").assertIsDisplayed()
        compose.onNodeWithText("Cerrar sesión").performClick()
        compose.waitUntil(5_000) { manager.state.value == SessionState.Unauthenticated }
        compose.onNodeWithTag(LoginTestTags.EMAIL_FIELD).assertIsDisplayed()
        compose.onNodeWithText("Panel de administración").assertDoesNotExist()
        compose.onNodeWithText("Listado de incidentes").assertDoesNotExist()
        compose.onNodeWithText(expirationNotice).assertDoesNotExist()
        compose.runOnIdle { assertFalse(compose.activity.onBackPressedDispatcher.hasEnabledCallbacks()) }
    }

    @Test fun expirationInProtectedScreenShowsOneDismissibleNoticeAndClearsHistory() {
        val manager = DefaultSessionManager(Storage(session("ADMIN")))
        val restoration = StateRestorationTester(compose)
        restoration.setContent {
            OjoCiudadanoTheme {
                SessionStartupGate(manager, FailingAuthRepository)
            }
        }
        compose.waitUntil(5_000) { manager.state.value is SessionState.Authenticated }
        compose.onNodeWithText("Gestión de incidentes").performClick()
        compose.onNodeWithText("Listado de incidentes").assertIsDisplayed()
        compose.runOnIdle {
            val rejectedToken = requireNotNull(manager.currentTokenSnapshot())
            repeat(3) { manager.invalidateIfCurrent(rejectedToken) }
        }
        compose.onNodeWithText(expirationNotice).assertIsDisplayed()
        compose.onAllNodesWithText(expirationNotice).assertCountEquals(1)
        compose.onNodeWithTag(LoginTestTags.EMAIL_FIELD).assertIsDisplayed()
        compose.onNodeWithText("Listado de incidentes").assertDoesNotExist()

        restoration.emulateSavedInstanceStateRestore()
        compose.onAllNodesWithText(expirationNotice).assertCountEquals(1)
        compose.onNodeWithContentDescription("Cerrar aviso").performClick()
        restoration.emulateSavedInstanceStateRestore()
        compose.onNodeWithText(expirationNotice).assertDoesNotExist()
        compose.onNodeWithTag(LoginTestTags.EMAIL_FIELD).assertIsDisplayed()
        compose.runOnIdle { assertFalse(compose.activity.onBackPressedDispatcher.hasEnabledCallbacks()) }
    }

    @Test fun citizenCannotOpenAdministrativeDestinationsEvenBypassingActionGuard() {
        val manager = DefaultSessionManager(Storage(session("CIUDADANO")))
        runBlocking { manager.restore() }
        lateinit var controller: NavHostController
        compose.setContent {
            controller = rememberNavController()
            OjoCiudadanoTheme {
                AppNavigation(manager, controller, startDestination = AppRoutes.HOME)
            }
        }
        for (route in listOf(AppRoutes.ADMIN, AppRoutes.ADMIN_INCIDENTS, "admin/incidents/test-id") +
            AdminFutureSection.entries.map { it.route }) {
            compose.runOnIdle {
                assertFalse(controller.navigateIfAllowed(manager, route))
                controller.navigate(route)
            }
            compose.waitForIdle()
            compose.onNodeWithText("Panel de administración").assertDoesNotExist()
            compose.onNodeWithText("Listado de incidentes").assertDoesNotExist()
            compose.onNodeWithText("Detalle del incidente").assertDoesNotExist()
            compose.onNodeWithTag("citizen_home").assertIsDisplayed()
            compose.runOnIdle {
                assertEquals(AppRoutes.HOME, controller.currentDestination?.route)
                assertNull(controller.previousBackStackEntry)
            }
        }
    }

    @Test fun administratorDetailReceivesDecodedIdAndReturnsToSameListEntry() {
        val manager = DefaultSessionManager(Storage(session("ADMIN")))
        runBlocking { manager.restore() }
        lateinit var controller: NavHostController
        val revision = mutableStateOf(0)
        compose.setContent {
            revision.value
            controller = rememberNavController()
            OjoCiudadanoTheme { AppNavigation(manager, controller, startDestination = AppRoutes.ADMIN) }
        }
        compose.onNodeWithText("Gestión de incidentes").performClick()
        val listEntry = compose.runOnIdle { requireNotNull(controller.currentBackStackEntry).id }
        // Exercise concrete route transport including URI decoding. The malformed ID
        // is rejected locally, so this navigation test does not need a backend session.
        for (useSystemBack in listOf(false, true)) {
            compose.runOnIdle { assertTrue(controller.navigateIfAllowed(manager, "admin/incidents/id%2Fencoded")) }
            compose.onNodeWithText("Detalle del incidente").assertIsDisplayed()
            compose.onNodeWithText("El identificador del incidente no es válido. Vuelve al listado y selecciona un incidente.").assertIsDisplayed()
            compose.runOnIdle {
                assertEquals(AppRoutes.ADMIN_INCIDENT_DETAIL, controller.currentDestination?.route)
                assertEquals("id/encoded", controller.currentBackStackEntry?.arguments?.getString("id"))
                revision.value++
            }
            if (useSystemBack) compose.runOnIdle { compose.activity.onBackPressedDispatcher.onBackPressed() }
            else compose.onNodeWithContentDescription("Volver").performClick()
            compose.onNodeWithText("Listado de incidentes").assertIsDisplayed()
            compose.runOnIdle { assertEquals(listEntry, controller.currentBackStackEntry?.id) }
        }
    }

    @Test fun sessionInvalidationRemovesAdministrativeDetailAndItsHistory() {
        val manager = DefaultSessionManager(Storage(session("ADMIN")))
        runBlocking { manager.restore() }
        lateinit var controller: NavHostController
        compose.setContent {
            controller = rememberNavController()
            OjoCiudadanoTheme { AppNavigation(manager, controller, startDestination = AppRoutes.ADMIN) }
        }
        compose.runOnIdle { controller.navigateIfAllowed(manager, "admin/incidents/invalid") }
        compose.onNodeWithText("Detalle del incidente").assertIsDisplayed()
        compose.runOnIdle { manager.invalidateIfCurrent(requireNotNull(manager.currentTokenSnapshot())) }
        compose.onNodeWithTag(LoginTestTags.EMAIL_FIELD).assertIsDisplayed()
        compose.onNodeWithText("Detalle del incidente").assertDoesNotExist()
        compose.runOnIdle {
            assertEquals(AppRoutes.LOGIN, controller.currentDestination?.route)
            assertNull(controller.previousBackStackEntry)
        }
    }

    @Test fun administradorAbreCadaSeccionFuturaYRegresaSinDuplicarElPanel() {
        val manager = DefaultSessionManager(Storage(session("ADMIN")))
        runBlocking { manager.restore() }
        lateinit var controller: NavHostController
        compose.setContent {
            controller = rememberNavController()
            OjoCiudadanoTheme { AppNavigation(manager, controller, startDestination = AppRoutes.ADMIN) }
        }
        val dashboard = compose.runOnIdle { requireNotNull(controller.currentBackStackEntry).id }
        saveScreenshot("admin-dashboard.png")
        for (section in AdminFutureSection.entries.filter { it != AdminFutureSection.USERS }) {
            for (systemBack in listOf(false, true)) {
                compose.onNodeWithText(section.title).performScrollTo().performClick()
                compose.onNodeWithText("Próximamente").assertIsDisplayed()
                compose.onNodeWithText(section.description).assertIsDisplayed()
                compose.runOnIdle {
                    assertEquals(AppRoutes.ADMIN_COMING_SOON, controller.currentDestination?.route)
                    assertEquals(section.id, controller.currentBackStackEntry?.arguments?.getString("section"))
                }
                if (systemBack) compose.runOnIdle { compose.activity.onBackPressedDispatcher.onBackPressed() }
                else compose.onNodeWithText("Volver al panel").performClick()
                compose.onNodeWithText("Gestión de incidentes").performScrollTo().assertIsDisplayed()
                compose.runOnIdle {
                    assertEquals(dashboard, controller.currentBackStackEntry?.id)
                    assertNull(controller.previousBackStackEntry)
                }
            }
        }
    }

    @Test fun citizenCannotOpenUsersEvenByDirectNavigation() {
        val manager = DefaultSessionManager(Storage(session("CIUDADANO")))
        runBlocking { manager.restore() }
        lateinit var controller: NavHostController
        compose.setContent {
            controller = rememberNavController()
            OjoCiudadanoTheme { AppNavigation(manager, controller, startDestination = AppRoutes.ADMIN_USERS) }
        }
        compose.waitUntil(5_000) { controller.currentDestination?.route == AppRoutes.HOME }
        compose.onNodeWithText("Gestión de usuarios").assertDoesNotExist()
        compose.onNodeWithText("Cargando usuarios…").assertDoesNotExist()
        compose.runOnIdle {
            assertFalse(controller.navigateIfAllowed(manager, AppRoutes.ADMIN_USERS))
            controller.navigate(AppRoutes.ADMIN_USERS)
        }
        compose.waitUntil(5_000) { controller.currentDestination?.route == AppRoutes.HOME }
        compose.onNodeWithText("Gestión de usuarios").assertDoesNotExist()
    }

    @Test fun administratorOpensUsersFromDashboardAndReturns() {
        val manager = DefaultSessionManager(Storage(session("ADMIN")))
        runBlocking { manager.restore() }
        lateinit var controller: NavHostController
        compose.setContent {
            controller = rememberNavController()
            OjoCiudadanoTheme { AppNavigation(manager, controller, startDestination = AppRoutes.ADMIN) }
        }
        compose.onNodeWithText("Gestión de usuarios").performScrollTo().performClick()
        compose.runOnIdle { assertEquals(AppRoutes.ADMIN_USERS, controller.currentDestination?.route) }
        compose.onNodeWithText("Todos").assertIsDisplayed()
        compose.onNodeWithContentDescription("Volver").performClick()
        compose.runOnIdle { assertEquals(AppRoutes.ADMIN, controller.currentDestination?.route) }
    }

    private fun saveScreenshot(name: String) {
        val bitmap = compose.onRoot().captureToImage().asAndroidBitmap()
        File(compose.activity.getExternalFilesDir(null), name).outputStream().use {
            bitmap.compress(Bitmap.CompressFormat.PNG, 100, it)
        }
    }

    private fun showGate(manager: SessionManager) {
        compose.setContent {
            OjoCiudadanoTheme {
                SessionStartupGate(manager, FailingAuthRepository)
            }
        }
    }

    private object FailingAuthRepository : AuthRepository {
        override suspend fun register(input: RegistrationInput): RegisteredUser =
            error("Registration is not used by this test")

        override suspend fun login(email: String, password: String): AuthenticatedSession =
            error("Restoration must not call login")
    }

    private class Storage(var session: AuthenticatedSession?) : SessionStorage {
        override fun currentToken() = session?.accessToken
        override fun currentSession() = session
        override fun save(session: AuthenticatedSession) { this.session = session }
        override fun clear() { session = null }
    }

    private fun session(vararg roles: String): AuthenticatedSession {
        val payload = Base64.getUrlEncoder().withoutPadding().encodeToString(
            """{"exp":4102444800}""".toByteArray())
        return AuthenticatedSession("header.$payload.signature", "Bearer", "test-user",
            "test@example.invalid", "Test", roles.toList())
    }

    private companion object {
        const val expirationNotice = "Tu sesión expiró. Vuelve a iniciar sesión"
    }
}
