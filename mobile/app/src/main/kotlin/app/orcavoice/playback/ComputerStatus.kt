package app.orcavoice.playback

import android.os.Bundle

private const val KEY_REACHABLE = "reachable"
private const val KEY_SPEAKING = "speaking"

/** O que o computador respondeu no último aviso; viaja do serviço para a tela nos extras da sessão. */
data class ComputerStatus(val reachable: Boolean, val speaking: Boolean) {
    fun toBundle() = Bundle().apply {
        putBoolean(KEY_REACHABLE, reachable)
        putBoolean(KEY_SPEAKING, speaking)
    }

    companion object {
        /** Null enquanto o computador ainda não respondeu nenhuma vez. */
        fun from(bundle: Bundle): ComputerStatus? =
            if (!bundle.containsKey(KEY_REACHABLE)) null
            else ComputerStatus(bundle.getBoolean(KEY_REACHABLE), bundle.getBoolean(KEY_SPEAKING))
    }
}
