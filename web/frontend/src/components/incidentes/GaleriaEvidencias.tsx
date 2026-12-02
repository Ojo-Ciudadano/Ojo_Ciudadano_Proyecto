import {
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type RefObject,
} from 'react'
import { useFotografiaEvidencia } from '../../hooks/useFotografiaEvidencia'
import {
  prepararFotografiasGaleria,
  type FotografiaGaleria,
} from '../../services/evidenciasIncidente.service'
import { FotografiaEvidencia } from './FotografiaEvidencia'
import './GaleriaEvidencias.css'

interface GaleriaEvidenciasProps {
  incidenteId: string
  evidencias: unknown
}

type FotoNavegable = Extract<FotografiaGaleria, { error: null }>

interface SeleccionVisor {
  incidenteId: string
  evidenciaId: string
  disparador: HTMLButtonElement
}

interface VisorEvidenciasProps {
  foto: FotoNavegable
  indice: number
  total: number
  disparador: HTMLButtonElement
  tituloGaleriaRef: RefObject<HTMLHeadingElement>
  onSeleccionar: (indice: number) => void
  onCerrar: () => void
}

const ZOOM_INICIAL = 100
const ZOOM_MAXIMO = 300
const PASO_ZOOM = 25

function VisorEvidencias({
  foto,
  indice,
  total,
  disparador,
  tituloGaleriaRef,
  onSeleccionar,
  onCerrar,
}: VisorEvidenciasProps) {
  const tituloId = useId()
  const dialogRef = useRef<HTMLDialogElement>(null)
  const cerrarRef = useRef<HTMLButtonElement>(null)
  const ventanaRef = useRef<HTMLDivElement>(null)
  const [zoom, setZoom] = useState(ZOOM_INICIAL)
  const {
    url,
    error,
    cargando,
    sesionDisponible,
    reintentar,
    informarErrorImagen,
  } = useFotografiaEvidencia(foto.evidencia)

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return

    const tituloGaleria = tituloGaleriaRef.current
    dialog.showModal()
    cerrarRef.current?.focus()

    return () => {
      dialog.close()
      const destino = disparador.isConnected ? disparador : tituloGaleria
      if (destino?.isConnected) destino.focus()
    }
  }, [disparador, tituloGaleriaRef])

  function restablecerZoom() {
    setZoom(ZOOM_INICIAL)
    ventanaRef.current?.scrollTo(0, 0)
  }

  function moverFoto(paso: -1 | 1) {
    const siguiente = indice + paso
    if (siguiente < 0 || siguiente >= total) return

    restablecerZoom()
    onSeleccionar(siguiente)
  }

  function cambiarZoom(paso: -1 | 1) {
    if (!url) return

    setZoom((actual) =>
      Math.min(ZOOM_MAXIMO, Math.max(ZOOM_INICIAL, actual + paso * PASO_ZOOM)),
    )
  }

  function manejarFlechas(event: KeyboardEvent<HTMLDialogElement>) {
    if (event.altKey || event.ctrlKey || event.metaKey) return
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return

    const paso = event.key === 'ArrowLeft' ? -1 : 1
    if (event.target === ventanaRef.current && zoom > ZOOM_INICIAL) {
      if (event.shiftKey) {
        event.preventDefault()
        ventanaRef.current.scrollBy(paso * 80, 0)
      }
      // Con zoom activo y foco en el área desplazable, conservar paneo horizontal nativo.
      return
    }

    if (event.shiftKey) {
      if (event.target === ventanaRef.current) {
        event.preventDefault()
        ventanaRef.current.scrollBy(paso * 80, 0)
      }
      return
    }

    event.preventDefault()
    moverFoto(paso)
  }

  return (
    <dialog
      ref={dialogRef}
      className="galeria-visor ui-modal"
      aria-labelledby={tituloId}
      onCancel={(event) => {
        event.preventDefault()
        onCerrar()
      }}
      onKeyDown={manejarFlechas}
    >
      <header className="galeria-visor-encabezado">
        <div>
          <h2 id={tituloId} className="ui-modal-title">
            Visor de fotografías del incidente
          </h2>
          <p role="status" className="galeria-visor-posicion">
            Fotografía {indice + 1} de {total}
          </p>
        </div>
        <button
          ref={cerrarRef}
          type="button"
          className="evidencia-boton"
          onClick={onCerrar}
        >
          Cerrar
        </button>
      </header>

      <div className="galeria-visor-controles">
        {total > 1 && (
          <div
            className="galeria-visor-grupo"
            role="group"
            aria-label="Navegación de fotografías"
          >
            <button
              type="button"
              className="evidencia-boton"
              aria-disabled={indice === 0}
              onClick={() => moverFoto(-1)}
            >
              Anterior
            </button>
            <button
              type="button"
              className="evidencia-boton"
              aria-disabled={indice === total - 1}
              onClick={() => moverFoto(1)}
            >
              Siguiente
            </button>
          </div>
        )}

        <div
          className="galeria-visor-grupo"
          role="group"
          aria-label="Zoom de la fotografía"
        >
          <button
            type="button"
            className="evidencia-boton"
            aria-label="Reducir zoom"
            aria-disabled={!url || zoom === ZOOM_INICIAL}
            onClick={() => cambiarZoom(-1)}
          >
            −
          </button>
          <span role="status">Zoom: {zoom} %</span>
          <button
            type="button"
            className="evidencia-boton"
            aria-label="Aumentar zoom"
            aria-disabled={!url || zoom === ZOOM_MAXIMO}
            onClick={() => cambiarZoom(1)}
          >
            +
          </button>
          <button
            type="button"
            className="evidencia-boton"
            aria-disabled={!url || zoom === ZOOM_INICIAL}
            onClick={() => {
              if (url && zoom !== ZOOM_INICIAL) restablecerZoom()
            }}
          >
            Restablecer zoom
          </button>
        </div>
      </div>

      <div
        ref={ventanaRef}
        className="galeria-visor-ventana"
        role="region"
        aria-label="Área desplazable de la fotografía"
        aria-keyshortcuts={
          zoom > ZOOM_INICIAL
            ? 'ArrowLeft ArrowRight ArrowUp ArrowDown'
            : 'Shift+ArrowLeft Shift+ArrowRight'
        }
        tabIndex={0}
      >
        {cargando ? (
          <p className="evidencia-aviso" role="status">Cargando fotografía…</p>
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
                onClick={() => {
                  restablecerZoom()
                  ventanaRef.current?.focus()
                  reintentar()
                }}
              >
                Reintentar fotografía
              </button>
            )}
          </div>
        ) : url ? (
          <img
            key={url}
            className="galeria-visor-imagen"
            src={url}
            alt={`Fotografía ${foto.numero} del incidente`}
            style={{ inlineSize: `${zoom}%`, blockSize: `${zoom}%` }}
            onError={informarErrorImagen}
          />
        ) : null}
      </div>
    </dialog>
  )
}

export function GaleriaEvidencias({
  incidenteId,
  evidencias,
}: GaleriaEvidenciasProps) {
  const tituloId = useId()
  const tituloGaleriaRef = useRef<HTMLHeadingElement>(null)
  const [seleccion, setSeleccion] = useState<SeleccionVisor | null>(null)

  let fotografias: FotografiaGaleria[] = []
  let errorColeccion = false

  try {
    fotografias = prepararFotografiasGaleria(
      evidencias,
      incidenteId,
    )
  } catch {
    errorColeccion = true
  }

  const navegables = fotografias.filter((foto) => foto.evidencia !== null)
  const indice = navegables.findIndex(
    (foto) => foto.evidencia.id === seleccion?.evidenciaId,
  )
  const fotoActual = navegables[indice]

  return (
    <section
      className="galeria-evidencias"
      aria-labelledby={tituloId}
    >
      <header className="galeria-evidencias-encabezado">
        <h2 ref={tituloGaleriaRef} id={tituloId} tabIndex={-1}>
          Fotografías del incidente
        </h2>

        <p>Selecciona una fotografía para verla ampliada.</p>
      </header>

      {errorColeccion ? (
        <div
          className="galeria-evidencias-aviso galeria-evidencias-error"
          role="alert"
        >
          No se pudo interpretar la información de las fotografías.
          Los demás datos del incidente siguen disponibles.
        </div>
      ) : fotografias.length === 0 ? (
        <p
          className="galeria-evidencias-aviso"
          role="status"
        >
          Este incidente no tiene fotografías asociadas.
        </p>
      ) : (
        <ul
          className="galeria-evidencias-lista"
          aria-label="Fotografías asociadas al incidente"
        >
          {fotografias.map(({ evidencia, numero, error }) => (
            <li
              key={`${incidenteId}:${numero}:${evidencia?.id ?? 'invalida'}`}
              className="galeria-evidencias-elemento"
            >
              {evidencia ? (
                <FotografiaEvidencia
                  evidencia={evidencia}
                  numero={numero}
                  onAmpliar={(disparador) => {
                    setSeleccion({
                      incidenteId,
                      evidenciaId: evidencia.id,
                      disparador,
                    })
                  }}
                />
              ) : (
                <div
                  className="galeria-evidencias-aviso galeria-evidencias-error"
                  role="alert"
                >
                  {error}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      {seleccion?.incidenteId === incidenteId && fotoActual && (
        <VisorEvidencias
          foto={fotoActual}
          indice={indice}
          total={navegables.length}
          disparador={seleccion.disparador}
          tituloGaleriaRef={tituloGaleriaRef}
          onSeleccionar={(siguiente) => {
            setSeleccion({
              ...seleccion,
              evidenciaId: navegables[siguiente].evidencia.id,
            })
          }}
          onCerrar={() => setSeleccion(null)}
        />
      )}
    </section>
  )
}
