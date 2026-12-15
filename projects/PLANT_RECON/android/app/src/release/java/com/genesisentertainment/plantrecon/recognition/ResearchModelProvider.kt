package com.genesisentertainment.plantrecon.recognition
import android.content.Context
import com.genesisentertainment.botanical.recognition.BotanicalRecognizer
import com.genesisentertainment.botanical.storage.DatabaseInfo
import com.genesisentertainment.plantrecon.data.SqliteBotanicalData

/** Release builds cannot load experimental models. */
object ResearchModelProvider {
    @Suppress("UNUSED_PARAMETER")
    fun create(context: Context, taxonomy: SqliteBotanicalData, info: DatabaseInfo): BotanicalRecognizer? = null
}
