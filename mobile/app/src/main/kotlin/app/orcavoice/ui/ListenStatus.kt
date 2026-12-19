package app.orcavoice.ui

import app.orcavoice.playback.ComputerStatus

/** O único estado que a tela mostra; cada valor tem uma frase própria, sem sobreposição. */
enum class ListenStatus { NeedsAddress, Stopped, Connecting, NoComputer, Paused, Ready, Speaking }

fun listenStatus(
    hasAddress: Boolean,
    wantsToListen: Boolean,
    isPlaying: Boolean,
    pausedByOtherApp: Boolean,
    computer: ComputerStatus?,
): ListenStatus = when {
    !hasAddress -> ListenStatus.NeedsAddress
    !wantsToListen -> ListenStatus.Stopped
    pausedByOtherApp -> ListenStatus.Paused
    computer?.reachable == false -> ListenStatus.NoComputer
    !isPlaying || computer == null -> ListenStatus.Connecting
    computer.speaking -> ListenStatus.Speaking
    else -> ListenStatus.Ready
}
