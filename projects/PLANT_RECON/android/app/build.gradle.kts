import org.gradle.api.DefaultTask
import org.gradle.api.file.DirectoryProperty
import org.gradle.api.provider.Property
import org.gradle.api.tasks.Input
import org.gradle.api.tasks.InputDirectory
import org.gradle.api.tasks.Optional
import org.gradle.api.tasks.OutputDirectory
import org.gradle.api.tasks.TaskAction
import org.gradle.api.tasks.PathSensitive
import org.gradle.api.tasks.PathSensitivity
import org.jetbrains.kotlin.gradle.dsl.JvmTarget

plugins {
    alias(libs.plugins.android.application)
    alias(libs.plugins.kotlin.android)
    alias(libs.plugins.kotlin.compose)
}

// The complete app is built with -PphotoIdAssets=DIR, which adds the finished photo ID and plant photos
// (everyday/, photos/ and the matching db/). They remain outside this public repository, so a release
// built without it has no photo ID and must not go to Google Play.
val photoIdAssets: File? = providers.gradleProperty("photoIdAssets").orNull?.let(::File)

// The owner's AdMob IDs live in gradle.properties. Debug builds always use Google's demo units.
// Release builds use the owner's units unless -PplantReconProductionAds=false, which is for copies
// installed by hand: tapping your own live ads can get an AdMob account suspended.
fun adId(name: String): String = providers.gradleProperty(name).orNull?.trim().orEmpty()
val productionAdMobAppId = adId("plantReconAdMobAppId")
val productionBannerAdUnitId = adId("plantReconBannerAdUnitId")
val productionInterstitialAdUnitId = adId("plantReconInterstitialAdUnitId")
val testAdMobAppId = "ca-app-pub-3940256099942544~3347511713"
val testBannerAdUnitId = "ca-app-pub-3940256099942544/9214589741"
val testInterstitialAdUnitId = "ca-app-pub-3940256099942544/1033173712"
val useProductionAds = providers.gradleProperty("plantReconProductionAds")
    .orNull?.toBooleanStrictOrNull() ?: true
val releaseAdMobAppId = if (useProductionAds) productionAdMobAppId else testAdMobAppId
val releaseBannerAdUnitId = if (useProductionAds) productionBannerAdUnitId else testBannerAdUnitId
val releaseInterstitialAdUnitId = if (useProductionAds) productionInterstitialAdUnitId else testInterstitialAdUnitId
// Explicit local-only opt-in for instrumentation against the actual release recognizer.
// Never use this debug-signed build to update a user's Play installation.
val localGuardBenchmark = providers.gradleProperty("plantReconTestBuild").orNull == "true"
if (localGuardBenchmark) {
    require(!useProductionAds && photoIdAssets != null) { "Guard benchmark requires photoIdAssets and sample ads" }
}
// Explicit, unsigned packaging rehearsal of the exact tested unified candidate.
// It remains research-only, not a promotion to shipping eligibility.
val unifiedStaging = providers.gradleProperty("plantReconUnifiedStaging").orNull == "true"
require(!unifiedStaging || (photoIdAssets != null && useProductionAds && !localGuardBenchmark)) {
    "Unified staging requires full external assets, production ad configuration and no temporary test signing"
}
val unifiedResearch = providers.gradleProperty("plantReconUnifiedResearch").orNull == "true" || unifiedStaging
require(!unifiedResearch || localGuardBenchmark || unifiedStaging) { "Unified research requires local benchmark or explicit unsigned staging" }
val unifiedRelease = providers.gradleProperty("plantReconUnifiedRelease").orNull == "true"
require(!unifiedRelease || (photoIdAssets != null && useProductionAds && !localGuardBenchmark && !unifiedResearch)) { "Unified release requires approved assets, production ads and no research or temporary signing mode" }
if (unifiedStaging || unifiedRelease) {
    require(productionAdMobAppId.matches(Regex("ca-app-pub-[0-9]+~[0-9]+")) && productionAdMobAppId != testAdMobAppId) { "Production AdMob app ID missing" }
    require(productionBannerAdUnitId.matches(Regex("ca-app-pub-[0-9]+/[0-9]+")) && productionBannerAdUnitId != testBannerAdUnitId) { "Production banner ID missing" }
    require(productionInterstitialAdUnitId.matches(Regex("ca-app-pub-[0-9]+/[0-9]+")) && productionInterstitialAdUnitId != testInterstitialAdUnitId) { "Production interstitial ID missing" }
    require(productionBannerAdUnitId != productionInterstitialAdUnitId) { "Ad units must be distinct" }
}
val playLicenseKey = providers.gradleProperty("plantReconPlayLicenseKey").orElse("").get()
require(!unifiedRelease || playLicenseKey.isNotBlank()) { "Release requires the public Play Billing verification key" }

// GMA Next-Gen replaces the legacy Ads SDK; exclude legacy artifacts if a transitive dependency adds them.
configurations.configureEach {
    exclude(group = "com.google.android.gms", module = "play-services-ads")
    exclude(group = "com.google.android.gms", module = "play-services-ads-lite")
}

android {
    namespace = "com.genesisentertainment.plantrecon"
    compileSdk = 36

    defaultConfig {
        applicationId = "com.genesisentertainment.plantrecon"
        minSdk = 24
        targetSdk = 36
        versionCode = 8
        versionName = "0.3.4"
        manifestPlaceholders["admobAppId"] = testAdMobAppId
        buildConfigField("String", "ADMOB_APP_ID", "\"$testAdMobAppId\"")
        buildConfigField("String", "BANNER_AD_UNIT_ID", "\"$testBannerAdUnitId\"")
        buildConfigField("String", "INTERSTITIAL_AD_UNIT_ID", "\"$testInterstitialAdUnitId\"")
        buildConfigField("String", "PLAY_LICENSE_KEY", "\"$playLicenseKey\"")
        buildConfigField("boolean", "PHOTO_ID", "false")
        buildConfigField("boolean", "UNIFIED_RESEARCH", "false")
        buildConfigField("boolean", "UNIFIED_RELEASE", "false")
        testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"
        // LiteRT ships native code; limit to ABIs we test. Play splits per ABI from the AAB.
        ndk { abiFilters += listOf("arm64-v8a", "armeabi-v7a", "x86_64") }
    }

    if (localGuardBenchmark) testBuildType = "release"

    buildTypes {
        debug {
            manifestPlaceholders["admobAppId"] = testAdMobAppId
            buildConfigField("String", "ADMOB_APP_ID", "\"$testAdMobAppId\"")
            buildConfigField("String", "BANNER_AD_UNIT_ID", "\"$testBannerAdUnitId\"")
            buildConfigField("String", "INTERSTITIAL_AD_UNIT_ID", "\"$testInterstitialAdUnitId\"")
        }
        release {
            manifestPlaceholders["admobAppId"] = releaseAdMobAppId
            buildConfigField("String", "ADMOB_APP_ID", "\"$releaseAdMobAppId\"")
            buildConfigField("String", "BANNER_AD_UNIT_ID", "\"$releaseBannerAdUnitId\"")
            buildConfigField("String", "INTERSTITIAL_AD_UNIT_ID", "\"$releaseInterstitialAdUnitId\"")
            // Normal release remains unsigned; use temporary debug signing only for the explicit local diagnostic.
            if (localGuardBenchmark) signingConfig = signingConfigs.getByName("debug")
            // Unsigned in CI; signing is configured outside Git (see docs/BUILD_AND_TEST.md).
            if (photoIdAssets != null) buildConfigField("boolean", "PHOTO_ID", "true")
            if (unifiedResearch) buildConfigField("boolean", "UNIFIED_RESEARCH", "true")
            if (unifiedRelease) buildConfigField("boolean", "UNIFIED_RELEASE", "true")
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    buildFeatures {
        compose = true
        buildConfig = true
    }

    androidResources {
        noCompress += listOf("tflite", "pack")
    }

    lint {
        abortOnError = true
        checkDependencies = false
        // Pinned dependencies are deliberate; version bumps are separate reviewed changes.
        disable += setOf("GradleDependency", "NewerVersionAvailable", "AndroidGradlePluginVersion", "OldTargetApi")
    }

    testOptions {
        unitTests.isReturnDefaultValues = true
    }
}

kotlin {
    compilerOptions { jvmTarget.set(JvmTarget.JVM_17) }
}

// The full offline catalog is maintained in src/debug/assets/db alongside the research-only
// preview assets. Release builds must include that same catalog, but must never include the
// research model directory. Exclude the tiny sample DB from main assets, then copy only db/ into
// a generated release asset directory. Unapproved hazard-overlay rows are not in this catalog.
android.sourceSets.getByName("main").assets.exclude("db/**")
abstract class PrepareReleaseCatalogAssets : DefaultTask() {
    @get:InputDirectory
    @get:PathSensitive(PathSensitivity.RELATIVE)
    abstract val catalogDirectory: DirectoryProperty

    // Gradle must invalidate the task when the external photo/model files change,
    // not only when the catalog DB changes. Optional for catalog-only builds.
    @get:Optional
    @get:InputDirectory
    @get:PathSensitive(PathSensitivity.RELATIVE)
    abstract val everydayDirectory: DirectoryProperty

    @get:Optional
    @get:InputDirectory
    @get:PathSensitive(PathSensitivity.RELATIVE)
    abstract val photosDirectory: DirectoryProperty

    @get:OutputDirectory
    abstract val outputDirectory: DirectoryProperty

    @get:Input
    abstract val withPhotoId: Property<Boolean>

    @get:Input
    abstract val withUnifiedResearch: Property<Boolean>

    @TaskAction
    fun prepare() {
        val input = catalogDirectory.get().asFile
        check(input.resolve("plant_recon_content.db").isFile)
        check(input.resolve("db.properties").isFile)
        val out = outputDirectory.get().asFile
        check(!out.exists() || out.deleteRecursively())
        val dest = out.resolve("db")
        check(dest.mkdirs())
        for (name in listOf("plant_recon_content.db", "db.properties")) {
            input.resolve(name).copyTo(dest.resolve(name))
        }
        if (withPhotoId.get()) {
            val everyday = everydayDirectory.get().asFile
            val photos = photosDirectory.get().asFile
            for (name in listOf("everyday.json", "embedder.tflite", "everyday_head.bin", "labels.txt")) {
                check(everyday.resolve(name).isFile) { "everyday/$name missing" }
            }
            for (name in listOf("plants.pack", "plants.tsv")) {
                check(photos.resolve(name).isFile) { "photos/$name missing" }
            }
            val auxiliary = everyday.resolve("mini_nonplant_gate.bin")
            val auxiliaryMeta = everyday.resolve("mini_gate_metadata.json")
            check(if (withUnifiedResearch.get()) auxiliary.isFile && auxiliaryMeta.isFile else !auxiliary.exists() && !auxiliaryMeta.exists()) { "Auxiliary assets require explicit benchmark, staging or approved release mode" }
            check(everyday.copyRecursively(out.resolve("everyday")))
            check(photos.copyRecursively(out.resolve("photos")))
        }
    }
}

val prepareReleaseCatalogAssets by tasks.registering(PrepareReleaseCatalogAssets::class) {
    val folder = photoIdAssets
    if (folder == null) catalogDirectory.set(layout.projectDirectory.dir("src/debug/assets/db")) else catalogDirectory.set(folder.resolve("db"))
    if (folder != null) {
        everydayDirectory.set(folder.resolve("everyday"))
        photosDirectory.set(folder.resolve("photos"))
    }
    withPhotoId.set(folder != null)
    withUnifiedResearch.set(unifiedResearch || unifiedRelease)
    outputDirectory.set(layout.buildDirectory.dir("generated/release-assets"))
}
androidComponents {
    onVariants(selector().withBuildType("release")) { variant ->
        variant.sources.assets?.addGeneratedSourceDirectory(
            prepareReleaseCatalogAssets, PrepareReleaseCatalogAssets::outputDirectory
        )
    }
}

dependencies {
    implementation(project(":engine"))
    implementation(libs.androidx.core.ktx)
    implementation(libs.androidx.activity.compose)
    implementation(libs.androidx.lifecycle.runtime.compose)
    implementation(libs.androidx.navigation.compose)
    implementation(libs.androidx.splashscreen)
    implementation(platform(libs.compose.bom))
    implementation(libs.compose.ui)
    implementation(libs.compose.material3)
    implementation(libs.compose.material.icons.core)
    implementation(libs.camerax.core)
    implementation(libs.camerax.camera2)
    implementation(libs.camerax.lifecycle)
    implementation(libs.camerax.view)
    implementation(libs.litert)
    implementation(libs.androidx.exifinterface)
    implementation(libs.gma.nextgen)
    implementation(libs.play.billing)
    implementation(libs.ump)
    testImplementation(libs.junit)
    androidTestImplementation(platform(libs.compose.bom))
    androidTestImplementation("androidx.test:runner:1.6.2")
    androidTestImplementation("androidx.test.ext:junit:1.2.1")
    androidTestImplementation(libs.compose.ui.test.junit4)
    debugImplementation(platform(libs.compose.bom))
    debugImplementation(libs.compose.ui.test.manifest)
    // The private debug-only GF-003 lab uses Activity Result APIs; satisfy AndroidX lint without
    // adding Fragment to the production release APK.
    debugImplementation(libs.androidx.fragment)
}
