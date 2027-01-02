package com.genesisentertainment.plantrecon

import android.content.Context
import com.genesisentertainment.botanical.diagnosis.PlantDoctor
import com.genesisentertainment.botanical.diagnosis.UnavailablePlantDoctor
import com.genesisentertainment.botanical.evidence.Organ
import com.genesisentertainment.botanical.evidence.RgbImage
import com.genesisentertainment.botanical.recognition.BotanicalRecognizer
import com.genesisentertainment.botanical.recognition.EngineRecognizer
import com.genesisentertainment.botanical.recognition.GuardedRecognizer
import com.genesisentertainment.botanical.recognition.ModelLoadResult
import com.genesisentertainment.botanical.recognition.ModelLoader
import com.genesisentertainment.botanical.recognition.RecognitionOutcome
import com.genesisentertainment.botanical.recognition.ReconGuard
import com.genesisentertainment.botanical.recognition.UnavailableReason
import com.genesisentertainment.botanical.safety.SafetyAdvisor
import com.genesisentertainment.botanical.taxonomy.InMemoryTaxonomy
import com.genesisentertainment.plantrecon.data.ContentDatabase
import com.genesisentertainment.plantrecon.data.ContentDbState
import com.genesisentertainment.plantrecon.data.PlantPhotos
import com.genesisentertainment.plantrecon.data.SqliteBotanicalData
import com.genesisentertainment.plantrecon.data.SqliteJournalStore
import com.genesisentertainment.plantrecon.platform.PhotoStore
import com.genesisentertainment.plantrecon.recognition.AssetModelSource
import com.genesisentertainment.plantrecon.recognition.LiteRtRuntime
import com.genesisentertainment.plantrecon.recognition.ResearchModelProvider
import com.genesisentertainment.plantrecon.monetization.AdsManager
import com.genesisentertainment.plantrecon.monetization.NetworkMonitor
import com.genesisentertainment.plantrecon.monetization.PremiumManager
import kotlinx.coroutines.flow.MutableStateFlow

/** One captured or imported photo held for the current identification session. */
data class SessionPhoto(val file: String, val image: RgbImage, val organ: Organ)

/** Survives rotation (lives in the Application). Cleared when the user starts over. */
class IdentifySession {
    val photos = MutableStateFlow<List<SessionPhoto>>(emptyList())
    val hazardReview = MutableStateFlow(com.genesisentertainment.botanical.recognition.HazardPhotoReview())
    val pendingAutoScan = MutableStateFlow<com.genesisentertainment.botanical.recognition.ScanMode?>(null)
    val lastReport = MutableStateFlow<com.genesisentertainment.botanical.recognition.ScanReport?>(null)
    val organ = MutableStateFlow(Organ.WHOLE)
    val location = MutableStateFlow<com.genesisentertainment.botanical.recognition.GeoPoint?>(null)
    val completedScanId = MutableStateFlow(0L)
    /** A banner may appear on a safe result only; never over the live camera or safety warnings. */
    val bannerAllowed = MutableStateFlow(false)
    var monetizationCountedForCurrentSession = false
}

enum class ThemeMode { SYSTEM, LIGHT, DARK }

/** Manual dependency wiring. Botanical data stays local; network use is limited to ads and Play Billing. */
class AppContainer(context: Context) {
    private val app = context.applicationContext
    private val prefs = app.getSharedPreferences("settings", Context.MODE_PRIVATE)

    val network = NetworkMonitor(app)
    val premium = PremiumManager(app, network)
    val ads = AdsManager(app, network, premium)

    val content: ContentDbState by lazy { ContentDatabase.open(app) }
    val data: SqliteBotanicalData? by lazy { (content as? ContentDbState.Ready)?.let { SqliteBotanicalData(it.db) } }

    val recognizer: BotanicalRecognizer by lazy {
        val ready = content as? ContentDbState.Ready
        val d = data
        if (ready == null || d == null) {
            EngineRecognizer.create(
                ModelLoadResult.Unavailable(UnavailableReason.DATABASE_INCOMPATIBLE, "Content database unavailable"),
                InMemoryTaxonomy(emptyList()),
            )
        } else {
            ResearchModelProvider.create(app, d)
                ?: GuardedRecognizer(
                    EngineRecognizer.create(ModelLoader.load(AssetModelSource(app.assets), d, ready.info, LiteRtRuntime.FACTORY), d, d),
                    ReconGuard(d, d),
                )
        }
    }

    val modelStatus: RecognitionOutcome.ModelUnavailable? get() = recognizer.unavailable

    val safetyAdvisor: SafetyAdvisor? by lazy { data?.let { SafetyAdvisor(it, it) } }
    val plantDoctor: PlantDoctor = UnavailablePlantDoctor
    val journal by lazy { SqliteJournalStore(app) }
    val photos by lazy { PhotoStore(app) }
    val plantPhotos by lazy { PlantPhotos(app.assets) }
    val session = IdentifySession()

    private val monetizationPrefs = app.getSharedPreferences("plant_recon_monetization", Context.MODE_PRIVATE)
    val welcomeOfferPending = MutableStateFlow(!monetizationPrefs.getBoolean(KEY_WELCOME_SEEN, false))

    fun markWelcomeOfferSeen() {
        monetizationPrefs.edit().putBoolean(KEY_WELCOME_SEEN, true).apply()
        welcomeOfferPending.value = false
    }

    val themeMode = MutableStateFlow(ThemeMode.entries.getOrElse(prefs.getInt("theme", 0)) { ThemeMode.SYSTEM })

    val approximateLocation by lazy { com.genesisentertainment.plantrecon.platform.ApproximateLocation(app) }
    val useLocation = MutableStateFlow(prefs.getBoolean("use_location", false))

    fun setUseLocation(enabled: Boolean) {
        prefs.edit().putBoolean("use_location", enabled).apply()
        useLocation.value = enabled
        if (!enabled) session.location.value = null
    }

    fun setThemeMode(mode: ThemeMode) {
        prefs.edit().putInt("theme", mode.ordinal).apply()
        themeMode.value = mode
    }

    companion object {
        private const val KEY_WELCOME_SEEN = "premium_welcome_seen"
    }
}
