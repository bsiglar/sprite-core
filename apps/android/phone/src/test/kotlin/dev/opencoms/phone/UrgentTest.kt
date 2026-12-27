package dev.opencoms.phone

import android.Manifest
import android.app.Application
import android.app.Notification
import android.app.NotificationManager
import androidx.test.core.app.ApplicationProvider
import dev.opencoms.protocol.Protocol
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34])
class UrgentTest {
    private val app = ApplicationProvider.getApplicationContext<OpenComsApp>()
    private val shade = shadowOf(app.getSystemService(NotificationManager::class.java))
    private var toldWatch = 0
    private val urgent by lazy { Urgent(app, Notifier(app)) { toldWatch++ } }
    private val claw = Hub.Contact("pc:openclaw", "Scout", "openclaw", "")
    private val gap = Protocol.URGENT_GAP_MS

    @Before fun allowNotifications() = shadowOf(app as Application).grantPermissions(Manifest.permission.POST_NOTIFICATIONS)

    @Test fun `nobody rings until the person allows it`() {
        assertFalse(urgent.mayRing(claw.id))
        urgent.allow(claw.id, true)
        assertTrue(urgent.mayRing(claw.id))
        assertFalse(urgent.mayRing("pc:claude"))
        assertEquals("kept after a restart", setOf(claw.id), Urgent(app, Notifier(app)).allowed.value)
        urgent.allow(claw.id, false)
        assertFalse(urgent.mayRing(claw.id, System.currentTimeMillis() + gap))
    }

    @Test fun `three a day, ten minutes apart, for all agents together`() {
        urgent.allow(claw.id, true)
        urgent.allow("pc:claude", true)
        val t = 1_800_000_000_000
        assertTrue(urgent.mayRing(claw.id, t))
        assertFalse(urgent.mayRing("pc:claude", t + gap - 1))
        assertTrue(urgent.mayRing("pc:claude", t + gap))
        assertTrue(urgent.mayRing(claw.id, t + 2 * gap))
        assertFalse(urgent.mayRing(claw.id, t + 3 * gap))
        assertTrue(urgent.mayRing(claw.id, t + 86_400_000))
    }

    @Test fun `rings like a call and stops everywhere`() {
        urgent.ring(claw, "The server is down")
        val n = shade.getNotification(Urgent.TAG, 0)
        assertEquals("Scout", n.extras.getString(Notification.EXTRA_TITLE))
        assertEquals("The server is down", n.extras.getString(Notification.EXTRA_TEXT))
        assertEquals(Notification.CATEGORY_CALL, n.category)
        assertNotNull(n.fullScreenIntent)
        assertTrue("keeps ringing", n.flags and Notification.FLAG_INSISTENT != 0)
        assertEquals("but not forever", Urgent.RING_MS, n.timeoutAfter)
        assertEquals(listOf("Later", "Answer"), n.actions.map { it.title.toString() })
        urgent.stop()
        assertNull(shade.getNotification(Urgent.TAG, 0))
        assertEquals(1, toldWatch)
        urgent.stop(tellWatch = false)
        assertEquals("the watch said so itself", 1, toldWatch)
    }

    @Test fun `a test call rings without counting, and its message waits in the chat`() {
        val hub = app.hub
        hub.tryCall(claw)
        val until = System.currentTimeMillis() + 20_000
        while (shade.getNotification(Urgent.TAG, 0) == null && System.currentTimeMillis() < until) Thread.sleep(50)
        assertEquals("Scout", shade.getNotification(Urgent.TAG, 0).extras.getString(Notification.EXTRA_TITLE))
        assertEquals("This is a test call.", hub.items.value.single().text)
        hub.urgent.allow(claw.id, true)
        assertTrue(hub.urgent.mayRing(claw.id))
    }

    @Test fun `an agent that wrote by itself can be opened`() {
        val hub = app.hub
        hub.inbox.add(ChatItem("1", "pc:mcp:openclaw", false, "Disk is full.", "computer"), unread = true)
        assertTrue(hub.contacts().any { it.id == "pc:mcp:openclaw" && it.kind == "openclaw" })
        assertTrue("on the watch too", hub.agentsForWatch().bodyAs<dev.opencoms.protocol.AgentsListResultBody>().agents.any { it.id == "pc:mcp:openclaw" })
        assertTrue("the relay could read what it gets", hub.askable().none { it.id == "pc:mcp:openclaw" })
        assertTrue(Hub.mayGetRecordings("pc:claude")); assertFalse(Hub.mayGetRecordings("pc:mcp")); assertFalse(Hub.mayGetRecordings(Hub.DEMO))
        assertTrue(Hub.isConnector("mcp"))
        assertFalse(Hub.isConnector("mcphee"))
    }
}
