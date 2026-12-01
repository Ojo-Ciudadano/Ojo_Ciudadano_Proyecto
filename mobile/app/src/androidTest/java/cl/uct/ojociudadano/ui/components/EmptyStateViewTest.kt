package cl.uct.ojociudadano.ui.components

import androidx.activity.ComponentActivity
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Inbox
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import cl.uct.ojociudadano.ui.theme.OjoCiudadanoTheme
import org.junit.Assert.assertEquals
import org.junit.Rule
import org.junit.Test

class EmptyStateViewTest {

    @get:Rule val compose = createAndroidComposeRule<ComponentActivity>()

    @Test fun showsIllustrationTitleSubtitleAndOptionalAction() {
        var actions = 0
        compose.setContent {
            OjoCiudadanoTheme {
                EmptyStateView(
                    icon = Icons.Filled.Inbox,
                    title = "No hay reportes",
                    subtitle = "Cuando crees el primero aparecerá aquí.",
                    actionLabel = "Crear primer reporte",
                    onAction = { actions++ }
                )
            }
        }

        compose.onNodeWithTag(EmptyStateTestTags.ROOT).assertIsDisplayed()
        compose.onNodeWithText("No hay reportes").assertIsDisplayed()
        compose.onNodeWithText("Cuando crees el primero aparecerá aquí.").assertIsDisplayed()
        compose.onNodeWithTag(EmptyStateTestTags.ACTION).performClick()

        assertEquals(1, actions)
    }

    @Test fun actionIsHiddenWhenNotProvided() {
        compose.setContent {
            OjoCiudadanoTheme {
                EmptyStateView(
                    icon = Icons.Filled.Inbox,
                    title = "Sin resultados",
                    subtitle = "Prueba con otros criterios."
                )
            }
        }

        compose.onNodeWithText("Sin resultados").assertIsDisplayed()
        compose.onNodeWithTag(EmptyStateTestTags.ACTION).assertDoesNotExist()
    }
}
