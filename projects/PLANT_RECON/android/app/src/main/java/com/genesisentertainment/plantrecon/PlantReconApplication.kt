package com.genesisentertainment.plantrecon

import android.app.Application

class PlantReconApplication : Application() {
    val container: AppContainer by lazy { AppContainer(this) }
}
