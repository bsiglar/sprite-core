package dev.opencoms.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.wrapContentSize
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.text.BasicText
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.luminance
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import dev.opencoms.protocol.AiBrand

/** A tag's colour and its text's: light on a dark logo, dark on a light one. */
fun tagColors(brand: AiBrand): Pair<Color, Color> {
    val dark = Color(0xFF15161A)
    val light = Color(0xFFF2F4F7)
    return if (Color(brand.mark?.surface ?: 0xFF000000).luminance() > 0.5f) dark to light else light to dark
}

/**
 * Our own small tag below a logo that two agents share ([AiBrand.tag]): GitHub's mark also stands for
 * Copilot, OpenAI's for Codex. The logo stays as its maker drew it. [text] = the letters' size.
 * Part of the picture: screen readers get the agent's name from the text or label around it.
 */
@Composable
fun NameTag(brand: AiBrand, text: Dp, modifier: Modifier = Modifier) {
    val tag = brand.shownTag ?: return
    val (back, ink) = tagColors(brand)
    val size = with(LocalDensity.current) { text.toSp() } // sized to the logo, not to the reader's font setting
    Box(
        modifier.clearAndSetSemantics {}.wrapContentSize(unbounded = true).background(back, CircleShape).border(1.dp, Color.White.copy(alpha = 0.22f), CircleShape)
            .padding(horizontal = text * 0.5f, vertical = text * 0.12f),
    ) {
        BasicText(tag, style = TextStyle(color = ink, fontSize = size, lineHeight = size * 1.2f, fontWeight = FontWeight.SemiBold), maxLines = 1, softWrap = false)
    }
}
