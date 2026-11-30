import { useMemo } from 'react'
import type { FiltrosBarraIncidentes } from '../../components/incidentes/incidentFilterBar.utils'
import { Link } from 'react-router-dom'
import { CarruselEvidencias } from '../../components/incidentes/CarruselEvidencias'
import { IncidentMap } from '../../components/map/IncidentMap'
import { mapearIncidentesAMarcadores } from '../../components/map/incidentMarkers'
import { EstadoIncidenteBadge } from '../../components/ui/EstadoIncidenteBadge'
import { EstadoVistaMensaje } from '../../components/ui/EstadoVistaMensaje'
import { useInicioCiudadano } from '../../hooks/useInicioCiudadano'
import '../../components/incidentes/IncidentFilterBar.css'
import './HomePage.css'

const COMUNAS = ["Angol", "Carahue", "Cholchol", "Collipulli", "Cunco", "Curacautín", "Curarrehue", "Ercilla", "Freire", "Galvarino", "Gorbea", "Lautaro", "Loncoche", "Lonquimay", "Los Sauces", "Lumaco", "Melipeuco", "Nueva Imperial", "Padre Las Casas", "Perquenco", "Pitrufquén", "Pucón", "Purén", "Renaico", "Saavedra", "Temuco", "Teodoro Schmidt", "Toltén", "Traiguén", "Victoria", "Vilcún", "Villarrica"].sort((a, b) => a.localeCompare(b, 'es'))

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

export function HomePage({ titulo = 'Inicio' }: { titulo?: string } = {}) {
  const {
    sesionDisponible,
    vista,
    filtros,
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

  const campos = [
    { clave: 'comuna', etiqueta: 'Comuna', vacio: 'Todas las comunas', opciones: COMUNAS.map(nombre => ({ id: nombre, nombre })) },
    { clave: 'estadoId', etiqueta: 'Estado', vacio: 'Todos los estados', opciones: estados },
    { clave: 'categoriaId', etiqueta: 'Categoría', vacio: 'Todas las categorías', opciones: categorias },
  ] as const
  const activos = campos.filter(campo => Boolean(filtros[campo.clave])).length
  function cambiarCampo(clave: keyof FiltrosBarraIncidentes, valor: string) {
    cambiarFiltros({ ...filtros, ciudad: '', [clave]: valor })
  }

  const marcadores = useMemo(
    () => mapearIncidentesAMarcadores(incidentesFiltrados),
    [incidentesFiltrados],
  )

  const totalSinCoordenadas = Math.max(
    0,
    totalResultados - marcadores.length,
  )

  return (
    <section
      className="inicio-ciudadano"
      aria-labelledby="inicio-ciudadano-titulo"
    >
      <header className="inicio-ciudadano-encabezado">
        <div>
          <h1 id="inicio-ciudadano-titulo">{titulo}</h1>
          <p>
            Consulta los incidentes disponibles y tus propios reportes.
          </p>
        </div>

        {sesionDisponible && (
          <Link
            className="inicio-ciudadano-nuevo"
            to="/reportes/nuevo"
          >
            + Nuevo reporte
          </Link>
        )}
      </header>

      {sesionDisponible && (
        <div className="inicio-ciudadano-filtros" style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gridTemplateRows: 'auto auto auto', alignContent: 'start', alignItems: 'start', gap: '14px', height: 'auto', minHeight: 0, padding: '20px' }}>
          <div
            className="inicio-ciudadano-vistas" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', width: '100%' }}
            role="group"
            aria-label="Reportes que deseas consultar"
          >
            <button
              type="button"
              aria-pressed={vista === 'todos'}
              onClick={() => cambiarVista('todos')}
            >
              Todos
            </button>

            <button
              type="button"
              aria-pressed={vista === 'mis-reportes'}
              onClick={() => cambiarVista('mis-reportes')}
            >
              Mis reportes
            </button>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '12px', alignItems: 'start', height: 'auto', minHeight: 0 }}>
            {campos.map(campo => (
              <label key={campo.clave} style={{ display: 'flex', flexDirection: 'column', alignItems: 'stretch', justifyContent: 'flex-start', gap: '8px', fontWeight: 600, fontSize: '13px', height: 'auto', minHeight: 0, margin: 0 }}>
                <span style={{ textTransform: 'uppercase', letterSpacing: '0.04em' }}>{campo.etiqueta}</span>
                <select value={filtros[campo.clave]} onChange={event => cambiarCampo(campo.clave, event.target.value)} style={{ width: '100%', height: '44px', minHeight: '44px', maxHeight: '44px', boxSizing: 'border-box', margin: 0, border: '1px solid #c8d3e3', borderRadius: '8px', padding: '8px', background: 'white', color: 'var(--inicio-azul)', fontFamily: 'inherit', fontSize: '14px', fontWeight: 400 }}>
                  <option value="">{campo.vacio}</option>
                  {filtros[campo.clave] && !campo.opciones.some(opcion => opcion.id === filtros[campo.clave]) && <option value={filtros[campo.clave]}>{filtros[campo.clave]}</option>}
                  {campo.opciones.map(opcion => <option key={opcion.id} value={opcion.id}>{opcion.nombre}</option>)}
                </select>
              </label>
            ))}
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}>
            <span role="status" style={{ color: 'var(--inicio-secundario)', fontSize: '13px' }}>{activos} {activos === 1 ? 'filtro activo' : 'filtros activos'}</span>
            <button type="button" className="incident-filter-bar-clear" disabled={!activos} onClick={limpiarFiltros}>Limpiar filtros</button>
          </div>
        </div>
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
              <EstadoVistaMensaje
                tipo="empty"
                mensaje={
                  Object.values(filtros).some(Boolean)
                    ? 'No se encontraron reportes con los filtros seleccionados.'
                    : vista === 'mis-reportes'
                      ? 'Todavía no tienes reportes registrados.'
                      : 'No hay incidentes disponibles.'
                }
              />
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
                          <Link
                            className="inicio-ciudadano-titulo-enlace"
                            to={`/incidentes/${encodeURIComponent(incidente.id)}`}
                          >
                            {texto(incidente.titulo)}
                          </Link>
                        </h2>

                        <EstadoIncidenteBadge
                          nombre={incidente.estado?.nombre}
                        />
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

                      <Link
                        className="inicio-ciudadano-ver-detalle"
                        to={`/incidentes/${encodeURIComponent(incidente.id)}`}
                        aria-label={`Ver detalle de ${texto(incidente.titulo)}`}
                      >
                        Ver detalle
                      </Link>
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