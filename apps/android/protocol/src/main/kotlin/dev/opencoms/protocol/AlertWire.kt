package dev.opencoms.protocol

/**
 * What the watch does with a new message. Like [VoiceWire] this stays between watch and phone, outside envelopes:
 * [PATH] is a data item the phone sets once for all agents and all watches, so a watch still gets it after being away.
 */
object AlertWire {
    const val PATH = "/opencoms/messages/how"
    const val KEY = "how"
}

/** Each one starts with three buzzes. Do Not Disturb on the watch wins over all of them. */
object Alerts {
    /** then it's read out to someone who looks */
    const val LOOK = "look"
    /** then it's read out */
    const val SPEAK = "speak"
    /** then it waits */
    const val BUZZ = "buzz"

    val all = listOf(LOOK, SPEAK, BUZZ)

    /** One from a newer phone, or none yet, is the usual one. */
    fun of(how: String?): String = how.takeIf { it in all } ?: LOOK
}
