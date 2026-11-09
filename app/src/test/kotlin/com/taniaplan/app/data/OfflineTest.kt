package com.taniaplan.app.data

import com.taniaplan.domain.Task
import org.junit.Test
import java.io.File
import java.nio.file.Files
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertTrue

class OfflineTest {
    @Test
    fun `приложение работает без интернета`() {
        val manifest = listOf(
            File("src/main/AndroidManifest.xml"),
            File("app/src/main/AndroidManifest.xml"),
        ).firstOrNull { it.exists() }

        assertTrue(manifest != null, "AndroidManifest.xml должен существовать")
        val manifestText = manifest!!.readText()
        assertFalse(
            manifestText.contains("android.permission.INTERNET"),
            "Приложение не должно запрашивать доступ в интернет",
        )

        val dir = Files.createTempDirectory("tania-plan-offline").toFile()
        val file = File(dir, "planner.json")
        val store = PlannerStore(file)
        store.save(PlannerData(tasks = listOf(Task(id = "t", title = "Локальная задача"))))

        assertEquals("Локальная задача", PlannerStore(file).load().tasks.single().title)
    }
}
