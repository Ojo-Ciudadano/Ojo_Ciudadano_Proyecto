package cl.uct.ojociudadano.integration

import cl.uct.ojociudadano.data.remote.RetrofitClient
import cl.uct.ojociudadano.data.remote.error.ApiException
import cl.uct.ojociudadano.data.repository.RemoteProfileRepository
import cl.uct.ojociudadano.data.session.requireIdentity
import cl.uct.ojociudadano.data.session.testSessionManager
import java.awt.image.BufferedImage
import java.util.concurrent.TimeUnit
import javax.imageio.ImageIO
import kotlinx.coroutines.runBlocking
import okhttp3.mockwebserver.MockResponse
import okhttp3.mockwebserver.MockWebServer
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.rules.TemporaryFolder

class AuthenticatedAvatarUploadFlowTest {
    @get:Rule val files = TemporaryFolder()

    @Test fun `incomplete avatar confirmation never reports a successful upload`() = runBlocking {
        val jpeg = files.newFile("avatar.jpg")
        check(ImageIO.write(BufferedImage(16, 16, BufferedImage.TYPE_INT_RGB), "JPEG", jpeg))
        val session = testSessionManager()
        val invalidResponses = listOf(
            "{}",
            """{"avatar":null,"tipoMime":"image/jpeg","tamanoArchivo":100}""",
            """{"avatar":"","tipoMime":"image/jpeg","tamanoArchivo":100}""",
            """{"avatar":"/usuarios/me/avatar","tamanoArchivo":100}""",
            """{"avatar":"/usuarios/me/avatar","tipoMime":"image/jpeg"}""",
            """{"avatar":"/usuarios/me/avatar","tipoMime":"text/html","tamanoArchivo":100}""",
            """{"avatar":"/usuarios/me/avatar","tipoMime":"image/jpeg","tamanoArchivo":5242881}"""
        )
        MockWebServer().use { server ->
            val repository = RemoteProfileRepository(
                RetrofitClient.createApiService(server.url("/").toString(), session), session
            )
            invalidResponses.forEachIndexed { index, json ->
                server.enqueue(MockResponse().setHeader("Content-Type", "application/json").setBody(json))
                val failure = runCatching { repository.uploadAvatar(jpeg, "image/jpeg") }.exceptionOrNull()
                assertTrue("Incomplete response must fail: $json", failure is ApiException.Unexpected)
                assertEquals(index + 1, server.requestCount)
            }
        }
    }

    @Test fun `the avatar stays saved when a separate profile reload fails`() = runBlocking {
        val jpeg = files.newFile("avatar.jpg")
        check(ImageIO.write(BufferedImage(16, 16, BufferedImage.TYPE_INT_RGB), "JPEG", jpeg))
        val session = testSessionManager()
        val identity = session.requireIdentity()
        MockWebServer().use { server ->
            server.enqueue(
                MockResponse().setResponseCode(200)
                    .setHeader("Content-Type", "application/json")
                    .setBody("""{"avatar":"/usuarios/me/avatar","tipoMime":"image/jpeg","tamanoArchivo":${jpeg.length()}}""")
            )
            server.enqueue(MockResponse().setResponseCode(503).setBody("""{"message":"Perfil no disponible"}"""))
            val api = RetrofitClient.createApiService(
                server.url("/").toString(), session, session::invalidateIfCurrent
            )
            val repository = RemoteProfileRepository(api, session)

            val avatarUrl = repository.uploadAvatar(jpeg, "image/jpeg")
            assertEquals("/usuarios/me/avatar", avatarUrl)

            val upload = checkNotNull(server.takeRequest(3, TimeUnit.SECONDS))
            assertEquals("POST", upload.method)
            assertEquals("/api/v1/usuarios/me/avatar", upload.path)
            assertTrue(upload.getHeader("Authorization") == "Bearer ${identity.token.value}")
            assertTrue(upload.getHeader("Content-Type").orEmpty().startsWith("multipart/form-data; boundary="))
            upload.body.readUtf8LineStrict() // Boundary.
            assertEquals(
                """Content-Disposition: form-data; name="avatar"; filename="avatar.jpg"""",
                upload.body.readUtf8LineStrict()
            )
            assertEquals("Content-Type: image/jpeg", upload.body.readUtf8LineStrict())
            assertEquals(1, server.requestCount)

            val reloadError = runCatching { repository.getProfile() }.exceptionOrNull() as ApiException.Http
            val reload = checkNotNull(server.takeRequest(3, TimeUnit.SECONDS))
            assertEquals("GET", reload.method)
            assertEquals("/api/v1/usuarios/me", reload.path)
            assertEquals(503, reloadError.statusCode)
            assertEquals(2, server.requestCount)
        }
    }
}
