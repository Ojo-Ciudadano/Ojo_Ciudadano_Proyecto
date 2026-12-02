package cl.uct.ojociudadano.data.repository

/** La escritura respondió, pero su metadata no pudo validarse; nunca se vuelve a subir a ciegas. */
class EvidenceConfirmationException(val evidenceId: String?, cause: Exception) :
    Exception("No se pudo interpretar la confirmación de la evidencia", cause)
