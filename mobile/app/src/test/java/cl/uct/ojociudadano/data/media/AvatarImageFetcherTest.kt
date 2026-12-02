package cl.uct.ojociudadano.data.media

import cl.uct.ojociudadano.data.session.requireIdentity
import cl.uct.ojociudadano.data.session.testSessionManager
import java.util.concurrent.TimeUnit
import kotlinx.coroutines.runBlocking
import okhttp3.HttpUrl.Companion.toHttpUrl
import okhttp3.mockwebserver.MockResponse
import okhttp3.mockwebserver.MockWebServer
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import retrofit2.HttpException

class AvatarImageFetcherTest {

    @Test fun acceptsOnlyTheAvatarRouteOnTheConfiguredOrigin() {
        val base = "https://gateway.example.invalid/".toHttpUrl()
        assertTrue(isGatewayAvatarReference(base, "/usuarios/me/avatar"))
        assertTrue(isGatewayAvatarReference(base, "/api/v1/usuarios/me/avatar"))
        assertTrue(isGatewayAvatarReference(base, "https://gateway.example.invalid/api/v1/usuarios/me/avatar"))
        assertFalse(isGatewayAvatarReference(base, "//other.example.invalid/usuarios/me/avatar"))
        assertFalse(isGatewayAvatarReference(base, "https://gateway.example.invalid:8443/usuarios/me/avatar"))
        assertFalse(isGatewayAvatarReference(base, "http://gateway.example.invalid/usuarios/me/avatar"))
        assertFalse(isGatewayAvatarReference(base, "/api/v1/usuarios/me"))
    }

    @Test fun requestsAvatarWithTheCurrentJwtAndNeverFollowsARedirect() = runBlocking {
        MockWebServer().use { gateway ->
            MockWebServer().use { otherOrigin ->
                gateway.enqueue(MockResponse().setBody("image").addHeader("Content-Type", "image/png"))
                gateway.enqueue(MockResponse().setResponseCode(302).addHeader("Location", otherOrigin.url("/")))
                val session = testSessionManager()
                val token = session.requireIdentity().token
                val api = createAvatarImageApi(gateway.url("/api/v1/").toString(), session)

                assertEquals("image", api.download(token).use { it.string() })
                val request = gateway.takeRequest(1, TimeUnit.SECONDS)!!
                assertEquals("/api/v1/usuarios/me/avatar", request.path)
                assertEquals("Bearer ${token.value}", request.getHeader("Authorization"))
                assertEquals("no-cache, no-store", request.getHeader("Cache-Control"))

                val failure = runCatching { api.download(token).close() }.exceptionOrNull()
                assertEquals(302, (failure as HttpException).code())
                assertNull(otherOrigin.takeRequest(200, TimeUnit.MILLISECONDS))
            }
        }
    }
}
