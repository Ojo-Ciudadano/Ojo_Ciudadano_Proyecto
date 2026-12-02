package cl.uct.ojociudadano.data.media

import cl.uct.ojociudadano.data.repository.ProfileRepository
import coil3.ImageLoader
import coil3.decode.DataSource
import coil3.decode.ImageSource
import coil3.fetch.FetchResult
import coil3.fetch.Fetcher
import coil3.fetch.SourceFetchResult
import coil3.key.Keyer
import coil3.request.Options
import okio.Buffer
import okio.ForwardingSource
import okio.buffer
import java.io.IOException

/** Only identifies a cache entry; the server resolves the avatar from the authenticated session. */
data class ProfileAvatar(val userId: String, val reference: String, val revision: Int = 0)

class ProfileAvatarKeyer(private val scope: () -> String) : Keyer<ProfileAvatar> {
    override fun key(data: ProfileAvatar, options: Options) = "${scope()}:avatar:${data.userId}:${data.reference}:${data.revision}"
}

class ProfileAvatarFetcher private constructor(
    private val data: ProfileAvatar,
    private val repository: ProfileRepository,
    private val options: Options
) : Fetcher {
    override suspend fun fetch(): FetchResult {
        val body = repository.downloadAvatar(data.userId)
        try {
            val source = object : ForwardingSource(body.source()) {
                private var total = 0L
                override fun read(sink: Buffer, byteCount: Long): Long {
                    val count = super.read(sink, byteCount)
                    if (count > 0) total += count
                    if (total > AvatarMultipartFactory.MAX_FILE_SIZE_BYTES) throw IOException("Avatar exceeds maximum size")
                    return count
                }
            }
            return SourceFetchResult(ImageSource(source.buffer(), options.fileSystem), body.contentType()?.toString(), DataSource.NETWORK)
        } catch (error: Throwable) {
            body.close()
            throw error
        }
    }

    class Factory(private val repository: ProfileRepository) : Fetcher.Factory<ProfileAvatar> {
        override fun create(data: ProfileAvatar, options: Options, imageLoader: ImageLoader): Fetcher =
            ProfileAvatarFetcher(data, repository, options)
    }
}
