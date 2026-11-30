import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { IncidentMap } from '../../components/map/IncidentMap'
import {
  CONFIGURACION_SIN_PRIORIDAD,
  PRIORIDADES_VISUALES_MAPA,
  type SolicitudEncuadreMapa,
} from '../../components/map/mapConfig'
import {
  ORIGEN_NAVEGACION_MAPA,
  construirRutaDetalleIncidente,
} from '../../components/map/incidentPopup'
import {
  claveFiltrosUbicacionMapa,
  resolverSolicitudEncuadreMapa,
  type EstadoEncuadreMapa,
} from '../../components/map/incidentMarkers'
import { IncidentFilterBar } from '../../components/incidentes/IncidentFilterBar'
import { CIUDADES_INCIDENTES } from '../../config/ciudadesIncidentes'
import { useIncidentesMapa } from '../../hooks/useIncidentesMapa'
import './IncidentMapPage.css'

function resumenIncidentes(
  totalGeorreferenciados: number,
  totalIncidentes: number,
  totalOmitidos: number,
): string {
  if (totalGeorreferenciados === 0) {
    return 'Cartografía base: OpenStreetMap.'
  }

  const base = `Mostrando ${totalGeorreferenciados} de ${totalIncidentes} incidentes con coordenadas válidas.`

  if (totalOmitidos === 0) {
    return `${base} Cartografía base: OpenStreetMap.`
  }

  return `${base} ${totalOmitidos} sin ubicación geográfica válida. Cartografía base: OpenStreetMap.`
}

export function IncidentMapPage() {
  const navigate = useNavigate()
  const {
    marcadores,
    cargando,
    error,
    reintentar,
    filtros,
    estados,
    categorias,
    hayFiltros,
    cambiarFiltros,
    restablecerFiltros,
    incidenteSeleccionadoId,
    seleccionarIncidente,
    totalIncidentes,
    totalGeorreferenciados,
    totalOmitidos,
  } = useIncidentesMapa()

  const handleOpenIncidentDetail = useCallback(
    (incidentId: string) => {
      const rutaDestino = construirRutaDetalleIncidente(incidentId)
      if (!rutaDestino) {
        return
      }
      navigate(rutaDestino, {
        state: { origen: ORIGEN_NAVEGACION_MAPA },
      })
    },
    [navigate],
  )

  const claveUbicacion = claveFiltrosUbicacionMapa(filtros)
  // Se inicializa con la clave actual para no encuadrar en la carga inicial.
  const estadoEncuadreRef = useRef<EstadoEncuadreMapa>({
    claveAplicada: claveUbicacion,
    ultimoId: 0,
  })
  const [encuadre, setEncuadre] = useState<SolicitudEncuadreMapa | null>(null)

  useEffect(() => {
    // Solo una consulta terminada y sin error puede pedir encuadre. Los cambios
    // de estado o categoría conservan la clave de ubicación y no lo disparan.
    const resultado = resolverSolicitudEncuadreMapa(estadoEncuadreRef.current, {
      claveUbicacion,
      cargando,
      error,
      marcadores,
    })
    estadoEncuadreRef.current = resultado.estado

    if (resultado.solicitud) {
      setEncuadre(resultado.solicitud)
    }
  }, [cargando, error, claveUbicacion, marcadores])

  const mostrarVacio =
    !cargando && !error && totalGeorreferenciados === 0

  return (
    <section className="mapa-pagina">
      <header className="mapa-encabezado">
        <h1>Mapa de incidentes</h1>
        <p>
          Explora la Región de La Araucanía y ubica los reportes ciudadanos por
          comuna. Arrastra el mapa para desplazarte y usa los controles o la
          rueda del mouse para acercar y alejar.
        </p>
      </header>

      <IncidentFilterBar
        filtros={filtros}
        ciudades={CIUDADES_INCIDENTES}
        estados={estados}
        categorias={categorias}
        onChange={cambiarFiltros}
        onLimpiar={restablecerFiltros}
        disabled={cargando}
        defaultExpanded
        titulo="Filtros del mapa"
        ariaLabel="Filtros del mapa de incidentes"
        idPrefix="mapa-filtros"
        className="mapa-filtros-barra"
      />

      <div className="mapa-tarjeta" aria-busy={cargando}>
        <IncidentMap
          markers={marcadores}
          selectedMarkerId={incidenteSeleccionadoId}
          onSelectMarker={seleccionarIncidente}
          onOpenIncidentDetail={handleOpenIncidentDetail}
          encuadre={encuadre}
        />

        {cargando && (
          <div className="mapa-overlay" role="status" aria-live="polite">
            <div className="mapa-overlay__panel">
              <span className="mapa-spinner" aria-hidden="true" />
              <p>Cargando incidentes georreferenciados…</p>
            </div>
          </div>
        )}

        {!cargando && error && (
          <div className="mapa-overlay" role="alert">
            <div className="mapa-overlay__panel">
              <p>{error.mensaje}</p>
              {error.permiteReintentar && (
                <button
                  type="button"
                  className="mapa-overlay__retry"
                  onClick={reintentar}
                >
                  Reintentar
                </button>
              )}
            </div>
          </div>
        )}

        {mostrarVacio && (
          <div
            className="mapa-overlay mapa-overlay--vacio"
            role="status"
            aria-live="polite"
          >
            <div className="mapa-overlay__panel">
              <p>
                {hayFiltros
                  ? 'No se encontraron incidentes georreferenciados con los filtros seleccionados.'
                  : 'No hay incidentes georreferenciados para mostrar.'}
              </p>
              {totalIncidentes > 0 && (
                <p className="mapa-overlay__detalle">
                  {hayFiltros
                    ? `Se encontraron ${totalIncidentes} incidentes para los filtros aplicados, pero ninguno informa coordenadas válidas.`
                    : `Se encontraron ${totalIncidentes} incidentes, pero ninguno informa coordenadas válidas.`}
                </p>
              )}
            </div>
          </div>
        )}
      </div>

      <div className="mapa-pie">
        {/* La leyenda reutiliza la configuración de los marcadores para que
            colores y símbolos no puedan divergir del mapa. El respaldo se
            muestra aparte para no agregar una quinta prioridad oficial. */}
        <ul className="mapa-leyenda" aria-label="Leyenda de prioridades">
          {PRIORIDADES_VISUALES_MAPA.map((prioridad) => (
            <li key={prioridad.categoria}>
              <span
                className="mapa-leyenda__simbolo"
                style={{ backgroundColor: prioridad.color }}
                aria-hidden="true"
              >
                {prioridad.simbolo}
              </span>
              {prioridad.etiqueta}
            </li>
          ))}
        </ul>

        <p className="mapa-leyenda__fallback">
          <span
            className="mapa-leyenda__simbolo mapa-leyenda__simbolo--sin-prioridad"
            style={{ backgroundColor: CONFIGURACION_SIN_PRIORIDAD.color }}
            aria-hidden="true"
          >
            {CONFIGURACION_SIN_PRIORIDAD.simbolo}
          </span>
          {CONFIGURACION_SIN_PRIORIDAD.etiqueta}
        </p>

        <p className="mapa-nota">
          {resumenIncidentes(
            totalGeorreferenciados,
            totalIncidentes,
            totalOmitidos,
          )}
        </p>
      </div>
    </section>
  )
}