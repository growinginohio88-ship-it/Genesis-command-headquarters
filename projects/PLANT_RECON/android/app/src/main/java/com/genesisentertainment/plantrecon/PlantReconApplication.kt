package com.genesisentertainment.plantrecon

import android.app.Application
import android.util.Log
import kotlin.concurrent.thread

class PlantReconApplication : Application() {
    val container: AppContainer by lazy { AppContainer(this) }

    override fun onCreate() {
        super.onCreate()
        val started = System.currentTimeMillis()
        // If the journal cannot be read, nothing is deleted.
        thread(name = "unsaved-photos") {
            runCatching { container.photos.deleteUnsaved(container.journal.list().mapNotNull { it.photoFile }.toSet(), started) }
                .onFailure { Log.w("PlantRecon", "Unsaved photos not cleared: ${it.message}") }
        }
    }
}
