package cl.uct.ojociudadano.ui.design

import android.graphics.Bitmap
import androidx.activity.ComponentActivity
import androidx.compose.foundation.layout.*
import androidx.compose.material3.Scaffold
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.asAndroidBitmap
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.test.*
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.dp
import androidx.test.platform.app.InstrumentationRegistry
import cl.uct.ojociudadano.data.model.*
import cl.uct.ojociudadano.data.preferences.ThemeMode
import cl.uct.ojociudadano.ui.admin.*
import cl.uct.ojociudadano.ui.components.AppBottomNavigation
import cl.uct.ojociudadano.ui.home.HomeScreen
import cl.uct.ojociudadano.ui.profile.ProfileContent
import cl.uct.ojociudadano.ui.profile.ProfileUiState
import cl.uct.ojociudadano.ui.reports.IncidentListState
import cl.uct.ojociudadano.ui.reports.IncidentsUiState
import cl.uct.ojociudadano.ui.theme.OjoCiudadanoTheme
import java.io.File
import org.junit.After
import coil3.ImageLoader
import coil3.SingletonImageLoader
import coil3.annotation.DelicateCoilApi
import coil3.fetch.Fetcher
import coil3.fetch.FetchResult
import coil3.fetch.SourceFetchResult
import coil3.decode.ImageSource
import coil3.decode.DataSource
import coil3.request.Options
import okio.Buffer
import okio.FileSystem
import cl.uct.ojociudadano.domain.model.Evidence
import cl.uct.ojociudadano.data.media.ProfileAvatar
import cl.uct.ojociudadano.ui.reports.evidence.IncidentEvidenceTestTags
import org.junit.Rule
import org.junit.Test

/** Local fixtures exercise the real composables; screenshots are reviewed separately. */
@OptIn(DelicateCoilApi::class)
class MobileDesignReviewTest {
    private var reviewLoader: ImageLoader? = null
    @After fun resetImages() { SingletonImageLoader.reset(); reviewLoader?.shutdown() }

    @get:Rule val compose = createAndroidComposeRule<ComponentActivity>()
    private val incident = Incident("d0000000-0000-4000-8000-000000000004", "Luminaria sin funcionamiento",
        "La luminaria de la plaza no enciende durante la noche. El sector queda sin iluminación.",
        Category("category", "Alumbrado público", "", 2, false, null), IncidentStatus("state", "En revisión", 2),
        IncidentLocation("location", -38.7, -72.5, "Plaza del barrio", "Temuco", "La Araucanía", "Centro"),
        "user", 3, "2026-11-29T18:30:00Z", "2026-12-01T14:00:00Z",
        history = listOf(IncidentStateHistory("history", "d0000000-0000-4000-8000-000000000004",
            IncidentStatus("state", "En revisión", 2), "admin", "Revisaremos los antecedentes del sector.", "2026-12-01T14:00:00Z")))
    private val profile = UserProfile("user", "Ana Ciudadana", "ana@example.invalid", "+56 9 1234 5678",
        "2026-10-01T00:00:00Z", listOf("CIUDADANO"))

    @Test fun inspectScreensInBothThemesAndObservationInput() {
        val context = InstrumentationRegistry.getInstrumentation().targetContext
        val picture = Bitmap.createBitmap(360, 240, Bitmap.Config.ARGB_8888)
        val canvas = android.graphics.Canvas(picture)
        canvas.drawColor(android.graphics.Color.rgb(185, 212, 229))
        val paint = android.graphics.Paint().apply { color = android.graphics.Color.rgb(64, 101, 81) }
        canvas.drawRect(0f, 130f, 360f, 240f, paint)
        paint.color = android.graphics.Color.rgb(90, 100, 110)
        canvas.drawRect(0f, 190f, 360f, 240f, paint)
        paint.color = android.graphics.Color.rgb(30, 45, 60)
        canvas.drawRect(220f, 25f, 228f, 195f, paint)
        canvas.drawRect(185f, 25f, 228f, 32f, paint)
        paint.color = android.graphics.Color.rgb(244, 215, 120)
        canvas.drawCircle(185f, 38f, 12f, paint)
        val bytes = java.io.ByteArrayOutputStream().also { picture.compress(Bitmap.CompressFormat.PNG, 100, it) }.toByteArray()
        fun fetcher() = object : Fetcher {
            override suspend fun fetch(): FetchResult = SourceFetchResult(ImageSource(Buffer().write(bytes), FileSystem.SYSTEM),
                "image/png", DataSource.MEMORY)
        }
        reviewLoader = ImageLoader.Builder(context).components {
            add(object : Fetcher.Factory<Evidence> {
                override fun create(data: Evidence, options: Options, imageLoader: ImageLoader) = fetcher()
            })
            add(object : Fetcher.Factory<ProfileAvatar> {
                override fun create(data: ProfileAvatar, options: Options, imageLoader: ImageLoader) = fetcher()
            })
        }.build()
        SingletonImageLoader.setUnsafe(checkNotNull(reviewLoader))
        val withPhoto = incident.copy(evidences = listOf(Evidence("review-photo", incident.id, "image/png", bytes.size.toLong(),
            incident.createdAt, "local-test-fixture")))
        val screen = mutableStateOf("home")
        val dark = mutableStateOf(false)
        val largeText = mutableStateOf(false)
        val admin = mutableStateOf(AdminIncidentDetailState(incident.id, IncidentsUiState.Success, withPhoto,
            historyStatus = IncidentsUiState.Success, history = incident.history))
        compose.setContent {
            val density = LocalDensity.current
            CompositionLocalProvider(LocalDensity provides Density(density.density, if (largeText.value) 2f else 1f)) {
                OjoCiudadanoTheme(darkTheme = dark.value) {
                    val citizen = screen.value == "home" || screen.value.startsWith("profile")
                    Scaffold(bottomBar = {
                        if (citizen) AppBottomNavigation(if (screen.value == "home") "home" else "profile", { true }) {}
                    }) { padding ->
                        Box(Modifier.fillMaxSize().padding(padding).widthIn(max = 360.dp)) {
                            key(screen.value, dark.value, largeText.value) {
                                when (screen.value) {
                                    "home" -> HomeScreen(recentIncidents = listOf(withPhoto), incidentsUnderReview = 2,
                                        incidentsInViewOf = 1, solvedIncidents = 3, name = "Ana Ciudadana")
                                    "list" -> AdminIncidentsContent(AdminIncidentsState(
                                        listing = IncidentListState(IncidentsUiState.Success, listOf(incident)),
                                        availableStates = listOf(incident.status), categories = listOf(incident.category)), {}, {})
                                    "detail" -> AdminIncidentDetailContent(admin.value, {}, {},
                                        onSelectStatus = { admin.value = admin.value.copy(selectedStatus = it) },
                                        onObservationChanged = { admin.value = admin.value.copy(observation = it) },
                                        onCancelChange = { admin.value = admin.value.copy(selectedStatus = null, observation = "") })
                                    "statistics" -> AdminStatisticsContent(AdminStatisticsState.Ready(IncidentStatistics(12,
                                        linkedMapOf("Nuevo" to 2, "En revisión" to 4, "En atención" to 3, "Resuelto" to 2, "Cerrado" to 1),
                                        mapOf("Alumbrado público" to 7, "Infraestructura" to 5), mapOf("Temuco" to 8, "Padre Las Casas" to 4))), {}, {})
                                    else -> ProfileContent(ProfileUiState.Success(if (screen.value == "profile-admin")
                                        profile.copy(roles = listOf("ADMIN"), avatarUrl = "/usuarios/me/avatar") else profile.copy(avatarUrl = "/usuarios/me/avatar")), {}, {}, ThemeMode.SYSTEM, {}, onEditProfile = {})
                                }
                            }
                        }
                    }
                }
            }
        }
        for (night in listOf(false, true)) {
            compose.runOnIdle { dark.value = night }
            val theme = if (night) "dark" else "light"
            for (name in listOf("home", "list", "detail", "statistics", "profile", "profile-admin")) {
                compose.runOnIdle { screen.value = name }
                capture("$name-$theme")
                if (name == "home") {
                    compose.onNodeWithText(incident.title).performScrollTo().assertIsDisplayed()
                    compose.onNodeWithText("Estado: En revisión").assertIsDisplayed()
                    compose.waitUntil(5_000) {
                        compose.onAllNodesWithTag(IncidentEvidenceTestTags.loaded("review-photo"), useUnmergedTree = true)
                            .fetchSemanticsNodes().isNotEmpty()
                    }
                    compose.onNodeWithTag(IncidentEvidenceTestTags.GALLERY, useUnmergedTree = true).performScrollTo()
                    compose.onNodeWithTag(IncidentEvidenceTestTags.loaded("review-photo"), useUnmergedTree = true).assertIsDisplayed()
                    capture("home-recent-$theme")
                }
                if (name == "statistics") {
                    compose.onNodeWithText("Por estado").performScrollTo()
                    capture("statistics-bars-$theme")
                }
                if (name == "detail") {
                    compose.onNodeWithText("Cambiar estado").performScrollTo().performClick()
                    compose.onNodeWithText("En atención").performClick()
                    capture("state-dialog-$theme", dialog = true)
                    compose.onNodeWithText("Observación obligatoria").performTouchInput { click() }.performTextInput("Inspección realizada en terreno")
                    compose.onNodeWithText("Confirmar cambio").assertIsEnabled()
                    compose.waitForIdle()
                    val bitmap = InstrumentationRegistry.getInstrumentation().uiAutomation.takeScreenshot()
                    save(bitmap, "state-input-$theme")
                    compose.onNodeWithText("Cancelar").performClick()
                }
            }
        }
        compose.runOnIdle { screen.value = "list"; largeText.value = true }
        capture("list-large-text")
        compose.runOnIdle { screen.value = "detail" }
        compose.onNodeWithText("Cambiar estado").performScrollTo().assertIsDisplayed()
        capture("detail-large-text")
        compose.runOnIdle { screen.value = "profile" }
        compose.onNodeWithText("Cerrar sesión").performScrollTo().assertIsDisplayed()
        capture("profile-large-text")
    }

    private fun capture(name: String, dialog: Boolean = false) {
        compose.waitForIdle()
        val bitmap = (if (dialog) compose.onNode(isDialog()) else compose.onRoot()).captureToImage().asAndroidBitmap()
        save(bitmap, name)
    }

    private fun save(bitmap: Bitmap, name: String) {
        val context = InstrumentationRegistry.getInstrumentation().targetContext
        val folder = File(context.getExternalFilesDir(null), "design-review").apply { mkdirs() }
        File(folder, "$name.png").outputStream().use { bitmap.compress(Bitmap.CompressFormat.PNG, 100, it) }
        // UTP uninstalls the app after the suite; preserve review artifacts outside app storage.
        val automation = InstrumentationRegistry.getInstrumentation().uiAutomation
        automation.executeShellCommand("mkdir -p /data/local/tmp/ojoc-design-review").use { descriptor ->
            android.os.ParcelFileDescriptor.AutoCloseInputStream(descriptor).use { it.readBytes() }
        }
        automation.executeShellCommand("cp ${File(folder, "$name.png").absolutePath} /data/local/tmp/ojoc-design-review/$name.png").use { descriptor ->
            android.os.ParcelFileDescriptor.AutoCloseInputStream(descriptor).use { it.readBytes() }
        }
    }
}
