package app.orcavoice

import app.orcavoice.pairing.StreamAddress
import app.orcavoice.playback.ComputerStatus
import app.orcavoice.ui.ListenStatus
import app.orcavoice.ui.listenStatus
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class ListenLogicTest {
    @Test
    fun addressBuildsThePluginRoutes() {
        val address = StreamAddress.parse(" http://100.1.2.3:8335/abc123 ")!!
        assertEquals("100.1.2.3", address.host)
        assertEquals("http://100.1.2.3:8335/abc123/stream.wav?c=phone", address.stream("phone"))
        assertEquals("http://100.1.2.3:8335/abc123/status.json?c=phone&p=1&u=1", address.status("phone", playing = true, inUse = true))
        assertEquals("http://100.1.2.3:8335/abc123/status.json?c=phone&p=0&u=0", address.status("phone", playing = false, inUse = false))
        assertEquals("http://100.1.2.3:8335/abc123/stop", address.stop)
    }

    @Test
    fun incompleteAddressIsRejected() {
        assertNull(StreamAddress.parse(""))
        assertNull(StreamAddress.parse("100.1.2.3:8335/abc123"))
        assertNull(StreamAddress.parse("http://100.1.2.3:8335/"))
        assertNull(StreamAddress.parse("http://100.1.2.3:8335/abc123/stream.wav"))
    }

    @Test
    fun statusHasOneMeaningPerSituation() {
        val silent = ComputerStatus(reachable = true, speaking = false)
        val speaking = ComputerStatus(reachable = true, speaking = true)
        val offline = ComputerStatus(reachable = false, speaking = false)
        fun status(address: Boolean = true, wants: Boolean = true, playing: Boolean = true,
                   paused: Boolean = false, computer: ComputerStatus? = silent) =
            listenStatus(address, wants, playing, paused, computer)

        assertEquals(ListenStatus.NeedsAddress, status(address = false))
        assertEquals(ListenStatus.Stopped, status(wants = false))
        assertEquals(ListenStatus.Paused, status(playing = false, paused = true))
        assertEquals(ListenStatus.NoComputer, status(playing = false, computer = offline))
        assertEquals(ListenStatus.Connecting, status(playing = false))
        assertEquals(ListenStatus.Connecting, status(computer = null))
        assertEquals(ListenStatus.Ready, status())
        assertEquals(ListenStatus.Speaking, status(computer = speaking))
    }
}
