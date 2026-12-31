package de.xenonreclamation.app.web

import android.content.res.AssetManager
import android.util.Log
import android.webkit.WebResourceResponse
import java.io.ByteArrayInputStream
import java.net.URLDecoder
import java.util.Locale

/**
 * Liefert die gebündelten Web-Assets (Vite-Build unter assets/www) über eine
 * virtuelle https-Origin aus. Dadurch läuft das Spiel vollständig offline,
 * ohne Netzwerkberechtigung und mit einer echten Same-Origin-Umgebung.
 */
class LocalAssetServer(
    private val assets: AssetManager,
    private val tag: String = "XenonReclamation",
) {

    fun serve(rawPath: String): WebResourceResponse {
        return try {
            val path = if (rawPath.isEmpty() || rawPath == "/") "/index.html" else rawPath
            val decoded = URLDecoder.decode(path, "UTF-8")
            val relative = decoded.trimStart('/')
            if (
                relative.isBlank() ||
                relative.contains("..") ||
                relative.contains('\\') ||
                relative.startsWith("/") ||
                relative.contains('\u0000')
            ) {
                return errorResponse(404, "Not Found", "Not found")
            }

            val mime = mimeTypeFor(relative)
            val encoding = when {
                mime.startsWith("text/") -> "UTF-8"
                mime == "image/svg+xml" -> "UTF-8"
                mime == "application/javascript" -> "UTF-8"
                mime == "application/json" -> "UTF-8"
                else -> null
            }
            val stream = assets.open("$ASSET_ROOT/$relative")
            val cacheControl = if (relative.startsWith("assets/")) {
                "public, max-age=31536000, immutable"
            } else {
                "no-cache"
            }
            WebResourceResponse(mime, encoding, stream).apply {
                setResponseHeaders(
                    mapOf(
                        "Cache-Control" to cacheControl,
                        "X-Content-Type-Options" to "nosniff",
                    )
                )
            }
        } catch (error: Exception) {
            Log.w(tag, "asset not found: $rawPath", error)
            errorResponse(404, "Not Found", "Not found")
        }
    }

    fun forbidden(): WebResourceResponse = errorResponse(403, "Forbidden", "Forbidden")

    private fun errorResponse(status: Int, reason: String, body: String): WebResourceResponse {
        return WebResourceResponse(
            "text/plain",
            "UTF-8",
            status,
            reason,
            mapOf("Cache-Control" to "no-store"),
            ByteArrayInputStream(body.toByteArray()),
        )
    }

    private fun mimeTypeFor(path: String): String {
        return when (path.substringAfterLast('.', "").lowercase(Locale.ROOT)) {
            "html", "htm" -> "text/html"
            "css" -> "text/css"
            "js", "mjs" -> "application/javascript"
            "json", "map" -> "application/json"
            "svg" -> "image/svg+xml"
            "png" -> "image/png"
            "jpg", "jpeg" -> "image/jpeg"
            "webp" -> "image/webp"
            "gif" -> "image/gif"
            "ico" -> "image/x-icon"
            "woff" -> "font/woff"
            "woff2" -> "font/woff2"
            "ttf" -> "font/ttf"
            "otf" -> "font/otf"
            "mp3" -> "audio/mpeg"
            "ogg" -> "audio/ogg"
            "wav" -> "audio/wav"
            "wasm" -> "application/wasm"
            else -> "application/octet-stream"
        }
    }

    companion object {
        const val ASSET_HOST = "appassets.androidplatform.net"
        const val ASSET_ROOT = "www"
    }
}
