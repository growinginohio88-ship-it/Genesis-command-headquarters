package com.genesisentertainment.plantrecon.recognition

import android.content.Context
import android.util.Log
import com.genesisentertainment.botanical.recognition.BotanicalRecognizer
import com.genesisentertainment.plantrecon.BuildConfig
import com.genesisentertainment.plantrecon.data.SqliteBotanicalData

/**
 * Release builds load only the finished, sealed-tested [EverydayModel], which is added at build time (see
 * photoIdAssets in build.gradle.kts). The older experimental models are never loaded.
 */
object ResearchModelProvider {
    fun create(context: Context, taxonomy: SqliteBotanicalData): BotanicalRecognizer? {
        if (!BuildConfig.PHOTO_ID) return null
        return runCatching { EverydayModel.create(context, taxonomy) }
            .onFailure { Log.w("PlantRecon", "Everyday model refused: ${it.message}") }.getOrNull()
    }
}
