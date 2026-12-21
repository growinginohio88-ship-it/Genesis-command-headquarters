import org.gradle.api.tasks.Sync
import org.jetbrains.kotlin.gradle.dsl.JvmTarget

plugins {
    alias(libs.plugins.android.application)
    alias(libs.plugins.kotlin.android)
    alias(libs.plugins.kotlin.compose)
}

android {
    namespace = "com.genesisentertainment.plantrecon"
    compileSdk = 36

    defaultConfig {
        applicationId = "com.genesisentertainment.plantrecon"
        minSdk = 24
        targetSdk = 36
        versionCode = 1
        versionName = "0.1.0-gf001"
        testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"
        // LiteRT ships native code; limit to ABIs we test. Play splits per ABI from the AAB.
        ndk { abiFilters += listOf("arm64-v8a", "armeabi-v7a", "x86_64") }
    }

    buildTypes {
        release {
            // Unsigned in CI; signing is configured outside Git (see docs/BUILD_AND_TEST.md).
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
        noCompress += listOf("tflite")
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
// a generated release asset directory.
android.sourceSets.getByName("main").assets.exclude("db/**")
android.sourceSets.getByName("release").assets.srcDir(layout.buildDirectory.dir("generated/release-assets"))

val prepareReleaseCatalogAssets by tasks.registering(Sync::class) {
    from("src/debug/assets/db")
    into(layout.buildDirectory.dir("generated/release-assets/db"))
}
tasks.named("preReleaseBuild").configure { dependsOn(prepareReleaseCatalogAssets) }
tasks.named("mergeReleaseAssets").configure { dependsOn(prepareReleaseCatalogAssets) }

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
    testImplementation(libs.junit)
    androidTestImplementation(platform(libs.compose.bom))
    androidTestImplementation("androidx.test:runner:1.6.2")
    androidTestImplementation("androidx.test.ext:junit:1.2.1")
    androidTestImplementation(libs.compose.ui.test.junit4)
    debugImplementation(platform(libs.compose.bom))
    debugImplementation(libs.compose.ui.test.manifest)
}
