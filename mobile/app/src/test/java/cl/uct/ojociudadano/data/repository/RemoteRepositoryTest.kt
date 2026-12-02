package cl.uct.ojociudadano.data.repository

import okhttp3.MultipartBody
import cl.uct.ojociudadano.data.remote.dto.AvatarUploadResponseDto
import cl.uct.ojociudadano.data.model.CreateIncidentInput
import cl.uct.ojociudadano.data.model.CreateIncidentLocationInput
import cl.uct.ojociudadano.data.media.CompressedEvidence
import cl.uct.ojociudadano.data.media.EvidenceImageCompressor
import cl.uct.ojociudadano.data.model.EvidenceUploadConstraints
import cl.uct.ojociudadano.data.model.IncidentFilters
import cl.uct.ojociudadano.data.model.Notification
import cl.uct.ojociudadano.data.remote.ApiService
import cl.uct.ojociudadano.data.remote.dto.UpdatePasswordRequestDto
import cl.uct.ojociudadano.data.remote.dto.UpdateProfileRequestDto
import cl.uct.ojociudadano.data.remote.dto.UpdatePasswordResponseDto
import cl.uct.ojociudadano.data.remote.dto.CategoryDto
import cl.uct.ojociudadano.data.remote.dto.CreateIncidentRequestDto
import cl.uct.ojociudadano.data.remote.dto.EvidenceDto
import cl.uct.ojociudadano.data.remote.dto.IncidentDto
import cl.uct.ojociudadano.data.remote.dto.IncidentLocationDto
import cl.uct.ojociudadano.data.remote.dto.IncidentStatusDto
import cl.uct.ojociudadano.data.remote.dto.AuthUserDto
import cl.uct.ojociudadano.data.remote.dto.LoginRequestDto
import cl.uct.ojociudadano.data.remote.dto.LoginResponseDto
import cl.uct.ojociudadano.data.remote.dto.NotificationDto
import cl.uct.ojociudadano.data.session.TokenSnapshot
import cl.uct.ojociudadano.data.session.testSession
import cl.uct.ojociudadano.data.session.testSessionManager
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.launch
import kotlinx.coroutines.test.runTest
import java.io.File
import kotlinx.coroutines.test.runCurrent
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.ResponseBody
import okhttp3.ResponseBody.Companion.toResponseBody
import retrofit2.Response
import retrofit2.HttpException
import cl.uct.ojociudadano.data.remote.dto.*
import cl.uct.ojociudadano.data.remote.error.ApiException
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import okio.Buffer
import org.junit.Test
import cl.uct.ojociudadano.data.remote.dto.RegisterRequestDto
import cl.uct.ojociudadano.data.remote.dto.RegisterResponseDto

class RemoteRepositoryTest {

    @Test
    fun `login forwards credentials and maps the authenticated session`() = runTest {
        val apiService = FakeApiService()
        val repository = RemoteAuthRepository(apiService)

        val session = repository.login(
            email = "usuario@example.invalid",
            password = "password-not-stored"
        )

        assertEquals("usuario@example.invalid", apiService.lastLoginRequest?.email)
        assertEquals("password-not-stored", apiService.lastLoginRequest?.password)
        assertEquals("jwt-value", session.accessToken)
        assertEquals("Administrador", session.name)
        assertEquals(listOf("CIUDADANO"), session.roles)
    }

    @Test
    fun `getIncidents without user forwards null filter and maps response`() = runTest {
        val apiService = FakeApiService(
            incidents = listOf(sampleIncidentDto())
        )
        val repository = RemoteIncidentRepository(apiService, testSessionManager())

        val incidents = repository.getIncidents(IncidentFilters())

        assertNull(apiService.lastReporterUserId)
        assertEquals(1, incidents.size)
        assertEquals("Poste caído", incidents.single().title)
        assertEquals("Alumbrado público", incidents.single().category.name)
        assertEquals("Nuevo", incidents.single().status.name)
        assertEquals("Temuco", incidents.single().location.commune)

        val evidence = incidents.single().evidences.single()
        assertEquals("evidencia-1", evidence.id)
        assertEquals(incidents.single().id, evidence.incidentId)
        assertEquals("image/jpeg", evidence.mimeType)
        assertEquals(2048L, evidence.size)
        assertEquals("/evidencias/evidencia-1/archivo", evidence.fileUrl)
    }

    @Test
    fun `getIncidents forwards selected filters and omits unselected criteria`() = runTest {
        val apiService = FakeApiService(incidents = listOf(sampleIncidentDto()))
        val repository = RemoteIncidentRepository(apiService, testSessionManager())

        repository.getIncidents(IncidentFilters(estadoId = "estado-1", categoriaId = "cat-1", comuna = "Temuco"))

        assertNull(apiService.lastReporterUserId)
        assertEquals("estado-1", apiService.lastEstadoId)
        assertEquals("cat-1", apiService.lastCategoriaId)
        assertEquals("Temuco", apiService.lastComuna)
    }

    @Test
    fun `getIncidents with empty filters sends null criteria`() = runTest {
        val apiService = FakeApiService(incidents = listOf(sampleIncidentDto()))
        val repository = RemoteIncidentRepository(apiService, testSessionManager())

        repository.getIncidents(IncidentFilters())

        assertNull(apiService.lastReporterUserId)
        assertNull(apiService.lastEstadoId)
        assertNull(apiService.lastCategoriaId)
        assertNull(apiService.lastComuna)
    }

    @Test
    fun `getCurrentUserIncidents uses session identity`() = runTest {
        val apiService = FakeApiService()
        val repository = RemoteIncidentRepository(apiService, testSessionManager())
        val userId = testSession().userId

        repository.getCurrentUserIncidents()

        assertEquals(userId, apiService.lastReporterUserId)
    }

    @Test
    fun `own incident results exclude other users even when server ignores filter`() = runTest {
        val mine = sampleIncidentDto().copy(usuarioReportaId = testSession().userId)
        val other = mine.copy(id = "other", usuarioReportaId = "another-user")
        val api = FakeApiService(incidents = listOf(mine, other))
        val repository = RemoteIncidentRepository(api, testSessionManager())
        assertEquals(listOf(mine.id), repository.getCurrentUserIncidents().map { it.id })
        assertEquals(2, repository.getIncidents(IncidentFilters()).size)
    }

    @Test
    fun `getIncidentById forwards id and maps response`() = runTest {
        val apiService = FakeApiService(
            incident = sampleIncidentDto()
        )
        val repository = RemoteIncidentRepository(apiService, testSessionManager())

        val incident = repository.getIncidentById(
            "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa"
        )

        assertEquals(
            "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",
            apiService.lastIncidentId
        )
        assertEquals("Poste caído", incident.title)
        assertEquals(-38.7359, incident.location.latitude, 0.0)
        assertEquals("evidencia-1", incident.evidences.single().id)
    }

    @Test
    fun `createIncident maps input to request and response to domain`() = runTest {
        val apiService = FakeApiService(
            incident = sampleIncidentDto()
        )
        val repository = RemoteIncidentRepository(apiService, testSessionManager())

        val input = CreateIncidentInput(
            title = "Poste caído",
            description = "Poste bloqueando parcialmente la calle",
            categoryId = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb",
            location = CreateIncidentLocationInput(
                latitude = -38.7359,
                longitude = -72.5904,
                referenceAddress = "Frente a la plaza",
                commune = "Temuco",
                region = "La Araucanía",
                sector = "Centro"
            )
        )

        val incident = repository.createIncident(input)

        val request = requireNotNull(apiService.lastCreateRequest)

        assertEquals("Poste caído", request.titulo)
        assertEquals(
            "Poste bloqueando parcialmente la calle",
            request.descripcion
        )
        assertEquals(
            "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb",
            request.categoriaId
        )
        assertEquals(
            testSession().userId,
            request.usuarioReportaId
        )

        assertEquals(-38.7359, request.ubicacion.latitud, 0.0)
        assertEquals(-72.5904, request.ubicacion.longitud, 0.0)
        assertEquals("Frente a la plaza", request.ubicacion.direccionReferencia)
        assertEquals("Temuco", request.ubicacion.comuna)
        assertEquals("La Araucanía", request.ubicacion.region)
        assertEquals("Centro", request.ubicacion.sector)

        assertEquals("Poste caído", incident.title)
        assertEquals("Nuevo", incident.status.name)
    }

    @Test
    fun `getCategories maps API response to domain models`() = runTest {
        val apiService = FakeApiService(
            categories = listOf(
                sampleCategoryDto()
            )
        )
        val repository = RemoteCategoryRepository(apiService)

        val categories = repository.getCategories()

        assertEquals(1, categories.size)

        val category = categories.single()

        assertEquals(
            "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb",
            category.id
        )
        assertEquals("Alumbrado público", category.name)
        assertEquals(2, category.basePriority)
        assertEquals(false, category.isCriticalEmergency)
        assertNull(category.officialContactChannel)
    }

    @Test
    fun `updatePriority forwards level and session token and maps confirmed incident`() = runTest {
        val apiService = FakeApiService()
        val manager = testSessionManager()
        manager.establish(testSession().copy(roles = listOf("ADMIN")))
        val repository = RemoteIncidentRepository(apiService, manager)

        val updated = repository.updatePriority(sampleIncidentDto().id, 4)

        assertEquals(4, apiService.lastPriorityRequest?.nivelPrioridad)
        assertEquals(testSession().accessToken, apiService.lastPrioritySession?.value)
        assertEquals(4, updated.priorityLevel)
    }

    @Test
    fun `getProfile forwards session token and maps the me contract`() = runTest {
        val apiService = FakeApiService()
        val repository = RemoteProfileRepository(apiService, testSessionManager())

        val profile = repository.getProfile()

        assertEquals(testSession().accessToken, apiService.lastProfileSession?.value)
        assertEquals("a0000000-0000-4000-8000-000000000001", profile.id)
        assertEquals("Ciudadano de Prueba", profile.name)
        assertEquals("ciudadano@example.invalid", profile.email)
        assertEquals("+56911111111", profile.phone)
        assertEquals("2026-10-01T00:00:00.000Z", profile.registeredAt)
        assertEquals(listOf("CIUDADANO"), profile.roles)
    }

    @Test
    fun `getNotifications forwards session token and maps response`() = runTest {
        val apiService = FakeApiService(
            notifications = listOf(sampleNotificationDto())
        )
        val repository = RemoteNotificationRepository(apiService, testSessionManager(), backgroundScope)

        val notifications = repository.refresh()

        assertEquals(testSession().accessToken, apiService.lastNotificationsSession?.value)
        assertEquals(1, notifications.size)

        val notification = notifications.single()
        assertEquals("aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa", notification.id)
        assertEquals("a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11", notification.userId)
        assertEquals("bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb", notification.incidentId)
        assertEquals("Su incidente cambió de estado", notification.message)
        assertEquals(false, notification.isRead)
        assertEquals("2026-09-24T01:00:00.000Z", notification.createdAt)
    }

    @Test
    fun `getNotifications maps empty response to empty list`() = runTest {
        val apiService = FakeApiService(notifications = emptyList())
        val repository = RemoteNotificationRepository(apiService, testSessionManager(), backgroundScope)

        val notifications = repository.refresh()

        assertEquals(emptyList<Notification>(), notifications)
    }

    @Test
    fun `markAsRead forwards the id and token and updates the unread count`() = runTest {
        val apiService = FakeApiService(notifications = listOf(sampleNotificationDto()))
        val repository = RemoteNotificationRepository(apiService, testSessionManager(), backgroundScope)
        repository.refresh()
        assertEquals(1, repository.unreadCount.value)

        repository.markAsRead("aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa")

        assertEquals("aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa", apiService.lastMarkReadId)
        assertEquals(testSession().accessToken, apiService.lastMarkReadSession?.value)
        assertTrue(repository.notifications.value.single().isRead)
        assertEquals(0, repository.unreadCount.value)
    }

    @Test
    fun `markAsRead keeps the notification unread when the backend rejects it`() = runTest {
        val apiService = FakeApiService(notifications = listOf(sampleNotificationDto()))
            .apply { markReadStatus = 404 }
        val repository = RemoteNotificationRepository(apiService, testSessionManager(), backgroundScope)
        repository.refresh()

        val failure = runCatching {
            repository.markAsRead("aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa")
        }.exceptionOrNull()

        assertTrue(failure is ApiException.Http)
        assertFalse(repository.notifications.value.single().isRead)
        assertEquals(1, repository.unreadCount.value)
    }

    @Test
    fun `markAllAsRead uses the bulk endpoint and publishes every row as read`() = runTest {
        val second = sampleNotificationDto().copy(id = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb")
        val apiService = FakeApiService(notifications = listOf(sampleNotificationDto(), second))
        val repository = RemoteNotificationRepository(apiService, testSessionManager(), backgroundScope)
        repository.refresh()

        val marked = repository.markAllAsRead()

        assertEquals(1, apiService.markAllCalls)
        assertEquals(testSession().accessToken, apiService.lastMarkAllSession?.value)
        assertEquals(2, marked)
        assertTrue(repository.notifications.value.all { it.isRead })
        assertEquals(0, repository.unreadCount.value)
    }

    @Test
    fun `markAllAsRead does not mutate the list when the backend rejects the bulk call`() = runTest {
        val apiService = FakeApiService(notifications = listOf(sampleNotificationDto()))
            .apply { markAllStatus = 500 }
        val repository = RemoteNotificationRepository(apiService, testSessionManager(), backgroundScope)
        repository.refresh()

        val failure = runCatching { repository.markAllAsRead() }.exceptionOrNull()

        assertTrue(failure is ApiException.Http)
        assertFalse(repository.notifications.value.single().isRead)
        assertEquals(1, repository.unreadCount.value)
    }

    @Test
    fun `a stale refresh cannot revert a confirmed read`() = runTest {
        val gate = CompletableDeferred<Unit>()
        val apiService = FakeApiService(notifications = listOf(sampleNotificationDto()))
            .apply { refreshGate = gate }
        val repository = RemoteNotificationRepository(apiService, testSessionManager(), backgroundScope)

        // El refresco retiene el lock; el marcado debe esperar y publicar después.
        val refreshJob = launch { repository.refresh() }
        runCurrent()
        val markJob = launch { repository.markAsRead("aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa") }
        runCurrent()

        gate.complete(Unit)
        refreshJob.join()
        markJob.join()

        assertTrue(repository.notifications.value.single().isRead)
        assertEquals(0, repository.unreadCount.value)
    }

    @Test
    fun `markAllAsRead does not deadlock with an in-flight refresh`() = runTest {
        val gate = CompletableDeferred<Unit>()
        val second = sampleNotificationDto().copy(id = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb")
        val apiService = FakeApiService(notifications = listOf(sampleNotificationDto(), second))
            .apply { refreshGate = gate }
        val repository = RemoteNotificationRepository(apiService, testSessionManager(), backgroundScope)

        val refreshJob = launch { repository.refresh() }
        runCurrent()
        var marked = 0
        val markAllJob = launch { marked = repository.markAllAsRead() }

        gate.complete(Unit)
        refreshJob.join()
        markAllJob.join()

        assertEquals(2, marked)
        assertTrue(repository.notifications.value.all { it.isRead })
        assertEquals(0, repository.unreadCount.value)
    }

    @OptIn(kotlinx.coroutines.ExperimentalCoroutinesApi::class)
    @Test
    fun `closing the session clears the published notifications`() = runTest {
        val sessionManager = testSessionManager()
        val apiService = FakeApiService(notifications = listOf(sampleNotificationDto()))
        val repository = RemoteNotificationRepository(apiService, sessionManager, backgroundScope)
        repository.refresh()
        assertEquals(1, repository.notifications.value.size)

        sessionManager.logout()
        runCurrent()

        assertTrue(repository.notifications.value.isEmpty())
        assertEquals(0, repository.unreadCount.value)
    }

    @Test
    fun `uploadEvidence sends the archivo field with a valid filename and mime type`() = runTest {
        val apiService = FakeApiService()
        val repository = RemoteIncidentRepository(apiService, testSessionManager())
        val incidentId = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa"
        val file = File.createTempFile("evidencia", ".jpg").apply {
            writeBytes(byteArrayOf(1, 2, 3, 4))
        }

        try {
            val evidence = repository.uploadEvidence(incidentId, file, "image/jpeg")

            val part = requireNotNull(apiService.lastUploadPart) { "El archivo no se envió" }
            val disposition = requireNotNull(part.headers?.get("Content-Disposition"))
            assertTrue(
                "El campo multipart debe llamarse archivo: $disposition",
                disposition.contains("name=\"archivo\"")
            )
            assertTrue(
                "El nombre de archivo debe conservar la extensión: $disposition",
                disposition.contains("filename=\"${file.name}\"")
            )
            assertEquals("image/jpeg", part.body.contentType().toString())
            assertEquals(incidentId, apiService.lastUploadIncidentId)
            assertEquals(testSession().accessToken, apiService.lastUploadSession?.value)
            assertEquals("evidencia-1", evidence.id)
        } finally {
            file.delete()
        }
    }

    @Test
    fun `uploadEvidence sends the compressed copy and deletes the temporary file`() = runTest {
        val apiService = FakeApiService()
        val compressed = File.createTempFile("evidence_upload_", ".jpg").apply {
            writeBytes(byteArrayOf(9, 9))
        }
        val compressor = object : EvidenceImageCompressor {
            override suspend fun compress(file: File, mimeType: String): CompressedEvidence {
                assertEquals("image/jpeg", mimeType)
                return CompressedEvidence(compressed, "image/jpeg", isTemporary = true)
            }
        }
        val repository = RemoteIncidentRepository(apiService, testSessionManager(), compressor)
        val original = File.createTempFile("evidencia", ".jpg").apply {
            writeBytes(ByteArray(2_048))
        }

        try {
            repository.uploadEvidence("aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa", original, "image/jpeg")

            assertEquals(2, requireNotNull(apiService.lastUploadBytes).size)
            assertFalse("El archivo temporal debe eliminarse", compressed.exists())
        } finally {
            original.delete()
            compressed.delete()
        }
    }

    @Test
    fun `local compression IO failure is a confirmed preparation error and sends no HTTP request`() = runTest {
        val apiService = FakeApiService()
        val compressor = object : EvidenceImageCompressor {
            override suspend fun compress(file: File, mimeType: String): CompressedEvidence {
                throw java.io.IOException("cache unavailable")
            }
        }
        val repository = RemoteIncidentRepository(apiService, testSessionManager(), compressor)
        val source = File.createTempFile("local-evidence", ".jpg").apply { writeBytes(byteArrayOf(1, 2)) }
        try {
            val failure = runCatching {
                repository.uploadEvidence("aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa", source, "image/jpeg")
            }.exceptionOrNull()
            assertTrue(failure is cl.uct.ojociudadano.data.media.EvidenceImageException)
            assertTrue(failure is IllegalArgumentException)
            assertTrue(failure?.cause is java.io.IOException)
            assertNull(apiService.lastUploadPart)
            assertTrue(source.exists())
        } finally {
            source.delete()
        }
    }

    @Test
    fun `uploadEvidence rejects an oversized source before compressing`() = runTest {
        val apiService = FakeApiService()
        var compressed = false
        val compressor = object : EvidenceImageCompressor {
            override suspend fun compress(file: File, mimeType: String): CompressedEvidence {
                compressed = true
                return CompressedEvidence(file, mimeType, isTemporary = false)
            }
        }
        val repository = RemoteIncidentRepository(apiService, testSessionManager(), compressor)
        val file = File.createTempFile("evidencia", ".jpg")
        file.writeBytes(ByteArray(0))
        java.io.RandomAccessFile(file, "rw").use { it.setLength(EvidenceUploadConstraints.MAX_SOURCE_FILE_SIZE_BYTES + 1) }

        try {
            val failure = runCatching {
                repository.uploadEvidence("aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa", file, "image/jpeg")
            }.exceptionOrNull()

            assertTrue(failure is IllegalArgumentException)
            assertFalse("No debe comprimirse un archivo rechazado", compressed)
            assertNull(apiService.lastUploadPart)
        } finally {
            file.delete()
        }
    }

    private class FakeApiService(
        private val incidents: List<IncidentDto> = emptyList(),
        private val incident: IncidentDto = sampleIncidentDto(),
        private val categories: List<CategoryDto> = emptyList(),
        private val notifications: List<NotificationDto> = emptyList(),
        private val loginResponse: LoginResponseDto = sampleLoginResponse()
    ) : ApiService {
        override suspend fun downloadMyAvatar(expectedSession: TokenSnapshot): ResponseBody = error("Unused")

        override suspend fun uploadMyAvatar(
            avatar: MultipartBody.Part,
            expectedSession: TokenSnapshot
        ): AvatarUploadResponseDto = throw UnsupportedOperationException()

        override suspend fun updateIncidentStatus(incidentId: String, request: cl.uct.ojociudadano.data.remote.dto.UpdateIncidentStatusRequestDto, expectedSession: cl.uct.ojociudadano.data.session.TokenSnapshot?): cl.uct.ojociudadano.data.remote.dto.IncidentDto = error("Unused")

        override suspend fun register(request: RegisterRequestDto): RegisterResponseDto =
            error("Registration is not used by this test")

        var lastLoginRequest: LoginRequestDto? = null
            private set

        override suspend fun login(request: LoginRequestDto): LoginResponseDto {
            lastLoginRequest = request
            return loginResponse
        }

        var lastUploadIncidentId: String? = null
            private set

        var lastUploadPart: okhttp3.MultipartBody.Part? = null
            private set

        var lastUploadSession: TokenSnapshot? = null
            private set

        var lastUploadBytes: ByteArray? = null
            private set

        override suspend fun uploadEvidence(
            incidenteId: String,
            archivo: okhttp3.MultipartBody.Part,
            expectedSession: TokenSnapshot?
        ): EvidenceDto {
            lastUploadIncidentId = incidenteId
            lastUploadPart = archivo
            lastUploadSession = expectedSession
            lastUploadBytes = Buffer().also { buffer -> archivo.body.writeTo(buffer) }.readByteArray()
            return EvidenceDto(
                id = "evidencia-1",
                incidenteId = incidenteId,
                tipoMime = "image/jpeg",
                tamanoArchivo = 4L,
                fechaCreacion = "2026-09-24T01:00:00.000Z",
                url = "/evidencias/evidencia-1/archivo"
            )
        }

        override suspend fun getEvidencesByIncident(incidenteId: String, expectedSession: TokenSnapshot?): List<cl.uct.ojociudadano.data.remote.dto.EvidenceDto> {
            return emptyList()
        }

        override suspend fun getEvidenceById(id: String, expectedSession: TokenSnapshot?): cl.uct.ojociudadano.data.remote.dto.EvidenceDto {
            throw NotImplementedError("No implementado para esta prueba")
        }

        override suspend fun downloadEvidenceFile(id: String, expectedSession: TokenSnapshot?): ResponseBody {
            throw NotImplementedError("No implementado para esta prueba")
        }

        var lastReporterUserId: String? = null
            private set

        var lastEstadoId: String? = null
            private set

        var lastCategoriaId: String? = null
            private set

        var lastComuna: String? = null
            private set

        var lastIncidentId: String? = null
            private set

        var lastProfileSession: TokenSnapshot? = null
            private set

        override suspend fun updateMyProfile(
            request: UpdateProfileRequestDto,
            expectedSession: TokenSnapshot
        ): UsuarioDto = sampleUsuarioDto()

        override suspend fun updateMyPassword(
            request: UpdatePasswordRequestDto,
            expectedSession: TokenSnapshot
        ): UpdatePasswordResponseDto = error("Unused")

        override suspend fun getMyProfile(expectedSession: TokenSnapshot?): UsuarioDto {
            lastProfileSession = expectedSession
            return sampleUsuarioDto()
        }

        var lastCreateRequest: CreateIncidentRequestDto? = null
            private set

        override suspend fun getIncidents(
            usuarioReportaId: String?,
            estadoId: String?,
            categoriaId: String?,
            comuna: String?,
            expectedSession: TokenSnapshot?
        ): List<IncidentDto> {
            lastReporterUserId = usuarioReportaId
            lastEstadoId = estadoId
            lastCategoriaId = categoriaId
            lastComuna = comuna
            return incidents
        }

        override suspend fun getIncidentById(
            id: String,
            expectedSession: TokenSnapshot?
        ): IncidentDto {
            lastIncidentId = id
            return incident
        }

        override suspend fun getCategories(): List<CategoryDto> {
            return categories
        }

        override suspend fun createIncident(
            request: CreateIncidentRequestDto,
            expectedSession: TokenSnapshot?
        ): IncidentDto {
            lastCreateRequest = request
            return incident
        }

        var lastNotificationsSession: TokenSnapshot? = null
            private set

        /** Permite retener un refresco para probar la serialización con el marcado. */
        var refreshGate: CompletableDeferred<Unit>? = null

        override suspend fun getNotifications(expectedSession: TokenSnapshot?): List<NotificationDto> {
            lastNotificationsSession = expectedSession
            refreshGate?.await()
            return notifications
        }

        var lastMarkReadId: String? = null
            private set
        var lastMarkReadSession: TokenSnapshot? = null
            private set
        var markReadStatus: Int? = null
        var failMarkReadIds: Set<String> = emptySet()

        var lastMarkAllSession: TokenSnapshot? = null
            private set
        var markAllCalls: Int = 0
            private set
        var markAllStatus: Int? = null
        var markAllResponse: MarcarTodasLeidasDto = MarcarTodasLeidasDto(
            marcadas = notifications.count { !it.leido }
        )

        override suspend fun markNotificationAsRead(
            id: String,
            expectedSession: TokenSnapshot?
        ): Response<Unit> {
            lastMarkReadId = id
            lastMarkReadSession = expectedSession
            val status = markReadStatus
            return when {
                status != null -> Response.error(
                    status,
                    "".toResponseBody("application/json".toMediaType())
                )
                id in failMarkReadIds -> Response.error(
                    500,
                    "".toResponseBody("application/json".toMediaType())
                )
                else -> Response.success(Unit)
            }
        }

        override suspend fun markAllNotificationsAsRead(
            expectedSession: TokenSnapshot?
        ): MarcarTodasLeidasDto {
            lastMarkAllSession = expectedSession
            markAllCalls++
            markAllStatus?.let { status ->
                throw HttpException(
                    Response.error<MarcarTodasLeidasDto>(
                        status,
                        "".toResponseBody("application/json".toMediaType())
                    )
                )
            }
            return markAllResponse
        }

        override suspend fun getUsuarios(
            page: Int?,
            limit: Int?,
            rol: String?,
            expectedSession: TokenSnapshot?
        ): PaginatedResponseDto<UsuarioDto> {
            throw NotImplementedError()
        }

        override suspend fun updateUserRole(
            userId: String,
            request: UpdateUserRoleRequestDto,
            expectedSession: TokenSnapshot?
        ): UpdateUserRoleResponseDto = error("Unused")

        override suspend fun getIncidentHistory(
            incidentId: String,
            expectedSession: TokenSnapshot?
        ): List<HistorialEstadoDto> {
            throw NotImplementedError()
        }

        override suspend fun assignResponsible(
            incidentId: String,
            request: AssignResponsibleRequestDto,
            expectedSession: TokenSnapshot?
        ): AsignacionDto {
            throw NotImplementedError()
        }

        var lastPriorityRequest: UpdatePriorityRequestDto? = null
            private set
        var lastPrioritySession: TokenSnapshot? = null
            private set

        override suspend fun updatePriority(
            incidentId: String,
            request: UpdatePriorityRequestDto,
            expectedSession: TokenSnapshot?
        ): IncidentDto {
            lastPriorityRequest = request
            lastPrioritySession = expectedSession
            return incident.copy(nivelPrioridad = request.nivelPrioridad)
        }
    }

    companion object {

        private fun sampleLoginResponse(): LoginResponseDto {
            return LoginResponseDto(
                access_token = "jwt-value",
                token_type = "Bearer",
                usuario = AuthUserDto(
                    id = "a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11",
                    nombre = "Administrador",
                    email = "usuario@example.invalid",
                    roles = listOf("CIUDADANO")
                )
            )
        }

        private fun sampleCategoryDto(): CategoryDto {
            return CategoryDto(
                id = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb",
                nombre = "Alumbrado público",
                descripcion = "Fallas de alumbrado",
                prioridadBase = 2,
                esEmergenciaCritica = false,
                canalOficialContacto = null
            )
        }

        private fun sampleUsuarioDto(): UsuarioDto {
            return UsuarioDto(
                id = "a0000000-0000-4000-8000-000000000001",
                nombre = "Ciudadano de Prueba",
                email = "ciudadano@example.invalid",
                telefono = "+56911111111",
                fechaRegistro = "2026-10-01T00:00:00.000Z",
                roles = listOf("CIUDADANO")
            )
        }

        private fun sampleNotificationDto(): NotificationDto {
            return NotificationDto(
                id = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",
                usuarioId = "a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11",
                incidenteId = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb",
                mensaje = "Su incidente cambió de estado",
                leido = false,
                fecha = "2026-09-24T01:00:00.000Z"
            )
        }

        private fun sampleIncidentDto(): IncidentDto {
            return IncidentDto(
                id = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",
                titulo = "Poste caído",
                descripcion = "Poste bloqueando parcialmente la calle",
                categoriaId = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb",
                estadoId = "cccccccc-cccc-cccc-cccc-cccccccccccc",
                ubicacionId = "dddddddd-dddd-dddd-dddd-dddddddddddd",
                usuarioReportaId = "a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11",
                nivelPrioridad = null,
                fechaCreacion = "2026-09-24T01:00:00.000Z",
                fechaActualizacion = "2026-09-24T01:00:00.000Z",
                categoria = sampleCategoryDto(),
                estado = IncidentStatusDto(
                    id = "cccccccc-cccc-cccc-cccc-cccccccccccc",
                    nombre = "Nuevo",
                    orden = 1
                ),
                ubicacion = IncidentLocationDto(
                    id = "dddddddd-dddd-dddd-dddd-dddddddddddd",
                    latitud = -38.7359,
                    longitud = -72.5904,
                    direccionReferencia = "Frente a la plaza",
                    comuna = "Temuco",
                    region = "La Araucanía",
                    sector = "Centro"
                ),
                evidencias = listOf(
                    EvidenceDto(
                        id = "evidencia-1",
                        incidenteId = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",
                        tipoMime = "image/jpeg",
                        tamanoArchivo = 2048L,
                        fechaCreacion = "2026-09-24T01:00:00.000Z",
                        url = "/evidencias/evidencia-1/archivo"
                    )
                )
            )
        }
    }
}
