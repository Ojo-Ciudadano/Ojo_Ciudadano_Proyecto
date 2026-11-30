package cl.uct.ojociudadano.ui.reports

import androidx.activity.ComponentActivity
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.runtime.mutableStateOf
import androidx.compose.ui.Modifier
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import cl.uct.ojociudadano.data.model.Category
import cl.uct.ojociudadano.data.model.Incident
import cl.uct.ojociudadano.data.model.IncidentLocation
import cl.uct.ojociudadano.data.model.IncidentStatus
import cl.uct.ojociudadano.ui.theme.OjoCiudadanoTheme
import org.junit.Assert.assertEquals
import org.junit.Rule
import org.junit.Test

class IncidentDetailMapActionTest {
    @get:Rule val compose = createAndroidComposeRule<ComponentActivity>()

    @Test
    fun locationActionOpensTheMapForAnIncidentWithValidCoordinates() {
        val incident = mutableStateOf(validIncident)
        var opened: String? = null

        compose.setContent {
            OjoCiudadanoTheme {
                Column(Modifier.fillMaxWidth().verticalScroll(rememberScrollState())) {
                    IncidentInformation(incident.value) { opened = incident.value.id }
                }
            }
        }

        compose.onNodeWithText("Ver en el mapa")
            .performScrollTo()
            .assertIsDisplayed()
            .performClick()

        compose.runOnIdle { assertEquals(validIncident.id, opened) }
    }

    @Test
    fun locationActionIsHiddenWithoutValidCoordinatesOrIdentifier() {
        val incident = mutableStateOf(validIncident)

        compose.setContent {
            OjoCiudadanoTheme {
                Column(Modifier.fillMaxWidth().verticalScroll(rememberScrollState())) {
                    IncidentInformation(incident.value) {}
                }
            }
        }

        compose.onNodeWithText("Ver en el mapa").performScrollTo().assertIsDisplayed()

        compose.runOnIdle {
            incident.value = validIncident.copy(
                location = validIncident.location.copy(latitude = 120.0, longitude = 300.0)
            )
        }
        compose.onNodeWithText("Ver en el mapa").assertDoesNotExist()

        compose.runOnIdle { incident.value = validIncident.copy(id = "   ") }
        compose.onNodeWithText("Ver en el mapa").assertDoesNotExist()
    }

    private val validIncident = Incident(
        id = "d0000000-0000-4000-8000-000000000004",
        title = "Luminaria apagada",
        description = "Sin iluminación en la plaza",
        category = Category("category", "Alumbrado", "", 1, false, null),
        status = IncidentStatus("status", "En revisión", 2),
        location = IncidentLocation(
            "location", -38.7, -72.5, "Plaza", "Temuco", "Araucanía", "Centro"
        ),
        reporterUserId = "another-citizen",
        priorityLevel = null,
        createdAt = "2026-11-02T12:00:00Z",
        updatedAt = "2026-11-03T13:00:00Z"
    )
}
