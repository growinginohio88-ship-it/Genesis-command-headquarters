package com.genesisentertainment.plantrecon.monetization

import android.app.Activity
import android.content.Context
import android.content.ContextWrapper

/** Finds the Activity behind Compose's themed Context wrappers. */
fun Context.findActivity(): Activity? {
    var current: Context = this
    while (current is ContextWrapper) {
        if (current is Activity) return current
        current = current.baseContext
    }
    return current as? Activity
}
