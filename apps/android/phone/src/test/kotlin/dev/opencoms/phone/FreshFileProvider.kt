package dev.opencoms.phone

import androidx.core.content.FileProvider

/** FileProvider remembers its folders for good, but every test has folders of its own. Call it before lending a file. */
internal fun freshFileProvider() {
    val cache = FileProvider::class.java.getDeclaredField("sCache").apply { isAccessible = true }.get(null) as MutableMap<*, *>
    synchronized(cache) { cache.clear() }
}
