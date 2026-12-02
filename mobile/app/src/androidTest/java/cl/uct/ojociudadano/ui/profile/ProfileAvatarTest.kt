package cl.uct.ojociudadano.ui.profile

import android.Manifest
import android.graphics.Bitmap
import android.net.Uri
import androidx.activity.ComponentActivity
import androidx.activity.compose.LocalActivityResultRegistryOwner
import androidx.activity.result.ActivityResultRegistry
import androidx.activity.result.ActivityResultRegistryOwner
import androidx.activity.result.contract.ActivityResultContract
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.assertIsNotEnabled
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.isEnabled
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.core.app.ActivityOptionsCompat
import androidx.test.platform.app.InstrumentationRegistry
import cl.uct.ojociudadano.data.media.AvatarMultipartFactory
import cl.uct.ojociudadano.data.media.CacheEvidencePhotoFileStore
import cl.uct.ojociudadano.data.model.UserProfile
import cl.uct.ojociudadano.data.preferences.ThemeMode
import cl.uct.ojociudadano.data.repository.ProfileRepository
import cl.uct.ojociudadano.data.session.AuthenticatedSession
import cl.uct.ojociudadano.data.session.DefaultSessionManager
import cl.uct.ojociudadano.data.session.SessionIdentity
import cl.uct.ojociudadano.data.session.SessionStorage
import cl.uct.ojociudadano.ui.theme.OjoCiudadanoTheme
import java.io.File
import java.io.IOException
import java.util.Base64
import java.util.UUID
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.NonCancellable
import kotlinx.coroutines.runBlocking
import kotlinx.coroutines.withContext
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Rule
import org.junit.Test

class ProfileAvatarTest {

    @get:Rule val compose = createAndroidComposeRule<ComponentActivity>()

    private val original = UserProfile(
        id = "b0000000-0000-4000-8000-000000000002",
        name = "Camila Soto",
        email = "perfil@example.invalid",
        phone = null,
        registeredAt = null,
        roles = listOf("CIUDADANO"),
        avatarUrl = "/usuarios/me/avatar"
    )
    private val repository = RecordingRepository()
    private val directory = "profile-avatar/test-${UUID.randomUUID()}"
    private val store by lazy {
        CacheEvidencePhotoFileStore(
            compose.activity,
            directoryName = directory,
            maxImportBytes = AvatarMultipartFactory.MAX_FILE_SIZE_BYTES
        )
    }
    private val registry = PhotoRegistry()
    private val manager = DefaultSessionManager(object : SessionStorage {
        private var session: AuthenticatedSession? = null

        override fun currentToken() = session?.accessToken
        override fun currentSession() = session
        override fun save(session: AuthenticatedSession) { this.session = session }
        override fun clear() { session = null }
    })
    private lateinit var model: ProfileViewModel

    @After fun cleanUp() {
        repository.result.cancel()
        runBlocking { manager.logout() }
        store.deleteAll()
        File(compose.activity.cacheDir, directory).delete()
    }

    @Test fun galleryCancellationAndPreviewCancellationKeepTheCurrentAvatarWithoutUploading() {
        showProfile()
        compose.onNodeWithText("CS").assertIsDisplayed()
        chooseSource("Galería")
        compose.runOnIdle { registry.returnGallery(null) }
        compose.onNodeWithText("Vista previa de la foto").assertDoesNotExist()

        selectGalleryPhoto()
        awaitButton("Guardar foto")
        compose.onNodeWithText("Vista previa de la foto").assertIsDisplayed()
        compose.onNodeWithText("Cancelar").performClick()

        compose.runOnIdle {
            assertEquals(0, repository.uploads)
            assertEquals(original, confirmed().profile)
            assertEquals(0, temporaryFiles())
        }
    }

    @Test fun cameraCancellationDeletesTheCaptureAndAnInaccessibleGalleryUriShowsAnError() {
        showProfile()
        grantCameraPermission()
        chooseSource("Cámara")
        compose.runOnIdle {
            assertEquals(1, temporaryFiles())
            registry.returnCamera(false)
        }
        compose.onNodeWithText("Vista previa de la foto").assertDoesNotExist()
        compose.runOnIdle { assertEquals(0, temporaryFiles()) }

        chooseSource("Galería")
        compose.runOnIdle { registry.returnGallery(Uri.parse("content://invalid.example/avatar")) }
        awaitText("No se pudo leer la foto. Elige una imagen JPEG, PNG o WebP.")
        compose.runOnIdle {
            assertEquals(0, repository.uploads)
            assertEquals(original, confirmed().profile)
            assertEquals(0, temporaryFiles())
        }
    }

    @Test fun aCameraCaptureUsesTheFileProviderAndWaitsForConfirmation() {
        showProfile()
        grantCameraPermission()
        chooseSource("Cámara")
        compose.runOnIdle {
            writeImage(registry.cameraUri, Bitmap.CompressFormat.JPEG)
            registry.returnCamera(true)
        }
        awaitButton("Guardar foto")
        compose.runOnIdle {
            assertEquals(0, repository.uploads)
            assertEquals(1, temporaryFiles())
        }
        compose.onNodeWithText("Guardar foto").performClick()
        compose.runOnIdle {
            assertEquals(1, repository.uploads)
            assertEquals("image/jpeg", repository.uploadMime)
        }
        val confirmedUrl = "/api/v1/usuarios/me/avatar"
        repository.result.complete(confirmedUrl)
        awaitText("Foto de perfil actualizada.")
        compose.runOnIdle {
            assertEquals(original.copy(avatarUrl = confirmedUrl), confirmed().profile)
            assertEquals(0, temporaryFiles())
        }
    }

    @Test fun failureKeepsPreviousProfileAndRetryPublishesTheNewAvatarAtTheSameUrl() {
        showProfile()
        selectGalleryPhoto()
        awaitButton("Guardar foto")
        compose.onNodeWithText("Guardar foto").performClick()
        compose.onNodeWithText("Cambiar foto").assertIsNotEnabled()
        compose.onNodeWithContentDescription("Procesando la foto de perfil").assertIsDisplayed()
        compose.runOnIdle {
            model.confirmAvatar()
            assertEquals(1, repository.uploads)
            assertEquals("image/png", repository.uploadMime)
            assertEquals(original, confirmed().profile)
        }

        repository.result.completeExceptionally(IOException("offline"))
        awaitText("No se pudo interpretar la confirmación de la foto de perfil.")
        compose.runOnIdle {
            assertEquals(original, confirmed().profile)
            assertEquals(1, temporaryFiles())
            repository.result = CompletableDeferred()
        }
        awaitButton("Reintentar")
        compose.onNodeWithText("Reintentar").performClick()
        repository.result.complete(requireNotNull(original.avatarUrl))
        awaitText("Foto de perfil actualizada.")

        compose.runOnIdle {
            assertEquals(2, repository.uploads)
            assertEquals(original, confirmed().profile)
            assertEquals(1L, confirmed().avatarRevision)
            assertEquals(0, temporaryFiles())
        }
    }

    @Test fun accountChangeDiscardsALateUploadAndDeletesItsTemporaryFile() {
        showProfile()
        selectGalleryPhoto()
        awaitButton("Guardar foto")
        compose.onNodeWithText("Guardar foto").performClick()
        compose.runOnIdle { assertEquals(1, repository.uploads) }

        val next = original.copy(id = UUID.randomUUID().toString(), name = "Otra cuenta", avatarUrl = null)
        repository.current = next
        establish(next)
        awaitText("Otra cuenta")
        repository.result.complete(requireNotNull(original.avatarUrl))
        compose.runOnIdle {
            assertEquals(next, confirmed().profile)
            assertFalse(confirmed().avatarSaved)
            assertEquals(0, temporaryFiles())
        }
        compose.onNodeWithText("Foto de perfil actualizada.").assertDoesNotExist()
    }

    private fun showProfile() {
        establish(original)
        model = ProfileViewModel(repository, manager, store)
        val owner = object : ActivityResultRegistryOwner {
            override val activityResultRegistry: ActivityResultRegistry = registry
        }
        compose.setContent {
            CompositionLocalProvider(LocalActivityResultRegistryOwner provides owner) {
                OjoCiudadanoTheme {
                    ProfileContent(
                        model = model,
                        onLogout = {},
                        themeMode = ThemeMode.SYSTEM,
                        onThemeModeChange = {},
                        passwordChange = PasswordChangeStatus.Idle,
                        onChangePassword = { _, _, _ -> },
                        onPasswordChangeResultHandled = {}
                    )
                }
            }
        }
        awaitButton("Cambiar foto")
    }

    private fun establish(profile: UserProfile) = runBlocking {
        val claims = Base64.getUrlEncoder().withoutPadding().encodeToString(
            """{"sub":"${profile.id}","exp":4102444800}""".toByteArray()
        )
        manager.establish(
            AuthenticatedSession("test.$claims.signature", "Bearer", profile.id,
                profile.email, profile.name, profile.roles)
        )
    }

    private fun chooseSource(name: String) {
        compose.onNodeWithText("Cambiar foto").performClick()
        compose.onNodeWithText(name).performClick()
    }

    private fun selectGalleryPhoto() {
        val fixture = store.create()
        val uri = Uri.parse(fixture.localUri)
        writeImage(uri, Bitmap.CompressFormat.PNG)
        chooseSource("Galería")
        compose.runOnIdle { registry.returnGallery(uri) }
        awaitButton("Guardar foto")
        store.delete(fixture.fileName)
    }

    private fun writeImage(uri: Uri, format: Bitmap.CompressFormat) {
        val bitmap = Bitmap.createBitmap(24, 24, Bitmap.Config.ARGB_8888)
        requireNotNull(compose.activity.contentResolver.openOutputStream(uri)).use {
            bitmap.compress(format, 100, it)
        }
        bitmap.recycle()
    }

    private fun grantCameraPermission() {
        InstrumentationRegistry.getInstrumentation().uiAutomation.grantRuntimePermission(
            compose.activity.packageName,
            Manifest.permission.CAMERA
        )
    }

    private fun awaitButton(text: String) {
        compose.waitUntil(5_000) {
            compose.onAllNodes(hasText(text) and isEnabled()).fetchSemanticsNodes().isNotEmpty()
        }
    }

    private fun awaitText(text: String) {
        compose.waitUntil(5_000) { compose.onAllNodes(hasText(text)).fetchSemanticsNodes().isNotEmpty() }
    }

    private fun confirmed() = model.state.value as ProfileUiState.Success

    private fun temporaryFiles() = File(compose.activity.cacheDir, directory).listFiles().orEmpty().size

    private class PhotoRegistry : ActivityResultRegistry() {
        private var galleryCode: Int? = null
        private var cameraCode: Int? = null
        lateinit var cameraUri: Uri
            private set

        override fun <I, O> onLaunch(
            requestCode: Int,
            contract: ActivityResultContract<I, O>,
            input: I,
            options: ActivityOptionsCompat?
        ) {
            when (contract) {
                is ActivityResultContracts.PickVisualMedia -> galleryCode = requestCode
                is ActivityResultContracts.TakePicture -> {
                    cameraCode = requestCode
                    cameraUri = input as Uri
                }
                else -> error("Contrato inesperado: $contract")
            }
        }

        fun returnGallery(uri: Uri?) { dispatchResult(requireNotNull(galleryCode), uri) }
        fun returnCamera(captured: Boolean) { dispatchResult(requireNotNull(cameraCode), captured) }
    }

    private inner class RecordingRepository : ProfileRepository {
        var current = original
        var result = CompletableDeferred<String>()
        var uploads = 0
        var uploadMime: String? = null

        override suspend fun getProfile() = current

        override suspend fun uploadAvatar(file: File, mimeType: String): String {
            uploads++
            uploadMime = mimeType
            return withContext(NonCancellable) { result.await() }
        }

        override suspend fun updateProfile(expectedIdentity: SessionIdentity, name: String?, phone: String?) =
            error("Actualización de datos inesperada")

        override suspend fun changePassword(currentPassword: String, newPassword: String) = Unit
    }
}
