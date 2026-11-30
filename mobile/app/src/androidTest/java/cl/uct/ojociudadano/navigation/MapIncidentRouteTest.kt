package cl.uct.ojociudadano.navigation

import androidx.compose.material3.Button
import androidx.compose.material3.Text
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.navigation.NavHostController
import androidx.navigation.NavType
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.rememberNavController
import androidx.navigation.navArgument
import cl.uct.ojociudadano.ui.theme.OjoCiudadanoTheme
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test

class MapIncidentRouteTest {
    @get:Rule val compose = createComposeRule()

    @Test
    fun targetRouteCarriesTheIncidentAndBackReturnsToTheOrigin() {
        val targetRoute = requireNotNull(AppRoutes.mapIncident("incident-42"))
        lateinit var navController: NavHostController

        compose.setContent {
            OjoCiudadanoTheme {
                navController = rememberNavController()
                NavHost(navController, startDestination = "origin") {
                    composable("origin") {
                        Button(onClick = { navController.navigate(targetRoute) }) {
                            Text("Abrir mapa")
                        }
                    }
                    composable(
                        route = AppRoutes.MAP_INCIDENT,
                        arguments = listOf(
                            navArgument(AppRoutes.MAP_INCIDENT_ID_ARG) {
                                type = NavType.StringType
                                nullable = true
                                defaultValue = null
                            }
                        )
                    ) { entry ->
                        Text("Mapa:${entry.arguments?.getString(AppRoutes.MAP_INCIDENT_ID_ARG)}")
                    }
                }
            }
        }

        compose.onNodeWithText("Abrir mapa").performClick()
        compose.onNodeWithText("Mapa:incident-42").assertIsDisplayed()
        compose.runOnIdle {
            assertEquals(AppRoutes.MAP_INCIDENT, navController.currentDestination?.route)
            assertTrue(navController.popBackStack())
        }
        compose.onNodeWithText("Abrir mapa").assertIsDisplayed()
    }

    @Test
    fun plainMapRouteStillMatchesTheOptionalTargetDestination() {
        lateinit var navController: NavHostController

        compose.setContent {
            OjoCiudadanoTheme {
                navController = rememberNavController()
                NavHost(navController, startDestination = "origin") {
                    composable("origin") {
                        Button(onClick = { navController.navigate(AppRoutes.MAP) }) {
                            Text("Abrir mapa")
                        }
                    }
                    composable(
                        route = AppRoutes.MAP_INCIDENT,
                        arguments = listOf(
                            navArgument(AppRoutes.MAP_INCIDENT_ID_ARG) {
                                type = NavType.StringType
                                nullable = true
                                defaultValue = null
                            }
                        )
                    ) { entry ->
                        Text("Mapa:${entry.arguments?.getString(AppRoutes.MAP_INCIDENT_ID_ARG) ?: "sin objetivo"}")
                    }
                }
            }
        }

        compose.onNodeWithText("Abrir mapa").performClick()
        compose.onNodeWithText("Mapa:sin objetivo").assertIsDisplayed()
    }
}
