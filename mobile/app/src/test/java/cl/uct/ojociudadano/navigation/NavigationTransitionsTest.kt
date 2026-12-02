package cl.uct.ojociudadano.navigation

import org.junit.Assert.assertEquals
import org.junit.Test

class NavigationTransitionsTest {

    @Test fun `authentication routes use the auth flow`() {
        assertEquals(NavigationFlow.AUTH, navigationFlowFor(AppRoutes.LOGIN))
        assertEquals(NavigationFlow.AUTH, navigationFlowFor(AppRoutes.REGISTER))
    }

    @Test fun `detail routes use the detail flow`() {
        assertEquals(NavigationFlow.DETAIL, navigationFlowFor(AppRoutes.INCIDENT_DETAIL))
        assertEquals(NavigationFlow.DETAIL, navigationFlowFor(AppRoutes.ADMIN_INCIDENT_DETAIL))
    }

    @Test fun `map routes use the map flow`() {
        assertEquals(NavigationFlow.MAP, navigationFlowFor(AppRoutes.MAP))
        assertEquals(NavigationFlow.MAP, navigationFlowFor(AppRoutes.MAP_INCIDENT))
    }

    @Test fun `listing routes use the list flow`() {
        listOf(
            AppRoutes.HOME,
            AppRoutes.REPORTS,
            AppRoutes.NOTIFICATIONS,
            AppRoutes.PROFILE,
            AppRoutes.ADMIN,
            AppRoutes.ADMIN_USERS,
            AppRoutes.ADMIN_INCIDENTS
        ).forEach { route ->
            assertEquals(route, NavigationFlow.LIST, navigationFlowFor(route))
        }
    }

    @Test fun `unknown routes keep a safe fallback`() {
        assertEquals(NavigationFlow.OTHER, navigationFlowFor("unknown"))
        assertEquals(NavigationFlow.OTHER, navigationFlowFor(null))
    }
}
