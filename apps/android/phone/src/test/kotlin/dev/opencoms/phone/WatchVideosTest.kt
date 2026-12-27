package dev.opencoms.phone

import org.junit.Assert.assertEquals
import org.junit.Test

class WatchVideosTest {
    @Test fun theLongerSideFitsTheWatch() {
        assertEquals(224, WatchVideos.heightFor(1920, 1080))
        assertEquals(400, WatchVideos.heightFor(1080, 1920))
        assertEquals(240, WatchVideos.heightFor(320, 240)) // never blown up
        assertEquals(2, WatchVideos.heightFor(4000, 1))
    }
}
