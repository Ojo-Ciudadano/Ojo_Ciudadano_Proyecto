package cl.uct.ojociudadano.ui.admin

import androidx.activity.ComponentActivity
import androidx.compose.runtime.mutableStateOf
import androidx.compose.ui.test.*
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import cl.uct.ojociudadano.ui.theme.OjoCiudadanoTheme
import org.junit.Rule
import org.junit.Test

class AdminStatisticsScreenTest {
    @get:Rule val compose = createAndroidComposeRule<ComponentActivity>()

    @Test fun refreshFailureHidesCountsAndRetryRecoversInDarkTheme() {
        val state = mutableStateOf<AdminStatisticsState>(AdminStatisticsState.Ready(
            IncidentStatistics(3, mapOf("Nuevo" to 3), mapOf("Alumbrado" to 3), mapOf("Temuco" to 3))))
        compose.setContent {
            OjoCiudadanoTheme(darkTheme = true) {
                AdminStatisticsContent(state.value, {}, { state.value = AdminStatisticsState.Loading })
            }
        }
        compose.onNodeWithText("Total de incidentes: 3").assertIsDisplayed()
        compose.onNodeWithText("Por comuna").performScrollTo().assertIsDisplayed()
        compose.onNodeWithText("Actualizar").performScrollTo().performClick()
        compose.onNodeWithText("Total de incidentes: 3").assertDoesNotExist()
        compose.runOnIdle { state.value = AdminStatisticsState.Error("Sin conexión") }
        compose.onNodeWithText("Sin conexión").assertIsDisplayed()
        compose.onNodeWithText("Total de incidentes: 0").assertDoesNotExist()
        compose.onNodeWithText("Reintentar").performClick()
        compose.onNodeWithText("Sin conexión").assertDoesNotExist()
        compose.runOnIdle { state.value = AdminStatisticsState.Ready(summarizeIncidents(emptyList())) }
        compose.onNodeWithText("Aún no hay incidentes para resumir.").assertIsDisplayed()
    }
    @Test fun exportUsesTheDisplayedSnapshotAndIsDisabledWhileWriting() {
        val summary = IncidentStatistics(4, mapOf("Nuevo" to 4), mapOf("Alumbrado" to 4), mapOf("Temuco" to 4))
        val state = mutableStateOf<AdminStatisticsState>(AdminStatisticsState.Ready(summary))
        val exporting = mutableStateOf(false)
        var selected: IncidentStatistics? = null
        compose.setContent {
            OjoCiudadanoTheme {
                AdminStatisticsContent(state.value, {}, {}, onExport = { selected = it; exporting.value = true },
                    exporting = exporting.value)
            }
        }
        compose.onNodeWithText("Exportar resumen CSV").performClick()
        org.junit.Assert.assertEquals(summary, selected)
        compose.onNodeWithText("Exportar resumen CSV").assertIsNotEnabled()
        compose.onNodeWithText("Actualizar").assertIsNotEnabled()
        compose.runOnIdle { exporting.value = false; state.value = AdminStatisticsState.Error("Sin conexión") }
        compose.onNodeWithText("Exportar resumen CSV").assertDoesNotExist()
    }

    @Test fun csvIsSavedAsUtf8ThroughTheAndroidContentResolver() = kotlinx.coroutines.runBlocking {
        val context = androidx.test.platform.app.InstrumentationRegistry.getInstrumentation().targetContext
        val file = java.io.File.createTempFile("admin-summary-", ".csv", context.cacheDir)
        val csv = IncidentStatistics(1, mapOf("En revisión" to 1), mapOf("Iluminación" to 1), mapOf("Temuco" to 1)).toCsv()
        try {
            saveStatisticsCsv(context.contentResolver, android.net.Uri.fromFile(file), csv)
            org.junit.Assert.assertEquals(csv, file.readText(Charsets.UTF_8))
        } finally {
            file.delete()
        }
    }

}
