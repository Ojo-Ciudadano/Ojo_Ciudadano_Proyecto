import { useFotografiaEvidencia } from '../../hooks/useFotografiaEvidencia'
import type { EvidenciaIncidente } from '../../types/evidenciaIncidente'
import './FotografiaEvidencia.css'

interface FotografiaEvidenciaProps {
  evidencia: EvidenciaIncidente
  numero: number
  onAmpliar: (disparador: HTMLButtonElement) => void
}

export function FotografiaEvidencia({
  evidencia,
  numero,
  onAmpliar,
}: FotografiaEvidenciaProps) {
  const {
    url,
    error,
    cargando,
    sesionDisponible,
    reintentar,
    informarErrorImagen,
  } = useFotografiaEvidencia(evidencia)

  const descripcion = `Fotografía ${numero} del incidente`

  return (
    <figure className="evidencia-fotografia">
      <div
        className="evidencia-fotografia-contenido"
        aria-busy={cargando}
      >
        {cargando ? (
          <p className="evidencia-aviso" role="status">
            Cargando fotografía {numero}…
          </p>
        ) : !sesionDisponible ? (
          <p className="evidencia-aviso" role="status">
            Inicia sesión para consultar esta fotografía.
          </p>
        ) : error ? (
          <div className="evidencia-aviso evidencia-error" role="alert">
            <p>{error.mensaje}</p>

            {error.permiteReintentar && (
              <button
                type="button"
                className="evidencia-boton"
                aria-label={`Reintentar fotografía ${numero}`}
                onClick={reintentar}
              >
                Reintentar
              </button>
            )}
          </div>
        ) : url ? (
          <button
            type="button"
            className="evidencia-miniatura"
            aria-label={`Ampliar fotografía ${numero} del incidente`}
            aria-haspopup="dialog"
            onClick={(event) => onAmpliar(event.currentTarget)}
          >
            <img
              src={url}
              alt={descripcion}
              onError={informarErrorImagen}
            />

            <span className="evidencia-ampliar">
              Ampliar fotografía
            </span>
          </button>
        ) : null}
      </div>

      <figcaption className="evidencia-pie">
        Fotografía {numero}
      </figcaption>
    </figure>
  )
}
