import org.jetbrains.kotlin.gradle.dsl.JvmTarget

// Genesis Botanical Engine: pure Kotlin/JVM. No Android, UI, billing or ads dependencies.
plugins {
    alias(libs.plugins.kotlin.jvm)
}

java {
    sourceCompatibility = JavaVersion.VERSION_17
    targetCompatibility = JavaVersion.VERSION_17
}

kotlin {
    compilerOptions { jvmTarget.set(JvmTarget.JVM_17) }
}

dependencies {
    testImplementation(libs.junit)
}

tasks.test {
    // Golden query file is resolved relative to the module directory.
    workingDir = projectDir
    testLogging { events("passed", "failed", "skipped") }
}
