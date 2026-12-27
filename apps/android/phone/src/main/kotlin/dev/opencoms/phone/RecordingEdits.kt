package dev.opencoms.phone

import java.util.Locale

// What the person changes about a recording afterwards. What the device noted and the service heard always stays next to it.

/** What it's called: by the person, or by who is in it. Null is neither, so by its date. */
internal val SavedRecording.heading: String? get() {
    title?.let { return it }
    val who = speakers.mapNotNull { known(it) }.filter { it != ME }.distinct()
    return when {
        who.isEmpty() -> null
        who.size <= 3 -> if (who.size == 1) who[0] else "${who.dropLast(1).joinToString(", ")} and ${who.last()}"
        else -> "${who[0]}, ${who[1]} and ${who.size - 2} more"
    }
}

/** The speakers of each person. One voice can have been heard as two, and then both have the same name. */
internal val SavedRecording.people: List<List<Int>> get() = speakers.groupBy { known(it) ?: it }.values.toList()

internal fun SavedRecording.sameAs(speaker: Int): List<Int> = people.firstOrNull { speaker in it } ?: listOf(speaker)

/** A number nobody ever had here, so that no old name or guess comes back with it. */
internal val SavedRecording.newSpeaker: Int get() =
    (lines.orEmpty().flatMap { listOf(it.who, it.heard ?: 1) } + names.keys + me + guesses.keys + voices.keys).maxOrNull().let { (it ?: 0) + 1 }

/** Says who a speaker is, for all voices of that person. Null or empty takes it back. */
internal fun SavedRecording.named(speaker: Int, name: String?): SavedRecording {
    val who = sameAs(speaker).toSet()
    val n = name?.trim().orEmpty()
    val mine = n.equals(ME, ignoreCase = true)
    return copy(
        me = if (mine) me + who else me - who, names = if (mine || n.isEmpty()) names - who else names + who.associateWith { n },
        guesses = if (n.isEmpty()) guesses - who else guesses, voices = if (n.isEmpty()) voices - who else voices,
    )
}

/** Gives lines to another speaker. */
internal fun SavedRecording.moved(which: Set<Int>, to: Int): SavedRecording = copy(
    lines = lines?.mapIndexed { i, l -> if (i !in which) l else (l.heard ?: l.who).let { l.copy(speaker = to, heard = it.takeIf { h -> h != to }) } },
    // They were compared with how the other person talks.
    tones = tones - which,
)

/** [which] of one person's lines were said by somebody else, [name] if that is known. */
internal fun SavedRecording.split(which: Set<Int>, name: String?): SavedRecording {
    if (which.isEmpty()) return this
    val n = name?.trim().orEmpty()
    val there = if (n.isEmpty()) null else speakers.firstOrNull { known(it).equals(n, ignoreCase = true) }
    val to = there ?: newSpeaker
    val new = moved(which, to)
    return if (there != null || n.isEmpty()) new else new.named(to, n)
}

/** Which lines are probably the other one's: a person who was heard as two voices has them apart already. */
internal fun SavedRecording.likelyOthers(speaker: Int): Set<Int> {
    val who = sameAs(speaker)
    val most = who.maxByOrNull { s -> lines.orEmpty().count { it.who == s } }
    return lines.orEmpty().indices.filter { lines!![it].who.let { s -> s in who && s != most } }.toSet()
}

/** Corrects the words of a line. [was] is what the person saw: the text can have been replaced since. */
internal fun SavedRecording.reworded(line: Int, was: String, text: String): SavedRecording {
    val t = text.replace(Regex("\\s+"), " ").trim()
    if (t.isEmpty() || lines?.getOrNull(line)?.text != was) return this
    return copy(lines = lines.mapIndexed { i, l -> if (i == line) l.saying(t) else l })
}

private fun TranscriptLine.saying(t: String): TranscriptLine = (first ?: text).let { copy(text = t, first = it.takeIf { f -> f != t }) }

/** Highlights that count: pressed, and not taken away later. */
internal val SavedRecording.taps: List<Long> get() = recording.marks.filter { it !in unmarked }

private fun SavedRecording.lineAt(ms: Long) = lines.orEmpty().indexOfLast { it.at <= ms }.coerceAtLeast(0)

/** The line that a highlight is about, or null while there is no text. */
internal fun SavedRecording.lineOf(mark: Long): Int? = when {
    lines.isNullOrEmpty() -> null
    mark in marked -> lineAt(mark)
    else -> lineOfTap(mark)
}

/** Adds a highlight to a line, or takes away all it has. */
internal fun SavedRecording.starred(line: Int): SavedRecording {
    val l = lines?.getOrNull(line) ?: return this
    if (line in highlighted) return copy(unmarked = unmarked + taps.filter { lineOfTap(it) == line }, marked = marked.filter { lineAt(it) != line })
    val back = unmarked.filter { lineOfTap(it) == line }.toSet()
    if (back.isNotEmpty()) return copy(unmarked = unmarked - back)
    // Its middle: in another text it may begin a little later. Not where somebody else already talks over it.
    val middle = (l.at + maxOf(l.end ?: l.at, l.at)) / 2
    return copy(marked = (marked + if (lineAt(middle) == line) middle else l.at).distinct().sorted())
}

internal fun SavedRecording.without(mark: Long): SavedRecording =
    if (mark in marked) copy(marked = marked - mark) else copy(unmarked = unmarked + mark)

/** The words the person corrected in [other], a text of the same sound, wherever the same moment or the same mistake is found. */
internal fun SavedRecording.withWordsOf(other: SavedRecording): SavedRecording {
    val mine = spans(lines ?: return this)
    val fixed = spans(other.lines.orEmpty()).zip(other.lines.orEmpty()).filter { it.second.first != null }
    if (fixed.isEmpty()) return this
    return copy(lines = lines.mapIndexed { i, l ->
        val (_, from, to) = mine[i]
        fixed.firstOrNull { (span, f) ->
            val (_, a, b) = span
            val both = minOf(to, b) - maxOf(from, a)
            // A line that runs on beyond the corrected one has words of its own, which must not get lost.
            both > 0 && (plain(l.first ?: l.text) == plain(f.first!!) || from >= a - NEAR_MS && to <= b + NEAR_MS && both >= (b - a) * MOST)
        }?.let { l.saying(it.second.text) } ?: l
    })
}

/** An older text of the same recording, with everything the person said about the recording itself since then. */
internal fun SavedRecording.backTo(before: SavedRecording): SavedRecording =
    before.copy(title = title, marked = marked, unmarked = unmarked).withWordsOf(this)

private fun plain(s: String) = s.lowercase(Locale.ROOT).filter { it.isLetterOrDigit() }

private const val NEAR_MS = 300L
private const val MOST = 0.8
