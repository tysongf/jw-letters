plugins {
    alias(libs.plugins.android.application)
    alias(libs.plugins.kotlin.android)
    alias(libs.plugins.kotlin.compose)
    alias(libs.plugins.kotlin.serialization)
}

val repoRoot = rootProject.projectDir.parentFile

android {
    namespace = "app.letters.writer"
    compileSdk = 35

    defaultConfig {
        applicationId = "app.letters.writer"
        minSdk = 24
        targetSdk = 35
        versionCode = 1
        versionName = "0.1.0"
        // Link the tool's public web address here once it exists. Blank hides the "share this tool" button.
        buildConfigField("String", "SHARE_URL", "\"${providers.gradleProperty("shareUrl").getOrElse("")}\"")
    }
    buildFeatures { compose = true; buildConfig = true }
    compileOptions { sourceCompatibility = JavaVersion.VERSION_17; targetCompatibility = JavaVersion.VERSION_17 }
    kotlinOptions { jvmTarget = "17" }
    buildTypes {
        release { isMinifyEnabled = true; proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro") }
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
