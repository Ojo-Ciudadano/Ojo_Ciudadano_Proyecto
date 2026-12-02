package cl.uct.ojociudadano.data.media

import cl.uct.ojociudadano.data.remote.RetrofitClient
import cl.uct.ojociudadano.data.session.SessionManager
import cl.uct.ojociudadano.data.session.SessionRequiredException
import cl.uct.ojociudadano.data.session.TokenSnapshot
import cl.uct.ojociudadano.data.session.requireIdentity
import coil3.ImageLoader
import coil3.decode.DataSource
import coil3.decode.ImageSource
import coil3.fetch.Fetcher
import coil3.fetch.SourceFetchResult
import coil3.request.Options
import java.io.IOException
import okhttp3.HttpUrl
import okhttp3.HttpUrl.Companion.toHttpUrl
import okhttp3.ResponseBody
import okio.FileSystem
import retrofit2.http.GET
import retrofit2.http.Headers
import retrofit2.http.Streaming
import retrofit2.http.Tag

private const val AVATAR_ENDPOINT = "api/v1/usuarios/me/avatar"
private const val AVATAR_REFERENCE = "/usuarios/me/avatar"

internal data class ProfileAvatarImage(
    val url: String,
    val userId: String,
    val revision: Long
)

internal interface AvatarImageApi {
    @Streaming
    @Headers("Cache-Control: no-cache, no-store")
    @GET(AVATAR_ENDPOINT)
    suspend fun download(@Tag expectedSession: TokenSnapshot): ResponseBody
}

internal fun createAvatarImageApi(baseUrl: String, sessionManager: SessionManager): AvatarImageApi =
    RetrofitClient.create(
        baseUrl = baseUrl,
        tokenProvider = sessionManager,
        followRedirects = false
    ).create(AvatarImageApi::class.java)

/** El backend publica una referencia al avatar privado, servido por el Gateway. */
internal fun isGatewayAvatarReference(base: HttpUrl, reference: String): Boolean {
    // El servicio de usuarios publica la ruta sin el prefijo de versión del Gateway.
    val url = base.resolve(reference) ?: return false
    return url.scheme == base.scheme && url.host == base.host && url.port == base.port &&
        (url.encodedPath == AVATAR_REFERENCE ||
            url.encodedPath == base.resolve(AVATAR_ENDPOINT)?.encodedPath)
}

internal class AvatarImageFetcher private constructor(
    private val api: AvatarImageApi,
    private val sessionManager: SessionManager,
    private val userId: String,
    private val fileSystem: FileSystem
) : Fetcher {

    override suspend fun fetch(): SourceFetchResult {
        val identity = sessionManager.requireIdentity()
        if (identity.userId != userId) throw SessionRequiredException()

        return api.download(identity.token).use { body ->
            val limit = AvatarMultipartFactory.MAX_FILE_SIZE_BYTES
            val source = body.source()
            if (body.contentLength() > limit || source.request(limit + 1)) {
                throw IOException("La foto de perfil supera los 5 MB")
            }
            if (sessionManager.requireIdentity() != identity) throw SessionRequiredException()
            SourceFetchResult(
                source = ImageSource(source.buffer.clone(), fileSystem),
                mimeType = body.contentType()?.toString(),
                dataSource = DataSource.NETWORK
            )
        }
    }

    class Factory(baseUrl: String, private val sessionManager: SessionManager) :
        Fetcher.Factory<ProfileAvatarImage> {

        private val base = RetrofitClient.normalizeBaseUrl(baseUrl).toHttpUrl()
        private val api by lazy { createAvatarImageApi(baseUrl, sessionManager) }

        override fun create(
            data: ProfileAvatarImage,
            options: Options,
            imageLoader: ImageLoader
        ): Fetcher? = if (isGatewayAvatarReference(base, data.url)) {
            AvatarImageFetcher(api, sessionManager, data.userId, options.fileSystem)
        } else {
            null
        }
    }
}
