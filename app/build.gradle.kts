plugins {
    alias(libs.plugins.android.application)
}

val appVersionName = "1.3.0"

kotlin {
    jvmToolchain(17)
}

android {
    namespace = "de.veyron.app"
    compileSdk = 37

    defaultConfig {
        applicationId = "de.veyron.app"
        minSdk = 26
        targetSdk = 37
        versionCode = 10300
        versionName = appVersionName
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            signingConfig = signingConfigs.getByName("debug")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}

dependencies {
    implementation(libs.androidx.core.ktx)
    implementation(libs.androidx.activity.ktx)
}

androidComponents {
    onVariants { variant ->
        variant.outputs.forEach { output ->
            output.outputFileName.set(
                "Veyron-$appVersionName-${variant.name}.apk"
            )
        }
    }
}
