package app.orcavoice

import android.content.ComponentName
import android.os.Build
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.dynamicDarkColorScheme
import androidx.compose.material3.dynamicLightColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.media3.common.Player
import androidx.media3.session.MediaController
import androidx.media3.session.SessionToken
import com.google.common.util.concurrent.ListenableFuture
import app.orcavoice.pairing.Pairing
import app.orcavoice.playback.ComputerStatus
import app.orcavoice.playback.PlaybackService
import app.orcavoice.ui.ListenScreen
import app.orcavoice.ui.listenStatus

class MainActivity : ComponentActivity() {
    private lateinit var pairing: Pairing
    private var controllerFuture: ListenableFuture<MediaController>? = null
    private var controller: MediaController? = null

    private var computerHost by mutableStateOf<String?>(null)
    private var wantsToListen by mutableStateOf(false)
    private var isPlaying by mutableStateOf(false)
    private var pausedByOtherApp by mutableStateOf(false)
    private var computer by mutableStateOf<ComputerStatus?>(null)

    private val playerListener = object : Player.Listener {
        override fun onEvents(player: Player, events: Player.Events) = readPlayer(player)
    }
    private val sessionListener = object : MediaController.Listener {
        override fun onExtrasChanged(controller: MediaController, extras: Bundle) {
            computer = ComputerStatus.from(extras)
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        pairing = Pairing(this)
        computerHost = pairing.address?.host
        setContent {
            val dark = isSystemInDarkTheme()
            val colors = when {
                Build.VERSION.SDK_INT >= Build.VERSION_CODES.S ->
                    if (dark) dynamicDarkColorScheme(this) else dynamicLightColorScheme(this)
                dark -> darkColorScheme()
                else -> lightColorScheme()
            }
            MaterialTheme(colorScheme = colors) {
                ListenScreen(
                    status = listenStatus(computerHost != null, wantsToListen, isPlaying, pausedByOtherApp, computer),
                    computerHost = computerHost,
                    onListen = { controller?.play() },
                    onStop = { controller?.pause() },
                    onSaveAddress = { text ->
                        controller?.pause()
                        pairing.addressText = text
                        computerHost = pairing.address?.host
                    },
                )
            }
        }
    }

    private fun readPlayer(player: Player) {
        wantsToListen = player.playWhenReady
        isPlaying = player.isPlaying
        pausedByOtherApp = player.playbackSuppressionReason != Player.PLAYBACK_SUPPRESSION_REASON_NONE
    }

    override fun onStart() {
        super.onStart()
        val token = SessionToken(this, ComponentName(this, PlaybackService::class.java))
        val future = MediaController.Builder(this, token).setListener(sessionListener).buildAsync()
        controllerFuture = future
        future.addListener({
            if (future.isCancelled) return@addListener
            controller = future.get().also {
                it.addListener(playerListener)
                readPlayer(it)
                computer = ComputerStatus.from(it.sessionExtras)
            }
        }, mainExecutor)
    }

    override fun onStop() {
        controller = null
        controllerFuture?.let(MediaController::releaseFuture)
        controllerFuture = null
        super.onStop()
    }
}
