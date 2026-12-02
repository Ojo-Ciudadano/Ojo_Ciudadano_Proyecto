import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { IncidentFilterBar } from '../../components/incidentes/IncidentFilterBar'
import { CIUDADES_INCIDENTES } from '../../config/ciudadesIncidentes'
import { IncidentMap } from '../../components/map/IncidentMap'
import { mapearIncidentesAMarcadores } from '../../components/map/incidentMarkers'
import { EstadoIncidenteBadge } from '../../components/ui/EstadoIncidenteBadge'
import { EstadoVistaMensaje } from '../../components/ui/EstadoVistaMensaje'
import { obtenerVarianteEstado } from '../../components/ui/incidenteIndicadores.utils'
import { PrioridadIncidenteBadge } from '../../components/ui/PrioridadIncidenteBadge'
import { useAuth } from '../../contexts/AuthContext'
import { useIncidentes } from '../../hooks/useIncidentes'
import { contarFiltrosActivos } from '../../components/incidentes/incidentFilterBar.utils'
import './DashboardPage.css'

function texto(valor?: string | null): string {
  return valor?.trim() || 'Sin información'
}

function normalizar(valor?: string | null): string {
  return (valor ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
}

function fecha(valor?: string | null): string {
  if (!valor) return 'Fecha no disponible'

  const resultado = new Date(valor)

  if (Number.isNaN(resultado.getTime())) {
    return 'Fecha no disponible'
  }

  return new Intl.DateTimeFormat('es-CL', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(resultado)
}

function ContenidoInicioAdministrador() {
  const { user } = useAuth()

  const {
    incidentes,
    cargando,
    error,
    estados,
    categorias,
    filtros,
    cambiarFiltros,
    restablecerFiltros,
    reintentar,
  } = useIncidentes()

  const [busqueda, setBusqueda] = useState('')

  const termino = normalizar(busqueda)

  const resultados = useMemo(() => {
    if (cargando || error) return []

    return incidentes.filter((incidente) => {
      if (!termino) return true

      return [
        incidente.titulo,
        incidente.categoria?.nombre,
        incidente.ubicacion?.comuna,
        incidente.id,
      ].some((valor) => normalizar(valor).includes(termino))
    })
  }, [incidentes, cargando, error, termino])

  const marcadores = useMemo(
    () => mapearIncidentesAMarcadores(resultados),
    [resultados],
  )

  const sinCoordenadas = resultados.length - marcadores.length
  const hayFiltros = contarFiltrosActivos(filtros) > 0 || Boolean(termino)

  function limpiarTodo() {
    setBusqueda('')
    restablecerFiltros()
  }

  return (
    <section
      className="inicio-admin"
      aria-labelledby="inicio-admin-titulo"
    >
      <header className="inicio-admin-encabezado">
        <div>
          <p className="inicio-admin-etiqueta">Panel administrativo</p>
          <h1 id="inicio-admin-titulo">Inicio</h1>
          <p>
            Bienvenido, {user?.nombre || 'Administrador'}. Consulta los
            reportes y su ubicación en La Araucanía.
          </p>
        </div>

        <Link className="inicio-admin-boton-principal" to="/incidentes">
          Gestionar incidentes
        </Link>
      </header>

      <div className="inicio-admin-filtros-contenedor">
        <div className="inicio-admin-buscador">
          <label htmlFor="inicio-admin-busqueda">Buscar incidentes</label>
          <input
            id="inicio-admin-busqueda"
            type="search"
            placeholder="Buscar por título, folio, categoría o comuna…"
            value={busqueda}
            onChange={(event) => setBusqueda(event.target.value)}
          />
        </div>

        <IncidentFilterBar
          filtros={filtros}
          ciudades={CIUDADES_INCIDENTES}
          estados={estados}
          categorias={categorias}
          onChange={cambiarFiltros}
          onLimpiar={limpiarTodo}
          hayFiltrosExternos={Boolean(termino)}
          defaultExpanded
          disabled={cargando}
          titulo="Filtros"
          ariaLabel="Filtros de incidentes"
          idPrefix="inicio-admin-filtros"
          className="inicio-admin-filter-bar"
        />
      </div>

      <div className="inicio-admin-distribucion">
        <div className="inicio-admin-resultados" aria-busy={cargando}>
          {cargando ? (
            <EstadoVistaMensaje
              tipo="loading"
              mensaje="Cargando incidentes…"
            />
          ) : error ? (
            <EstadoVistaMensaje
              tipo="error"
              titulo="No se pudieron cargar los incidentes"
              mensaje={error.mensaje}
            >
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
          ) : resultados.length === 0 ? (
            <EstadoVistaMensaje
              tipo="empty"
              titulo="No hay incidentes para mostrar"
              mensaje={
                hayFiltros
                  ? 'Prueba con otros filtros o restablece la búsqueda.'
                  : 'Los reportes disponibles aparecerán aquí.'
              }
            />
          ) : (
            <ul className="inicio-admin-lista">
              {resultados.map((incidente) => (
                <li
                  key={incidente.id}
                  className={`inicio-admin-tarjeta inicio-admin-tarjeta--${obtenerVarianteEstado(incidente.estado?.nombre)}`}
                >
                  <article>
                    <div className="inicio-admin-tarjeta-cabecera">
                      <h2>{texto(incidente.titulo)}</h2>
                      <EstadoIncidenteBadge nombre={incidente.estado?.nombre} />
                    </div>

                    <p className="inicio-admin-meta">
                      {texto(incidente.ubicacion?.comuna)}
                      {' · '}
                      {fecha(incidente.fechaCreacion)}
                    </p>

                    {incidente.descripcion?.trim() && (
                      <p className="inicio-admin-descripcion">
                        {incidente.descripcion}
                      </p>
                    )}

                    <dl className="inicio-admin-datos">
                      <div>
                        <dt>Categoría</dt>
                        <dd>{texto(incidente.categoria?.nombre)}</dd>
                      </div>
                      <div>
                        <dt>Prioridad</dt>
                        <dd>
                          <PrioridadIncidenteBadge
                            nivel={incidente.nivelPrioridad}
                          />
                        </dd>
                      </div>
                    </dl>

                    <footer className="inicio-admin-tarjeta-pie">
                      <p>Folio: {incidente.id}</p>
                      <Link
                        to={`/incidentes/${encodeURIComponent(incidente.id)}`}
                        aria-label={`Ver detalle de ${texto(incidente.titulo)}, folio ${incidente.id}`}
                      >
                        Ver detalle
                      </Link>
                    </footer>
                  </article>
                </li>
              ))}
            </ul>
          )}
        </div>

        <aside
          className="inicio-admin-panel-mapa"
          aria-labelledby="inicio-admin-mapa-titulo"
          aria-busy={cargando}
        >
          <div className="inicio-admin-mapa-encabezado">
            <span className="inicio-admin-mapa-distintivo">
              La Araucanía
            </span>
            <h2 id="inicio-admin-mapa-titulo">Mapa territorial</h2>
            <p>Ubicación de los incidentes de la selección actual.</p>
          </div>

          {cargando ? (
            <p className="inicio-admin-mapa-aviso" role="status">
              Actualizando el mapa…
            </p>
          ) : error ? (
            <p className="inicio-admin-mapa-aviso">
              El mapa estará disponible cuando se recuperen los incidentes.
            </p>
          ) : (
            <>
              <IncidentMap
                markers={marcadores}
                className="inicio-admin-mapa"
              />

              <p className="inicio-admin-mapa-aviso" role="status">
                {marcadores.length === 0
                  ? 'No hay incidentes con coordenadas válidas.'
                  : `${marcadores.length} incidente(s) con ubicación.`}
              </p>

              {sinCoordenadas > 0 && (
                <p className="inicio-admin-mapa-aviso">
                  {sinCoordenadas} incidente(s) sin coordenadas válidas
                  permanecen disponibles en el listado.
                </p>
              )}

              <p className="inicio-admin-mapa-aviso">
                El mapa incluye todas las coincidencias de la búsqueda.
              </p>
            </>
          )}

          <Link className="inicio-admin-enlace-mapa" to="/mapa">
            Abrir mapa de incidentes →
          </Link>
        </aside>
      </div>
    </section>
  )
}

export function DashboardPage() {
  const { user, isAuthenticated, isLoading, isAdmin } = useAuth()

  if (isLoading) {
    return <p role="status">Cargando sesión…</p>
  }

  if (!isAuthenticated || !isAdmin || !user) {
    return <p role="status">Se requiere una sesión de Administrador.</p>
  }

  return <ContenidoInicioAdministrador key={user.id} />
}
