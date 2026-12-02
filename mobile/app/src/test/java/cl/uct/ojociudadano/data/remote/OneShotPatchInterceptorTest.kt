package cl.uct.ojociudadano.data.remote

import java.util.concurrent.TimeUnit
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import okhttp3.mockwebserver.MockResponse
import okhttp3.mockwebserver.MockWebServer
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class OneShotPatchInterceptorTest {
    @Test fun `uncertain patch writes are not automatically repeated on retryable 503`() {
        for (path in listOf("usuarios/me", "usuarios/me/password", "usuarios/user-id/rol",
            "incidentes/incident-id/estado", "incidentes/incident-id/asignacion",
            "incidentes/incident-id/prioridad", "notificaciones/id/leida", "notificaciones/leidas")) {
            MockWebServer().use { server ->
                server.enqueue(MockResponse().setResponseCode(503).setHeader("Retry-After", "0"))
                server.enqueue(MockResponse().setResponseCode(200).setBody("{}"))
                val client = OkHttpClient.Builder().addInterceptor(OneShotPatchInterceptor()).build()
                val request = Request.Builder().url(server.url("/api/v1/$path"))
                    .patch("{}".toRequestBody()).build()
                client.newCall(request).execute().use { response ->
                    assertEquals("$path must retain the uncertain response", 503, response.code)
                }
                assertEquals(1, server.requestCount)
                assertTrue(server.takeRequest(2, TimeUnit.SECONDS)?.method == "PATCH")
            }
        }
    }
}
