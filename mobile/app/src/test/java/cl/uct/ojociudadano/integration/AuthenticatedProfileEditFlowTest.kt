package cl.uct.ojociudadano.integration

import cl.uct.ojociudadano.data.remote.RetrofitClient
import cl.uct.ojociudadano.data.remote.error.ApiException
import cl.uct.ojociudadano.data.repository.RemoteProfileRepository
import cl.uct.ojociudadano.data.session.DefaultSessionManager
import cl.uct.ojociudadano.data.session.SessionRequiredException
import cl.uct.ojociudadano.data.session.SessionState
import cl.uct.ojociudadano.data.session.TestSessionStorage
import cl.uct.ojociudadano.data.session.requireIdentity
import cl.uct.ojociudadano.data.session.testSession
import com.google.gson.JsonParser
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.async
import kotlinx.coroutines.test.runTest
import okhttp3.mockwebserver.Dispatcher
import okhttp3.mockwebserver.MockResponse
import okhttp3.mockwebserver.MockWebServer
import okhttp3.mockwebserver.RecordedRequest
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test

class AuthenticatedProfileEditFlowTest {
    private val server = MockWebServer()
    private val user = testSession().copy(phone = "+56911111111")
    private val storage = TestSessionStorage(user)
    private val manager = DefaultSessionManager(storage, Dispatchers.Unconfined)
    private lateinit var repository: RemoteProfileRepository

    @Before fun start() {
        server.start()
        val api = RetrofitClient.createApiService(
            server.url("/").toString(), manager, manager::invalidateIfCurrent
        )
        repository = RemoteProfileRepository(api, manager)
    }

    @After fun stop() { server.shutdown() }

    @Test fun `avatar uses the existing authenticated endpoint and rejects another user identity`() = runTest {
        manager.restore()
        server.enqueue(MockResponse().setHeader("Content-Type", "image/png").setBody("image bytes"))
        repository.downloadAvatar(user.userId).use { assertEquals("image bytes", it.string()) }
        val request = server.takeRequest()
        assertEquals("/api/v1/usuarios/me/avatar", request.path)
        assertTrue(request.getHeader("Authorization") == "Bearer ${user.accessToken}")
        val error = runCatching { repository.downloadAvatar("another-user") }.exceptionOrNull()
        assertTrue(error is SessionRequiredException)
        assertEquals(1, server.requestCount)
    }

    @Test fun `sends only changed fields and synchronizes the confirmed profile without replacing the session`() = runTest {
        manager.restore()
        val identity = manager.requireIdentity()
        val cases = listOf(
            EditCase("Nombre solicitado", null, """{"nombre":"Nombre solicitado"}""", "Nombre confirmado", user.phone),
            EditCase(null, "+56922222222", """{"telefono":"+56922222222"}""", "Nombre confirmado", "+56922222222"),
            EditCase("Otro nombre", "+56933333333", """{"nombre":"Otro nombre","telefono":"+56933333333"}""",
                "Otro nombre", "+56933333333"),
            EditCase(null, "", """{"telefono":""}""", "Otro nombre", null)
        )
        for (case in cases) {
            server.enqueue(profileResponse(case.confirmedName, case.confirmedPhone))

            val profile = repository.updateProfile(identity, case.name, case.phone)

            val request = checkNotNull(server.takeRequest(3, TimeUnit.SECONDS))
            assertEquals("PATCH", request.method)
            assertEquals("/api/v1/usuarios/me", request.path)
            assertTrue(request.getHeader("Authorization") == "Bearer ${user.accessToken}")
            assertEquals(JsonParser.parseString(case.json), JsonParser.parseString(request.body.readUtf8()))
            assertEquals(case.confirmedName, profile.name)
            assertEquals(case.confirmedPhone, profile.phone)
            val expected = user.copy(name = case.confirmedName, phone = case.confirmedPhone)
            assertTrue(storage.session == expected)
            assertTrue(manager.state.value == SessionState.Authenticated(expected))
            assertTrue(manager.requireIdentity() == identity)
        }
    }

    @Test fun `400 preserves confirmed session and 401 invalidates it through the interceptor`() = runTest {
        manager.restore()
        val identity = manager.requireIdentity()
        for (status in listOf(400, 401)) {
            server.enqueue(MockResponse().setResponseCode(status).setBody("""{"message":"Error"}"""))
            val error = runCatching { repository.updateProfile(identity, "Cambio", null) }.exceptionOrNull()
            assertEquals(status, (error as ApiException.Http).statusCode)
            if (status == 400) {
                assertTrue(storage.session == user)
                assertTrue(manager.requireIdentity() == identity)
            }
        }
        assertTrue(manager.state.value is SessionState.Expired)
        assertNull(storage.session)
    }

    @Test fun `late success cannot overwrite a replacement session`() = runTest {
        manager.restore()
        val initial = manager.requireIdentity()
        val release = CountDownLatch(1)
        server.dispatcher = object : Dispatcher() {
            override fun dispatch(request: RecordedRequest): MockResponse {
                check(release.await(5, TimeUnit.SECONDS))
                return profileResponse("Confirmación anterior", null)
            }
        }
        val pending = async(Dispatchers.IO) {
            runCatching { repository.updateProfile(initial, "Cambio pendiente", null) }.exceptionOrNull()
        }
        val other = testSession("b0000000-0000-4000-8000-000000000002")
        try {
            checkNotNull(server.takeRequest(3, TimeUnit.SECONDS))
            manager.establish(other)
        } finally {
            release.countDown()
        }
        assertTrue(pending.await() is SessionRequiredException)
        assertTrue(storage.session == other)
        assertTrue(manager.state.value == SessionState.Authenticated(other))
    }

    private fun profileResponse(name: String, phone: String?) = MockResponse()
        .setResponseCode(200)
        .setHeader("Content-Type", "application/json")
        .setBody("""{
            "id":"${user.userId}","nombre":"$name","email":"${user.email}",
            "telefono":${phone?.let { "\"$it\"" } ?: "null"},"avatar":null,
            "fechaRegistro":"2026-10-01T00:00:00.000Z","roles":["CIUDADANO"]
        }""")

    private data class EditCase(
        val name: String?,
        val phone: String?,
        val json: String,
        val confirmedName: String,
        val confirmedPhone: String?
    )
}
