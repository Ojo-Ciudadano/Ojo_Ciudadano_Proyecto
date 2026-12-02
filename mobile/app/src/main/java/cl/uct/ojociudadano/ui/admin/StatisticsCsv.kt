package cl.uct.ojociudadano.ui.admin

/** Exports the same complete summary rendered on screen, without another API request. */
fun IncidentStatistics.toCsv(): String = buildString {
    fun row(dimension: String, value: String, count: Int) {
        append(listOf(dimension, value, count.toString()).joinToString(",", transform = ::csvCell))
        append("\r\n")
    }
    append("dimension,valor,cantidad\r\n")
    row("total", "Incidentes", total)
    states.forEach { (label, count) -> row("estado", label, count) }
    categories.forEach { (label, count) -> row("categoria", label, count) }
    communes.forEach { (label, count) -> row("comuna", label, count) }
}

private fun csvCell(value: String): String {
    // Quoting alone does not prevent spreadsheet formula interpretation.
    val safe = if (value.trimStart().firstOrNull() in listOf('=', '+', '-', '@') ||
        value.firstOrNull() in listOf('\t', '\r', '\n')) "'$value" else value
    return "\"${safe.replace("\"", "\"\"")}\""
}
