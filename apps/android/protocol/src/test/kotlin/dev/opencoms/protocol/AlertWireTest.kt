package dev.opencoms.protocol

import org.junit.Assert.assertEquals
import org.junit.Test

class AlertWireTest {
    @Test fun usualUntilChosenAndForUnknownOnes() {
        assertEquals(Alerts.LOOK, Alerts.of(null))
        assertEquals(Alerts.LOOK, Alerts.of("from-the-future"))
        Alerts.all.forEach { assertEquals(it, Alerts.of(it)) }
    }
}
