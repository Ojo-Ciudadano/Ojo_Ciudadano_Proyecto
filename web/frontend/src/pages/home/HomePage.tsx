import { useMemo } from 'react'
import { FiltrosIncidentesCiudadano } from '../incidentes/IncidentesPage'
import { Link } from 'react-router-dom'
import { CarruselEvidencias } from '../../components/incidentes/CarruselEvidencias'
import { contarFiltrosActivos } from '../../components/incidentes/incidentFilterBar.utils'
import { IncidentMap } from '../../components/map/IncidentMap'
import { mapearIncidentesAMarcadores } from '../../components/map/incidentMarkers'
import { EstadoIncidenteBadge } from '../../components/ui/EstadoIncidenteBadge'
import { EstadoVistaMensaje } from '../../components/ui/EstadoVistaMensaje'
import { PrioridadIncidenteBadge } from '../../components/ui/PrioridadIncidenteBadge'
import { useInicioCiudadano } from '../../hooks/useInicioCiudadano'
import './HomePage.css'

function texto(valor?: string | null): string {
  return valor?.trim() || 'Sin información'
}

function fecha(valor?: string | null): string {
  if (!valor) return 'Sin información'

  const interpretada = new Date(valor)

  if (Number.isNaN(interpretada.getTime())) {
    return 'Sin información'
  }

  return new Intl.DateTimeFormat('es-CL', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(interpretada)
}

export function HomePage() {
  const {
    sesionDisponible,
    vista,
    filtros,
    busqueda,
    cambiarBusqueda,
    categorias,
    cambiarFiltros,
    limpiarFiltros,
    estados,
    incidentesFiltrados,
    incidentesPagina,
    cargando,
    error,
    cambiarVista,
    reintentar,
    paginaActual,
    totalPaginas,
    totalResultados,
    desde,
    hasta,
    puedeRetroceder,
    puedeAvanzar,
    paginaAnterior,
    paginaSiguiente,
  } = useInicioCiudadano()

  const marcadores = useMemo(
    () => mapearIncidentesAMarcadores(incidentesFiltrados),
    [incidentesFiltrados],
  )

  const totalSinCoordenadas = Math.max(
    0,
    totalResultados - marcadores.length,
  )
  const estadoVacio = contarFiltrosActivos(filtros) > 0
    ? {
        titulo: 'No se encontraron coincidencias con los filtros aplicados',
        mensaje: 'Ajusta los criterios o usa Limpiar filtros en la barra.',
      }
    : busqueda.trim()
      ? {
          titulo: 'No se encontraron coincidencias con tu búsqueda',
          mensaje: 'Borra o cambia el texto de búsqueda para ver otros resultados.',
        }
      : vista === 'mis-reportes'
        ? {
            titulo: 'Aún no tienes reportes',
            mensaje: 'Tus reportes aparecerán aquí después de crearlos.',
          }
        : {
            titulo: 'No hay incidentes disponibles',
            mensaje: 'Los incidentes disponibles aparecerán en este listado.',
          }

  return (
    <section
      className="inicio-ciudadano"
      aria-labelledby="inicio-ciudadano-titulo"
    >
      <header className="inicio-ciudadano-encabezado">
        <div>
          <h1 id="inicio-ciudadano-titulo">Inicio</h1>
          <p>
            Consulta los incidentes disponibles y tus propios reportes.
          </p>
        </div>

        {sesionDisponible && (
          <Link
            className="ui-btn ui-btn--danger inicio-ciudadano-nuevo"
            to="/reportes/nuevo"
          >
            + Nuevo reporte
          </Link>
        )}
      </header>

      {sesionDisponible && (
        <FiltrosIncidentesCiudadano
          vista={vista} filtros={filtros} estados={estados} categorias={categorias}
          busqueda={busqueda} cambiarBusqueda={cambiarBusqueda}
          cambiarVista={cambiarVista} cambiarFiltros={cambiarFiltros}
          limpiarFiltros={limpiarFiltros}
        />
      )}

      <div className="inicio-ciudadano-distribucion">
        <div className="inicio-ciudadano-resultados">
          <div aria-busy={cargando}>
            {cargando ? (
              <EstadoVistaMensaje
                tipo="loading"
                mensaje="Cargando incidentes…"
              />
            ) : !sesionDisponible ? (
              <EstadoVistaMensaje
                tipo="empty"
                mensaje="Inicia sesión como Ciudadano para consultar los reportes."
              />
            ) : error ? (
              <EstadoVistaMensaje tipo="error" mensaje={error.mensaje}>
                {error.permiteReintentar && (
                  <button
                    type="button"
                    className="ui-btn ui-btn--danger"
                    onClick={reintentar}
                  >
                    Reintentar
                  </button>
                )}
              </EstadoVistaMensaje>
            ) : totalResultados === 0 ? (
              <EstadoVistaMensaje tipo="empty" {...estadoVacio} />
            ) : (
              <ul className="inicio-ciudadano-lista">
                {incidentesPagina.map((incidente) => (
                  <li
                    key={incidente.id}
                    className="inicio-ciudadano-tarjeta"
                    data-incidente-id={incidente.id}
                    data-estado={incidente.estado?.nombre ?? ''}
                  >
                    <article
                      aria-labelledby={`incidente-titulo-${incidente.id}`}
                    >
                      <div className="inicio-ciudadano-tarjeta-encabezado">
                        <h2 id={`incidente-titulo-${incidente.id}`}>
                          {texto(incidente.titulo)}
                        </h2>

                        <div className="inicio-ciudadano-tarjeta-acciones">
                          <div
                            className="inicio-ciudadano-indicadores"
                            role="group"
                            aria-label="Estado y prioridad"
                          >
                            <EstadoIncidenteBadge nombre={incidente.estado?.nombre} />
                            <PrioridadIncidenteBadge nivel={incidente.nivelPrioridad} />
                          </div>
                          <Link
                            className="ui-btn ui-btn--primary inicio-ciudadano-ver-detalle"
                            to={`/incidentes/${encodeURIComponent(incidente.id)}`}
                            aria-label={`Ver detalle de ${texto(incidente.titulo)}`}
                          >
                            Ver detalle
                          </Link>
                        </div>
                      </div>

                      <p className="inicio-ciudadano-folio">
                        Folio: {incidente.id}
                      </p>

                      <dl className="inicio-ciudadano-datos">
                        <div>
                          <dt>Categoría</dt>
                          <dd>{texto(incidente.categoria?.nombre)}</dd>
                        </div>

                        <div>
                          <dt>Comuna</dt>
                          <dd>{texto(incidente.ubicacion?.comuna)}</dd>
                        </div>

                        <div>
                          <dt>Fecha de creación</dt>
                          <dd>{fecha(incidente.fechaCreacion)}</dd>
                        </div>
                      </dl>

                      <CarruselEvidencias
                        key={incidente.id}
                        incidenteId={incidente.id}
                      />
                    </article>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {sesionDisponible && (
            <nav
              className="inicio-ciudadano-paginacion"
              aria-label="Paginación de reportes"
            >
              <p role="status">
                {cargando
                  ? 'Consultando resultados…'
                  : error
                    ? 'Resultados no disponibles.'
                    : totalResultados === 0
                      ? '0 resultados'
                      : `Mostrando ${desde}–${hasta} de ${totalResultados} reportes`}
              </p>

              <div className="inicio-ciudadano-paginacion-controles">
                <button
                  type="button"
                  className="ui-btn ui-btn--secondary"
                  onClick={paginaAnterior}
                  disabled={!puedeRetroceder}
                >
                  Anterior
                </button>

                <span>
                  {cargando || error || totalPaginas === 0
                    ? 'Página —'
                    : `Página ${paginaActual} de ${totalPaginas}`}
                </span>

                <button
                  type="button"
                  className="ui-btn ui-btn--secondary"
                  onClick={paginaSiguiente}
                  disabled={!puedeAvanzar}
                >
                  Siguiente
                </button>
              </div>
            </nav>
          )}
        </div>

        {sesionDisponible && (
          <aside
            className="inicio-ciudadano-panel-mapa"
            aria-labelledby="inicio-ciudadano-mapa-titulo"
          >
            <h2 id="inicio-ciudadano-mapa-titulo">
              Mapa territorial
            </h2>

            <p className="inicio-ciudadano-mapa-descripcion">
              Ubicación de los reportes que coinciden con tu selección.
            </p>

            {cargando ? (
              <p role="status">Actualizando el mapa…</p>
            ) : error ? (
              <p>
                El mapa estará disponible cuando se puedan consultar
                los reportes.
              </p>
            ) : (
              <>
                <IncidentMap
                  markers={marcadores}
                  className="inicio-ciudadano-mapa"
                />

                <p className="inicio-ciudadano-mapa-resumen" role="status">
                  {marcadores.length === 0
                    ? 'No hay reportes con coordenadas válidas para mostrar.'
                    : `${marcadores.length} reporte(s) con ubicación.`}
                </p>

                {totalSinCoordenadas > 0 && (
                  <p className="inicio-ciudadano-mapa-nota">
                    {totalSinCoordenadas} reporte(s) sin coordenadas
                    válidas permanecen disponibles en el listado.
                  </p>
                )}

                <p className="inicio-ciudadano-mapa-nota">
                  El mapa incluye todas las coincidencias,
                  no solo la página visible.
                </p>
              </>
            )}
          </aside>
        )}
      </div>
    </section>
  )
}
