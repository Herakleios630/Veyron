plugins {
    alias(libs.plugins.android.application)
}

val appVersionName = "1.0.0"

kotlin {
    jvmToolchain(17)
}

android {
    namespace = "de.xenonreclamation.app"
    compileSdk = 37

    defaultConfig {
        applicationId = "de.xenonreclamation.app"
        minSdk = 26
        targetSdk = 37
        versionCode = 1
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
                "XenonReclamation-$appVersionName-${variant.name}.apk"
            )
        }
    }
}
