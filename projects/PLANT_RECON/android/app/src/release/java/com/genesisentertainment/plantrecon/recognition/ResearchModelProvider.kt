package com.genesisentertainment.plantrecon.recognition

import android.content.Context
import android.util.Log
import com.genesisentertainment.botanical.recognition.BotanicalRecognizer
import com.genesisentertainment.plantrecon.BuildConfig
import com.genesisentertainment.plantrecon.data.SqliteBotanicalData

/**
 * Release builds have no photo ID unless they are built for Google Play testing (see playTestAssets in
 * build.gradle.kts). Those load only the finished, sealed-tested [EverydayModel], which still marks its results as
 * being in testing. The older experimental models are never loaded.
 */
object ResearchModelProvider {
    fun create(context: Context, taxonomy: SqliteBotanicalData): BotanicalRecognizer? {
        if (!BuildConfig.PHOTO_ID_TEST) return null
        return runCatching { EverydayModel.create(context, taxonomy) }
            .onFailure { Log.w("PlantRecon", "Everyday model refused: ${it.message}") }.getOrNull()
    }
}
