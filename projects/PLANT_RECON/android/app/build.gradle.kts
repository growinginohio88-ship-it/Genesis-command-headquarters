import org.gradle.api.DefaultTask
import org.gradle.api.file.DirectoryProperty
import org.gradle.api.provider.Property
import org.gradle.api.tasks.Input
import org.gradle.api.tasks.InputDirectory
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

// Google Play testing only: -PplayTestAssets=DIR puts the finished photo ID and plant photos
// (everyday/, photos/ and the matching db/) in the release build. They remain outside this public repository.
val playTestAssets: File? = providers.gradleProperty("playTestAssets").orNull?.let(::File)

// Plant Recon production AdMob IDs supplied by the owner. Debug builds always use Google's demo
// units. Release builds use the owner's real units by default because closed testing is the live
// monetized rollout. Set -PplantReconProductionAds=false only for an explicitly isolated test release.
// Register developer devices as AdMob test devices before inspecting live-unit ads; never click ads.
val productionAdMobAppId = "ca-app-pub-7877504044311288~7843603362"
val productionBannerAdUnitId = "ca-app-pub-7877504044311288/8586315720"
val productionInterstitialAdUnitId = "ca-app-pub-7877504044311288/9308728275"
val testAdMobAppId = "ca-app-pub-3940256099942544~3347511713"
val testBannerAdUnitId = "ca-app-pub-3940256099942544/9214589741"
val testInterstitialAdUnitId = "ca-app-pub-3940256099942544/1033173712"
val useProductionAds = providers.gradleProperty("plantReconProductionAds")
    .orNull?.toBooleanStrictOrNull() ?: true
val releaseAdMobAppId = if (useProductionAds) productionAdMobAppId else testAdMobAppId
val releaseBannerAdUnitId = if (useProductionAds) productionBannerAdUnitId else testBannerAdUnitId
val releaseInterstitialAdUnitId = if (useProductionAds) productionInterstitialAdUnitId else testInterstitialAdUnitId
val playLicenseKey = providers.gradleProperty("plantReconPlayLicenseKey").orElse("").get()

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
        versionCode = 4
        versionName = "0.3.1"
        manifestPlaceholders["admobAppId"] = testAdMobAppId
        buildConfigField("String", "ADMOB_APP_ID", "\"$testAdMobAppId\"")
        buildConfigField("String", "BANNER_AD_UNIT_ID", "\"$testBannerAdUnitId\"")
        buildConfigField("String", "INTERSTITIAL_AD_UNIT_ID", "\"$testInterstitialAdUnitId\"")
        buildConfigField("String", "PLAY_LICENSE_KEY", "\"$playLicenseKey\"")
        buildConfigField("boolean", "PHOTO_ID_TEST", "false")
        testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"
        // LiteRT ships native code; limit to ABIs we test. Play splits per ABI from the AAB.
        ndk { abiFilters += listOf("arm64-v8a", "armeabi-v7a", "x86_64") }
    }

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
            // Unsigned in CI; signing is configured outside Git (see docs/BUILD_AND_TEST.md).
            if (playTestAssets != null) {
                versionNameSuffix = "-test"
                buildConfigField("boolean", "PHOTO_ID_TEST", "true")
            }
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

    @get:OutputDirectory
    abstract val outputDirectory: DirectoryProperty

    @get:Input
    abstract val withPhotoId: Property<Boolean>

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
        if (withPhotoId.get()) for (name in listOf("everyday/everyday.json", "photos/plants.pack")) {
            val folder = input.resolveSibling(name).parentFile
            check(folder.resolve(name.substringAfter('/')).isFile) { "$name missing" }
            folder.copyRecursively(out.resolve(folder.name))
        }
    }
}

val prepareReleaseCatalogAssets by tasks.registering(PrepareReleaseCatalogAssets::class) {
    val folder = playTestAssets
    if (folder == null) catalogDirectory.set(layout.projectDirectory.dir("src/debug/assets/db")) else catalogDirectory.set(folder.resolve("db"))
    withPhotoId.set(folder != null)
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
