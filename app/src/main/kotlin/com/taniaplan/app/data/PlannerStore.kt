package com.taniaplan.app.data

import kotlinx.serialization.json.Json
import java.io.File

class PlannerStore(private val file: File) {
    private val json = Json {
        prettyPrint = true
        ignoreUnknownKeys = true
        encodeDefaults = true
    }

    fun load(): PlannerData {
        if (!file.exists()) return PlannerData()
        return runCatching {
            json.decodeFromString(PlannerDataDto.serializer(), file.readText()).toDomain()
        }.getOrDefault(PlannerData())
    }

    fun save(data: PlannerData) {
        val parent = file.parentFile
        parent?.mkdirs()
        val temp = if (parent == null) File("${file.path}.tmp") else File(parent, "${file.name}.tmp")
        temp.writeText(json.encodeToString(PlannerDataDto.serializer(), data.toDto()))
        if (!temp.renameTo(file)) {
            file.writeText(temp.readText())
            temp.delete()
        }
    }
}
