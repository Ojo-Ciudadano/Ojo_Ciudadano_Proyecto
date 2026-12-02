package cl.uct.ojociudadano.ui.admin

import org.junit.Assert.*
import org.junit.Test

class StatisticsCsvTest {
    @Test fun summaryExportsExactlyTheDisplayedCountsIncludingEmptyAndMissingData() {
        val summary = IncidentStatistics(3, mapOf("Nuevo" to 2, "Sin información" to 1),
            mapOf("Alumbrado" to 3), mapOf("Temuco" to 3))
        val csv = summary.toCsv()
        assertTrue(csv.startsWith("dimension,valor,cantidad\r\n"))
        assertTrue(csv.contains("\"total\",\"Incidentes\",\"3\"\r\n"))
        assertTrue(csv.contains("\"estado\",\"Sin información\",\"1\"\r\n"))
        assertTrue(csv.contains("\"comuna\",\"Temuco\",\"3\"\r\n"))
        assertEquals("dimension,valor,cantidad\r\n\"total\",\"Incidentes\",\"0\"\r\n",
            summarizeIncidents(emptyList()).toCsv())
    }

    @Test fun commasQuotesNewlinesAndSpreadsheetFormulasAreHandledAsText() {
        val csv = IncidentStatistics(1, mapOf("Nuevo" to 1),
            mapOf("  =SUM(1,2)" to 1, "Texto, con \"comillas\"\ny salto" to 1), emptyMap()).toCsv()
        assertTrue(csv.contains("\"'  =SUM(1,2)\""))
        assertTrue(csv.contains("\"Texto, con \"\"comillas\"\"\ny salto\""))
    }
}
