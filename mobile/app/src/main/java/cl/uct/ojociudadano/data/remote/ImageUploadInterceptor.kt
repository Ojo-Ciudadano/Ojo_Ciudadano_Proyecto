package cl.uct.ojociudadano.data.remote

import android.util.Log
import cl.uct.ojociudadano.BuildConfig
import java.io.IOException
import okhttp3.Interceptor
import okhttp3.Request
import okhttp3.RequestBody
import okhttp3.Response
import okio.BufferedSink

/** Una respuesta perdida no autoriza a repetir una subida ni a crear otro reporte. */
internal class ImageUploadInterceptor : Interceptor {
    override fun intercept(chain: Interceptor.Chain): Response {
        val request = chain.request()
        val body = request.body
        if (!handles(request) || body == null) return chain.proceed(request)
        val oneShot = object : RequestBody() {
            override fun contentType() = body.contentType()
            override fun contentLength() = body.contentLength()
            override fun isOneShot() = true
            override fun writeTo(sink: BufferedSink) = body.writeTo(sink)
        }
        val started = System.nanoTime()
        fun diagnostic(result: String) {
            if (BuildConfig.DEBUG) runCatching {
                // Nunca se registran cabeceras, query strings, cuerpos ni mensajes de excepción.
                Log.d("ImageUpload", "${request.method} ${request.url.encodedPath} " +
                    "$result durationMs=${(System.nanoTime() - started) / 1_000_000}")
            }
        }
        return try {
            chain.proceed(request.newBuilder().method(request.method, oneShot).build()).also {
                diagnostic("http=${it.code}")
            }
        } catch (exception: IOException) {
            diagnostic("transport=${exception.javaClass.simpleName}")
            throw exception
        }
    }

    private fun handles(request: Request): Boolean = request.method == "POST" &&
        (request.url.encodedPath == "/api/v1/usuarios/me/avatar" ||
            request.url.encodedPath == "/api/v1/incidentes" ||
            Regex("/api/v1/incidentes/[^/]+/evidencias").matches(request.url.encodedPath))
}
