package dev.opencoms.phone

import androidx.compose.ui.test.SemanticsNodeInteraction
import androidx.compose.ui.test.getBoundsInRoot
import androidx.compose.ui.test.getUnclippedBoundsInRoot
import androidx.compose.ui.test.junit4.ComposeContentTestRule
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.swipeUp

/** Swipes until all of the node's height is on the screen. performScrollTo never returns while a test holds the clock. */
internal fun ComposeContentTestRule.bring(node: SemanticsNodeInteraction): SemanticsNodeInteraction {
    repeat(12) {
        val seen = node.getBoundsInRoot()
        val whole = node.getUnclippedBoundsInRoot()
        if ((whole.bottom - whole.top) - (seen.bottom - seen.top) < androidx.compose.ui.unit.Dp(1f)) return node
        onRoot().performTouchInput { swipeUp(startY = height * 0.65f, endY = height * 0.45f) }
        repeat(3) { mainClock.advanceTimeBy(700); waitForIdle() }
    }
    return node
}
