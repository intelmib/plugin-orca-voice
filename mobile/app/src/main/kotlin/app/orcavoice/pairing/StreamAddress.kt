package app.orcavoice.pairing

import java.net.URI

// Contrato servido por plugin/src/phone/phone-stream.ts.
private const val STREAM_FILE = "stream.wav"
private const val STATUS_FILE = "status.json"
private const val STOP_FILE = "stop"
private const val CLIENT_PARAM = "c"
private const val PLAYING_PARAM = "p"
private const val IN_USE_PARAM = "u"

/** Endereço do computador, no formato `http://<ip>:<porta>/<código>/` copiado do painel do plugin. */
class StreamAddress private constructor(private val base: String, val host: String) {
    fun stream(clientId: String) = "$base$STREAM_FILE?$CLIENT_PARAM=$clientId"

    /** `inUse`: a tela do celular está ligada e desbloqueada. */
    fun status(clientId: String, playing: Boolean, inUse: Boolean) =
        "$base$STATUS_FILE?$CLIENT_PARAM=$clientId&$PLAYING_PARAM=${flag(playing)}&$IN_USE_PARAM=${flag(inUse)}"

    private fun flag(value: Boolean) = if (value) 1 else 0

    /** Chamada com POST: cala no computador a fala em andamento. */
    val stop get() = "$base$STOP_FILE"

    companion object {
        /** Devolve null quando o texto não é um endereço completo (protocolo, computador e código). */
        fun parse(text: String): StreamAddress? {
            val uri = runCatching { URI(text.trim()) }.getOrNull() ?: return null
            val host = uri.host ?: return null
            val code = uri.path.orEmpty().trim('/')
            if (uri.scheme !in setOf("http", "https") || code.isEmpty() || '/' in code) return null
            val port = if (uri.port == -1) "" else ":${uri.port}"
            return StreamAddress("${uri.scheme}://$host$port/$code/", host)
        }
    }
}
