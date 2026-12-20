package app.orcavoice.playback

import android.app.KeyguardManager
import android.app.PendingIntent
import android.content.Intent
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.os.PowerManager
import androidx.media3.common.AudioAttributes
import androidx.media3.common.C
import androidx.media3.common.MediaItem
import androidx.media3.common.Player
import androidx.media3.common.util.UnstableApi
import androidx.media3.exoplayer.DefaultLoadControl
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.session.MediaSession
import androidx.media3.session.MediaSessionService
import app.orcavoice.MainActivity
import app.orcavoice.pairing.Pairing
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.Executors
import org.json.JSONObject

// Mesmo intervalo da página do plugin (STATUS_POLL_MS); o plugin esquece o celular após 6 s sem aviso.
private const val STATUS_POLL_MS = 2000L
private const val STATUS_TIMEOUT_MS = 1500
private const val KEY_SPEAKING = "speaking"

// O fluxo é ao vivo: guardar pouco áudio adiantado é o que mantém a fala perto do tempo real.
private const val BUFFER_MS = 2000
private const val START_AFTER_MS = 300
private const val RESUME_AFTER_STALL_MS = 600

/**
 * Toca o fluxo em segundo plano e avisa o computador, a cada [STATUS_POLL_MS], se este celular
 * está tocando de fato. O foco de áudio fica com o ExoPlayer, que pausa e retoma sozinho.
 *
 * Abrir o fluxo já toma o áudio do celular (e derruba um ditado em andamento), por isso só se abre
 * depois de o computador responder ao aviso: sem resposta, o serviço fica só perguntando.
 */
@androidx.annotation.OptIn(UnstableApi::class)
class PlaybackService : MediaSessionService() {
    private lateinit var pairing: Pairing
    private lateinit var player: ExoPlayer
    private var session: MediaSession? = null
    private val main = Handler(Looper.getMainLooper())
    private val network = Executors.newSingleThreadExecutor()
    private var computerReachable = false

    private val poll = object : Runnable {
        override fun run() {
            reportToComputer()
            main.postDelayed(this, STATUS_POLL_MS)
        }
    }

    override fun onCreate() {
        super.onCreate()
        pairing = Pairing(this)
        val speech = AudioAttributes.Builder()
            .setUsage(C.USAGE_MEDIA)
            .setContentType(C.AUDIO_CONTENT_TYPE_SPEECH)
            .build()
        val liveBuffer = DefaultLoadControl.Builder()
            .setBufferDurationsMs(BUFFER_MS, BUFFER_MS, START_AFTER_MS, RESUME_AFTER_STALL_MS)
            .build()
        player = ExoPlayer.Builder(this)
            .setLoadControl(liveBuffer)
            .setAudioAttributes(speech, /* handleAudioFocus = */ true)
            .build()
        player.addListener(object : Player.Listener {
            override fun onPlayWhenReadyChanged(playWhenReady: Boolean, reason: Int) {
                if (playWhenReady) reportToComputer() else disconnect()
            }

            // Outro aplicativo tomou o áudio (ditado, ligação): a fala em andamento é cancelada no
            // computador e não volta. Ao sair da pausa, reabre o fluxo no ponto atual, já em silêncio.
            override fun onPlaybackSuppressionReasonChanged(reason: Int) {
                if (!player.playWhenReady) return
                if (reason == Player.PLAYBACK_SUPPRESSION_REASON_NONE) openStream() else cancelSpeech()
            }
        })
        val openApp = PendingIntent.getActivity(
            this, 0, Intent(this, MainActivity::class.java), PendingIntent.FLAG_IMMUTABLE,
        )
        session = MediaSession.Builder(this, player).setSessionActivity(openApp).build()
        main.post(poll)
    }

    /** O fluxo é ao vivo: se caiu ou nunca abriu, abre de novo enquanto o usuário quiser ouvir. */
    private fun connectIfWanted() {
        val closed = player.playbackState == Player.STATE_IDLE || player.playbackState == Player.STATE_ENDED
        if (player.playWhenReady && closed && computerReachable) openStream()
    }

    private fun openStream() {
        val address = pairing.address ?: return
        player.setMediaItem(MediaItem.fromUri(address.stream(pairing.clientId)))
        player.prepare()
    }

    private fun cancelSpeech() {
        val url = pairing.address?.stop ?: return
        network.execute {
            runCatching {
                val connection = URL(url).openConnection() as HttpURLConnection
                connection.connectTimeout = STATUS_TIMEOUT_MS
                connection.readTimeout = STATUS_TIMEOUT_MS
                connection.requestMethod = "POST"
                try {
                    connection.responseCode
                } finally {
                    connection.disconnect()
                }
            }
        }
    }

    private fun disconnect() {
        player.stop()
        session?.setSessionExtras(Bundle.EMPTY)
        // Avisa já que parou, para a próxima fala sair no computador sem esperar o prazo do plugin.
        reportToComputer(force = true)
    }

    private fun reportToComputer(force: Boolean = false) {
        val wanted = player.playWhenReady
        if (!wanted && !force) return
        // Tela ligada e desbloqueada: o computador entende que a mensagem enviada agora saiu daqui.
        val inUse = getSystemService(PowerManager::class.java).isInteractive &&
            !getSystemService(KeyguardManager::class.java).isKeyguardLocked
        val url = pairing.address?.status(pairing.clientId, player.isPlaying, inUse) ?: return
        network.execute {
            val status = runCatching {
                val connection = URL(url).openConnection() as HttpURLConnection
                connection.connectTimeout = STATUS_TIMEOUT_MS
                connection.readTimeout = STATUS_TIMEOUT_MS
                try {
                    check(connection.responseCode == HttpURLConnection.HTTP_OK)
                    val body = connection.inputStream.bufferedReader().use { it.readText() }
                    ComputerStatus(reachable = true, speaking = JSONObject(body).optBoolean(KEY_SPEAKING))
                } finally {
                    connection.disconnect()
                }
            }.getOrDefault(ComputerStatus(reachable = false, speaking = false))
            main.post {
                computerReachable = status.reachable
                if (!player.playWhenReady) return@post
                session?.setSessionExtras(status.toBundle())
                connectIfWanted()
            }
        }
    }

    override fun onGetSession(controllerInfo: MediaSession.ControllerInfo): MediaSession? = session

    override fun onDestroy() {
        main.removeCallbacks(poll)
        network.shutdown()
        session?.release()
        session = null
        player.release()
        super.onDestroy()
    }
}
