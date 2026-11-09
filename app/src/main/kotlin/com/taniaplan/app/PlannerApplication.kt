package com.taniaplan.app

import android.app.Application
import com.taniaplan.app.data.FilePlannerRepository
import com.taniaplan.app.data.PlannerRepository
import com.taniaplan.app.data.PlannerStore
import kotlinx.datetime.Clock
import kotlinx.datetime.TimeZone
import kotlinx.datetime.todayIn
import java.io.File

class PlannerApplication : Application() {
    lateinit var repository: PlannerRepository
        private set

    override fun onCreate() {
        super.onCreate()
        repository = FilePlannerRepository(PlannerStore(File(filesDir, "planner.json")))
        repository.load()
        repository.rollOverTo(Clock.System.todayIn(TimeZone.currentSystemDefault()))
    }
}
