package cl.uct.ojociudadano.ui.profile

import cl.uct.ojociudadano.data.media.CompressedEvidence
import cl.uct.ojociudadano.data.media.EvidenceImageCompressor
import cl.uct.ojociudadano.data.media.EvidencePhotoFileStore
import cl.uct.ojociudadano.data.media.PendingPhotoCapture
import cl.uct.ojociudadano.data.model.IncidentPhotoEvidence
import cl.uct.ojociudadano.data.model.UserProfile
import cl.uct.ojociudadano.data.repository.ProfileRepository
import cl.uct.ojociudadano.data.session.SessionIdentity
import cl.uct.ojociudadano.data.session.requireIdentity
import cl.uct.ojociudadano.data.session.testSessionManager
import java.io.File
import java.io.RandomAccessFile
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.test.StandardTestDispatcher
import kotlinx.coroutines.test.resetMain
import kotlinx.coroutines.test.runCurrent
import kotlinx.coroutines.test.runTest
import kotlinx.coroutines.test.setMain
import kotlinx.coroutines.withTimeout
import org.junit.After
import org.junit.Assert.*
import org.junit.Before
import org.junit.Rule
import org.junit.Test
import org.junit.rules.TemporaryFolder

@OptIn(ExperimentalCoroutinesApi::class)
class ProfileAvatarPreparationTest {
    @get:Rule val files = TemporaryFolder()
    @Before fun setUp() { Dispatchers.setMain(StandardTestDispatcher()) }
    @After fun tearDown() { Dispatchers.resetMain() }

    @Test fun `optimizes a source above five MB before validation and adopts the backend reference`() = runTest {
        val source = files.newFile("original.jpg")
        RandomAccessFile(source, "rw").use { it.setLength(6L * 1024 * 1024) }
        val prepared = files.newFile("optimized.jpg").apply { writeBytes(byteArrayOf(1, 2, 3)) }
        var compressed = false
        val compressor = object : EvidenceImageCompressor {
            override suspend fun compress(file: File, mimeType: String): CompressedEvidence {
                assertEquals(source, file)
                assertEquals("image/jpeg", mimeType)
                assertTrue(file.length() > 5L * 1024 * 1024)
                compressed = true
                return CompressedEvidence(prepared, "image/jpeg", true)
            }
        }
        val manager = testSessionManager()
        val identity = manager.requireIdentity()
        val repository = AvatarRepository(identity.userId)
        val model = ProfileViewModel(repository, manager, Store(source), compressor)
        runCurrent()
        val token = model.startAvatarSelection()
        model.selectAvatar(token, "content://test/original")
        val preview = withTimeout(5_000) { model.avatarChange.first { it is ProfileAvatarChange.Preview } }
            as ProfileAvatarChange.Preview
        assertTrue(compressed)
        assertEquals(prepared, preview.file)
        assertFalse(source.exists())
        assertTrue(prepared.exists())
        model.confirmAvatar()
        model.confirmAvatar()
        runCurrent()
        assertEquals(1, repository.uploads)
        val saved = model.state.value as ProfileUiState.Success
        assertEquals(repository.confirmedReference, saved.profile.avatarUrl)
        assertTrue(saved.avatarSaved)
        assertEquals(1L, saved.avatarRevision)
        assertFalse(prepared.exists())
        // La consulta posterior es independiente y confirma el perfil de backend.
        model.load()
        runCurrent()
        assertEquals(repository.confirmedReference, (model.state.value as ProfileUiState.Success).profile.avatarUrl)
        assertEquals(1, repository.uploads)
        manager.logout()
    }

    private class AvatarRepository(id: String) : ProfileRepository {
        val confirmedReference = "/api/v1/usuarios/me/avatar"
        private var profile = UserProfile(id, "Prueba", "prueba@example.invalid", null, null, listOf("CIUDADANO"), null)
        var uploads = 0
        override suspend fun getProfile() = profile
        override suspend fun updateProfile(expectedIdentity: SessionIdentity, name: String?, phone: String?) = profile
        override suspend fun changePassword(currentPassword: String, newPassword: String) = Unit
        override suspend fun uploadAvatar(file: File, mimeType: String): String {
            uploads++
            assertTrue(file.length() <= 5L * 1024 * 1024)
            profile = profile.copy(avatarUrl = confirmedReference)
            return confirmedReference
        }
    }

    private class Store(private val source: File) : EvidencePhotoFileStore {
        override fun create(): PendingPhotoCapture = error("Unused")
        override fun complete(pending: PendingPhotoCapture): IncidentPhotoEvidence? = null
        override suspend fun import(contentUri: String) = IncidentPhotoEvidence(contentUri, source.name, "image/jpeg", source.length(), 0L)
        override fun exists(fileName: String) = File(source.parentFile, fileName).exists()
        override fun file(fileName: String): File? = File(source.parentFile, fileName).takeIf { it.exists() }
        override fun delete(fileName: String) { File(source.parentFile, fileName).delete() }
        override fun cleanupExpired(maxAgeMillis: Long) = 0
        override fun deleteAll() = 0
    }
}
