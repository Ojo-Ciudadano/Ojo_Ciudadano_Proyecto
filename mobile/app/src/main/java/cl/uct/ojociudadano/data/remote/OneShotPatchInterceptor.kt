package cl.uct.ojociudadano.data.remote

import okhttp3.Interceptor
import okhttp3.RequestBody
import okhttp3.Response
import okio.BufferedSink

/** Evita que OkHttp repita cambios cuyo resultado puede ser incierto al perder la respuesta. */
internal class OneShotPatchInterceptor : Interceptor {
    override fun intercept(chain: Interceptor.Chain): Response {
        val request = chain.request()
        val body = request.body
        val path = request.url.encodedPath
        if (request.method != "PATCH" || body == null ||
            (path != PASSWORD_PATH && !incidentStatusPath.matches(path))
        ) return chain.proceed(request)

        val singleUseBody = object : RequestBody() {
            override fun contentType() = body.contentType()
            override fun contentLength() = body.contentLength()
            override fun writeTo(sink: BufferedSink) = body.writeTo(sink)
            override fun isOneShot() = true
        }
        return chain.proceed(request.newBuilder().method(request.method, singleUseBody).build())
    }

    private companion object {
        const val PASSWORD_PATH = "/api/v1/usuarios/me/password"
        val incidentStatusPath = Regex("/api/v1/incidentes/[^/]+/estado")
    }
}
