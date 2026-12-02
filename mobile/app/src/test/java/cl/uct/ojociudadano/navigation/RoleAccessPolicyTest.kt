package cl.uct.ojociudadano.navigation

import cl.uct.ojociudadano.data.session.DefaultSessionManager
import cl.uct.ojociudadano.data.session.SessionState
import cl.uct.ojociudadano.data.session.TestSessionStorage
import cl.uct.ojociudadano.data.session.testSession
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class RoleAccessPolicyTest {
    private val sharedRoutes = listOf(AppRoutes.PROFILE, AppRoutes.MAP, AppRoutes.MAP_INCIDENT,
        "map?incidentId=test-id", "map?incidentId=id%2Fencoded")
    private val citizenRoutes = listOf(AppRoutes.HOME, AppRoutes.REPORTS,
        AppRoutes.INCIDENT_DETAIL, "incident/test-id", "incident/id%2Fencoded",
        AppRoutes.CREATE_REPORT, AppRoutes.NOTIFICATIONS) + sharedRoutes
    private val adminRoutes = listOf(AppRoutes.ADMIN, AppRoutes.ADMIN_STATISTICS, AppRoutes.ADMIN_USERS, AppRoutes.ADMIN_INCIDENTS,
        AppRoutes.ADMIN_INCIDENT_DETAIL, "admin/incidents/test-id", "admin/incidents/id%2Fencoded",
        AppRoutes.ADMIN_COMING_SOON) + AdminFutureSection.entries.map { it.route } + sharedRoutes
    private val routes = (citizenRoutes + adminRoutes).distinct() + listOf(AppRoutes.ROLE_UNAVAILABLE,
        AppRoutes.LOGIN, AppRoutes.REGISTER)

    @Test fun `both roles share the profile and retain their own protected routes`() {
        for (route in routes) {
            assertEquals(route, route in citizenRoutes, RoleAccessPolicy.allows(state("CIUDADANO"), route))
            assertEquals(route, route in adminRoutes, RoleAccessPolicy.allows(state("ADMIN"), route))
        }
    }

    @Test fun `administrators can reuse the citizen map route centered on an incident`() {
        // La construcción con Uri.encode se cubre en la prueba instrumentada;
        // aquí se valida la autorización de la ruta concreta que genera.
        val incidentRoute = "map?incidentId=incident-42"

        assertTrue(RoleAccessPolicy.allows(state("ADMIN"), incidentRoute))
        assertTrue(RoleAccessPolicy.allows(state("ADMIN"), AppRoutes.MAP))
    }

    @Test fun `restoration grants nothing and anonymous users only access authentication`() {
        for (route in routes) {
            assertFalse(RoleAccessPolicy.allows(SessionState.Restoring, route))
            assertEquals(route, route in listOf(AppRoutes.LOGIN, AppRoutes.REGISTER),
                RoleAccessPolicy.allows(SessionState.Unauthenticated, route))
        }
        assertNull(RoleAccessPolicy.safeRoute(SessionState.Restoring))
    }

    @Test fun `unknown missing ambiguous expired and inconsistent sessions grant no role privileges`() {
        val invalid = listOf(state(), state("INVITADO"), state("ADMIN", "INVITADO"),
            state("ADMIN", "CIUDADANO"), state("CIUDADANO", "ADMIN"), state("admin"),
            SessionState.Authenticated(testSession(expiresAt = 1)),
            SessionState.Authenticated(testSession().copy(userId = "")))
        for (state in invalid) {
            for (route in routes) {
                assertEquals(route, route == AppRoutes.ROLE_UNAVAILABLE, RoleAccessPolicy.allows(state, route))
            }
            assertEquals(AppRoutes.ROLE_UNAVAILABLE, RoleAccessPolicy.safeRoute(state))
        }
    }

    @Test fun `unknown and malformed routes are denied by default`() {
        for (route in listOf(null, "", "future_admin", "admin/anything", "admin/coming-soon/unknown",
            "admin/coming-soon/users/extra", "admin/coming-soon/users?x=1", "incident/", "incident/a/b",
            "incident/a?other=value", "incident/a#other", "admin/incidents/", "admin/incidents/a/b",
            "admin/incidents/a?other=value", "admin/incidents/a#other", "map?incidentId=",
            "map?other=value", "map?incidentId=a/b", "map?incidentId=a&other=value",
            "map?incidentId=a#other")) {
            assertFalse(RoleAccessPolicy.allows(state("CIUDADANO"), route))
            assertFalse(RoleAccessPolicy.allows(state("ADMIN"), route))
        }
    }

    @Test fun `every fallback is authorized and stable without a redirect loop`() {
        for (state in listOf(state("CIUDADANO"), state("ADMIN"), state(), SessionState.Unauthenticated)) {
            val safe = RoleAccessPolicy.safeRoute(state)
            assertTrue(RoleAccessPolicy.allows(state, safe))
            assertEquals(safe, RoleAccessPolicy.safeRoute(state))
        }
    }

    @Test fun `permissions follow restoration logout and both account change directions`() = runTest {
        val manager = DefaultSessionManager(TestSessionStorage(testSession().copy(roles = listOf("ADMIN"))))
        assertFalse(RoleAccessPolicy.allows(manager.state.value, AppRoutes.ADMIN))
        manager.restore()
        for (role in listOf("ADMIN", "CIUDADANO", "ADMIN")) {
            manager.establish(testSession().copy(roles = listOf(role)))
            assertEquals(role == "ADMIN", RoleAccessPolicy.allows(manager.state.value, AppRoutes.ADMIN))
            assertEquals(role == "ADMIN", RoleAccessPolicy.allows(manager.state.value, AppRoutes.ADMIN_INCIDENTS))
            assertEquals(role == "CIUDADANO", RoleAccessPolicy.allows(manager.state.value, AppRoutes.CREATE_REPORT))
            manager.logout()
            assertFalse(RoleAccessPolicy.allows(manager.state.value, AppRoutes.ADMIN))
            assertFalse(RoleAccessPolicy.allows(manager.state.value, AppRoutes.ADMIN_INCIDENTS))
            assertFalse(RoleAccessPolicy.allows(manager.state.value, AppRoutes.CREATE_REPORT))
        }
    }

    private fun state(vararg roles: String) =
        SessionState.Authenticated(testSession().copy(roles = roles.toList()))
}
