package cl.uct.ojociudadano.data.remote

import java.io.IOException
import java.util.concurrent.TimeUnit
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import okhttp3.mockwebserver.MockResponse
import okhttp3.mockwebserver.MockWebServer
import okhttp3.mockwebserver.SocketPolicy
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class ImageUploadInterceptorTest {
    @Test fun `image uploads and incident creation cannot be replayed after losing the response`() {
        for (path in listOf("usuarios/me/avatar", "incidentes/incident-id/evidencias", "incidentes")) {
            MockWebServer().use { server ->
                server.enqueue(MockResponse().setSocketPolicy(SocketPolicy.DISCONNECT_AFTER_REQUEST))
                server.enqueue(MockResponse().setResponseCode(201).setBody("{}"))
                var observedOneShot = false
                val client = OkHttpClient.Builder()
                    .addInterceptor(ImageUploadInterceptor())
                    .addInterceptor { chain ->
                        observedOneShot = chain.request().body?.isOneShot() == true
                        chain.proceed(chain.request())
                    }.readTimeout(2, TimeUnit.SECONDS).build()
                val request = Request.Builder().url(server.url("/api/v1/$path"))
                    .post("test payload".toRequestBody()).build()
                val error = runCatching { client.newCall(request).execute().use { } }.exceptionOrNull()
                assertTrue("$path debe usar un cuerpo de un solo envío", observedOneShot)
                assertTrue(error is IOException)
                assertEquals(1, server.requestCount)
                assertEquals("POST", server.takeRequest(2, TimeUnit.SECONDS)?.method)
            }
        }
    }
}
