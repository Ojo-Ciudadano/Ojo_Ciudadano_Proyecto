package cl.uct.ojociudadano.integration

import cl.uct.ojociudadano.data.remote.RetrofitClient
import cl.uct.ojociudadano.data.remote.error.ApiException
import cl.uct.ojociudadano.data.repository.RemoteProfileRepository
import cl.uct.ojociudadano.data.session.DefaultSessionManager
import cl.uct.ojociudadano.data.session.SessionExpirationEvents
import cl.uct.ojociudadano.data.session.SessionState
import cl.uct.ojociudadano.data.session.TestSessionStorage
import cl.uct.ojociudadano.data.session.testSession
import cl.uct.ojociudadano.ui.profile.PasswordChangeStatus
import cl.uct.ojociudadano.ui.profile.toPasswordChangeStatus
import com.google.gson.JsonParser
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.runBlocking
import kotlinx.coroutines.withTimeout
import okhttp3.mockwebserver.MockResponse
import okhttp3.mockwebserver.MockWebServer
import java.util.concurrent.TimeUnit
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Test

class AuthenticatedPasswordChangeFlowTest {
    @Test fun `sends authenticated PATCH with only the two contract fields`() {
        withRepository { repository, server, session, storage ->
            server.enqueue(response(200, """{"message":"Contraseña actualizada correctamente."}"""))

            repository.changePassword(" anterior ", "nueva123")

            val request = server.takeRequest(2, TimeUnit.SECONDS)!!
            assertEquals("PATCH", request.method)
            assertEquals("/api/v1/usuarios/me/password", request.path)
            assertEquals("Bearer ${session.currentToken()}", request.getHeader("Authorization"))
            assertEquals(
                JsonParser.parseString("""{"passwordActual":" anterior ","nuevaPassword":"nueva123"}"""),
                JsonParser.parseString(request.body.readUtf8())
            )
            assertNotNull(storage.session)
            assertEquals(1, server.requestCount)
        }
    }

    @Test fun `keeps the session on both kinds of bad request`() {
        withRepository { repository, server, session, storage ->
            val original = storage.session
            val cases = listOf(
                """{"statusCode":400,"error":"Bad Request","path":"/usuarios/me/password","message":"La contraseña actual es incorrecta."}""" to
                    PasswordChangeStatus.IncorrectCurrentPassword,
                """{"statusCode":400,"error":"Bad Request","message":["La nueva contraseña debe tener al menos 6 caracteres"]}""" to
                    PasswordChangeStatus.InvalidInput
            )
            for ((body, expected) in cases) {
                server.enqueue(response(400, body))
                val failure = runCatching { repository.changePassword("anterior", "nueva123") }
                    .exceptionOrNull() as ApiException.Http

                assertEquals(400, failure.statusCode)
                assertEquals(expected, failure.toPasswordChangeStatus())
                assertEquals(SessionState.Authenticated(requireNotNull(original)), session.state.value)
                assertEquals(original, storage.session)
                assertEquals(0, storage.clearCalls)
            }
        }
    }

    @Test fun `does not replay the patch when the server allows an immediate retry`() {
        withRepository { repository, server, _, _ ->
            server.enqueue(response(503, "{}").setHeader("Retry-After", "0"))
            server.enqueue(response(200, """{"message":"Contraseña actualizada correctamente."}"""))

            val failure = runCatching { repository.changePassword("anterior", "nueva123") }
                .exceptionOrNull() as ApiException.Http

            assertEquals(503, failure.statusCode)
            assertEquals(1, server.requestCount)
        }
    }

    @Test fun `unauthorized uses the global session expiration events`() {
        withRepository { repository, server, session, storage ->
            server.enqueue(response(401, """{"statusCode":401,"message":"Unauthorized"}"""))

            val failure = runCatching { repository.changePassword("anterior", "nueva123") }
                .exceptionOrNull() as ApiException.Http

            assertEquals(401, failure.statusCode)
            assertEquals(PasswordChangeStatus.Idle, failure.toPasswordChangeStatus())
            withTimeout(3_000) { session.state.first { it is SessionState.Expired } }
            assertNull(storage.session)
            assertEquals(1, storage.clearCalls)
        }
    }

    private fun withRepository(
        test: suspend (RemoteProfileRepository, MockWebServer, DefaultSessionManager, TestSessionStorage) -> Unit
    ) {
        MockWebServer().use { server ->
            runBlocking {
                val storage = TestSessionStorage(testSession())
                val session = DefaultSessionManager(storage, Dispatchers.Unconfined)
                session.restore()
                val eventsJob = Job(coroutineContext[Job])
                SessionExpirationEvents.observeIn(CoroutineScope(coroutineContext + eventsJob), session)
                try {
                    val api = RetrofitClient.createApiService(server.url("/").toString(), session)
                    test(RemoteProfileRepository(api, session), server, session, storage)
                } finally {
                    eventsJob.cancel()
                }
            }
        }
    }

    private fun response(code: Int, body: String) = MockResponse()
        .setResponseCode(code)
        .setHeader("Content-Type", "application/json")
        .setBody(body)
}
