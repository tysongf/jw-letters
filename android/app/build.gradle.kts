import groovy.json.JsonSlurper
import java.util.Properties

plugins {
    alias(libs.plugins.android.application)
    alias(libs.plugins.kotlin.android)
    alias(libs.plugins.kotlin.compose)
    alias(libs.plugins.kotlin.serialization)
}

val repoRoot = rootProject.projectDir.parentFile

// Read shared public URLs and package ID from the repository root `project.config.json`.
@Suppress("UNCHECKED_CAST")
val projectConfig = JsonSlurper().parse(File(repoRoot, "project.config.json")) as Map<String, String>
val configuredSiteUrl = projectConfig.getValue("siteUrl")
val configuredPackageId = projectConfig.getValue("androidPackageId")

// Optional release signing loaded from gitignored `android/keystore.properties` or environment variables.
val keystoreFile = rootProject.file("keystore.properties")
val keystoreProperties = Properties().apply {
    if (keystoreFile.exists()) keystoreFile.inputStream().use(::load)
}

fun readSigningValue(propertyKey: String, environmentKey: String): String? =
    keystoreProperties.getProperty(propertyKey)?.takeIf { it.isNotBlank() }
        ?: System.getenv(environmentKey)?.takeIf { it.isNotBlank() }

val releaseStorePath = readSigningValue("storeFile", "KEYSTORE_PATH")
val releaseStorePassword = readSigningValue("storePassword", "KEYSTORE_PASSWORD")
val releaseKeyAlias = readSigningValue("keyAlias", "KEY_ALIAS")
val releaseKeyPassword = readSigningValue("keyPassword", "KEY_PASSWORD")
val hasReleaseSigning = releaseStorePath != null &&
    releaseStorePassword != null &&
    releaseKeyAlias != null &&
    releaseKeyPassword != null

android {
    namespace = "app.letters.writer"
    compileSdk = 35

    defaultConfig {
        applicationId = configuredPackageId
        minSdk = 24
        targetSdk = 35
        versionCode = 1
        versionName = "0.1.0"
        buildConfigField("String", "SITE_URL", "\"$configuredSiteUrl\"")
        // Blank disables the "share this tool" button; defaults to the configured public site.
        buildConfigField("String", "SHARE_URL", "\"${providers.gradleProperty("shareUrl").getOrElse(configuredSiteUrl)}\"")
    }
    signingConfigs {
        if (hasReleaseSigning) {
            create("release") {
                storeFile = rootProject.file(releaseStorePath!!)
                storePassword = releaseStorePassword
                keyAlias = releaseKeyAlias
                keyPassword = releaseKeyPassword
            }
        }
    }
    buildFeatures { compose = true; buildConfig = true }
    compileOptions { sourceCompatibility = JavaVersion.VERSION_17; targetCompatibility = JavaVersion.VERSION_17 }
    kotlinOptions { jvmTarget = "17" }
    buildTypes {
        release {
            isMinifyEnabled = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
            if (hasReleaseSigning) signingConfig = signingConfigs.getByName("release")
        }
    }
    sourceSets["main"].assets.srcDir(layout.buildDirectory.dir("generated/assets"))
    packaging { resources.excludes += "/META-INF/{AL2.0,LGPL2.1}" }
}

// Reference data is built by the Node pipeline (`npm run build:data` at the repo root) and bundled as assets.
// Nothing is downloaded at runtime: this app declares no INTERNET permission.
val syncData by tasks.registering(Copy::class) {
    val db = File(repoRoot, "dist/android/jw-letters.db")
    doFirst { check(db.exists()) { "Run `npm run build:data` at the repo root first: ${db.path} is missing" } }
    into(layout.buildDirectory.dir("generated/assets"))
    from(File(repoRoot, "dist/android")) { include("jw-letters.db", "manifest.json") }
    from(File(repoRoot, "client/public/flags")) { into("flags") } // flat SVG/PNG flags + ATTRIBUTION.md + index.json
}
tasks.matching { it.name.startsWith("merge") && it.name.endsWith("Assets") }.configureEach { dependsOn(syncData) }

tasks.withType<Test>().configureEach { systemProperty("repo.root", repoRoot.path) }

dependencies {
    implementation(platform(libs.compose.bom))
    implementation(libs.compose.ui)
    implementation(libs.compose.material3)
    implementation(libs.activity.compose)
    implementation(libs.serialization.json)
    implementation(libs.coil.compose)   // image loading from bundled assets only (no coil-network module, so no HTTP)
    implementation(libs.coil.svg)
    testImplementation(libs.junit)
}
