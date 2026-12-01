import { useId, type ReactNode } from 'react'
import type { useInicioCiudadano } from '../../hooks/useInicioCiudadano'
import { REGIONES_COMUNAS } from '../../config/regionesComunas'
import { IncidentFilterBar } from '../../components/incidentes/IncidentFilterBar'
import { CIUDADES_INCIDENTES } from '../../config/ciudadesIncidentes'
import { Link } from 'react-router-dom'
import { EstadoIncidenteBadge } from '../../components/ui/EstadoIncidenteBadge'
import { EstadoVistaMensaje } from '../../components/ui/EstadoVistaMensaje'
import { obtenerVarianteEstado } from '../../components/ui/incidenteIndicadores.utils'
import { PrioridadIncidenteBadge } from '../../components/ui/PrioridadIncidenteBadge'
import { useIncidentes } from '../../hooks/useIncidentes'
import type { Incidente } from '../../types/incidente'
import './IncidentesPage.css'

function texto(valor?: string | null): string {
  return valor?.trim() || 'Sin información'
}

function mostrarFecha(valor?: string | null): string {
  if (!valor) return 'Sin fecha'

  const fecha = new Date(valor)

  if (Number.isNaN(fecha.getTime())) return 'Sin fecha'

  return new Intl.DateTimeFormat('es-CL', {
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(fecha)
}

const COLUMNAS = {
  incidente: 'Incidente',
  categoria: 'Categoría',
  comuna: 'Comuna',
  prioridad: 'Prioridad',
  estado: 'Estado',
  fecha: 'Fecha de creación',
  acciones: 'Acciones',
} as const

function CeldaIncidente({
  columna,
  prefijo,
  filaId,
  children,
}: {
  columna: Exclude<keyof typeof COLUMNAS, 'incidente'>
  prefijo: string
  filaId: string
  children: ReactNode
}) {
  return (
    <td
      role="cell"
      className={`incidente-celda incidente-celda--${columna}`}
      headers={`${prefijo}-${columna} ${filaId}`}
    >
      <span className="incidente-etiqueta-celda" aria-hidden="true">
        {COLUMNAS[columna]}
      </span>
      {children}
    </td>
  )
}

function TablaIncidentes({ incidentes }: { incidentes: Incidente[] }) {
  const prefijo = useId()
  const captionId = `${prefijo}-titulo`

  return (
    <div className="incidentes-tabla-contenedor">
      <table className="incidentes-tabla" role="table" aria-labelledby={captionId}>
        <caption id={captionId}>Listado administrativo de incidentes</caption>

        <thead role="rowgroup">
          <tr role="row">
            {Object.entries(COLUMNAS).map(([clave, etiqueta]) => (
              <th key={clave} id={`${prefijo}-${clave}`} scope="col" role="columnheader">
                {etiqueta}
              </th>
            ))}
          </tr>
        </thead>

        <tbody role="rowgroup">
          {incidentes.map((incidente, indice) => {
            const filaId = `${prefijo}-fila-${indice}`
            return (
              <tr key={incidente.id} data-incidente-id={incidente.id} role="row">
                <th
                  id={filaId}
                  className="incidente-cabecera-fila"
                  headers={`${prefijo}-incidente`}
                  scope="row"
                  role="rowheader"
                >
                  <span className="incidente-titulo">{texto(incidente.titulo)}</span>
                  <span className="incidente-folio">Folio: {incidente.id}</span>
                </th>

                <CeldaIncidente columna="categoria" prefijo={prefijo} filaId={filaId}>
                  {texto(incidente.categoria?.nombre)}
                </CeldaIncidente>

                <CeldaIncidente columna="comuna" prefijo={prefijo} filaId={filaId}>
                  {texto(incidente.ubicacion?.comuna)}
                </CeldaIncidente>

                <CeldaIncidente columna="prioridad" prefijo={prefijo} filaId={filaId}>
                  <PrioridadIncidenteBadge nivel={incidente.nivelPrioridad} />
                </CeldaIncidente>

                <CeldaIncidente columna="estado" prefijo={prefijo} filaId={filaId}>
                  <EstadoIncidenteBadge nombre={incidente.estado?.nombre} />
                </CeldaIncidente>

                <CeldaIncidente columna="fecha" prefijo={prefijo} filaId={filaId}>
                  {mostrarFecha(incidente.fechaCreacion)}
                </CeldaIncidente>

                <CeldaIncidente columna="acciones" prefijo={prefijo} filaId={filaId}>
                  <Link
                    className="ui-btn ui-btn--primary incidente-ver"
                    to={`/incidentes/${encodeURIComponent(incidente.id)}`}
                    aria-label={`Ver detalle de ${texto(incidente.titulo)}`}
                  >
                    Ver detalle
                  </Link>
                </CeldaIncidente>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

export function IncidentesPage() {
  const {
    incidentes,
    incidentesPagina,
    cargando,
    error,
    reintentar,
    filtros,
    estados,
    categorias,
    hayFiltros,
    cambiarFiltros,
    restablecerFiltros,
    paginaActual,
    totalPaginas,
    totalResultados,
    desde,
    hasta,
    puedeRetroceder,
    puedeAvanzar,
    paginaAnterior,
    paginaSiguiente,
  } = useIncidentes()

  const resumen = {
    nuevos: 0,
    asignados: 0,
    atencion: 0,
    cerrados: 0,
  }

  if (!cargando && !error) {
    for (const incidente of incidentes) {
      switch (obtenerVarianteEstado(incidente.estado?.nombre)) {
        case 'nuevo':
          resumen.nuevos += 1
          break
        case 'asignado':
          resumen.asignados += 1
          break
        case 'atencion':
          resumen.atencion += 1
          break
        case 'cerrado':
          resumen.cerrados += 1
          break
      }
    }
  }

  const tarjetas = [
    {
      clave: 'nuevos',
      cantidad: resumen.nuevos,
      etiqueta: 'Nuevos / en revisión',
    },
    {
      clave: 'asignados',
      cantidad: resumen.asignados,
      etiqueta: 'Validados / asignados',
    },
    {
      clave: 'atencion',
      cantidad: resumen.atencion,
      etiqueta: 'En atención',
    },
    {
      clave: 'cerrados',
      cantidad: resumen.cerrados,
      etiqueta: 'Resueltos / cerrados',
    },
  ]

  return (
    <section
      className="incidentes-pagina"
      aria-labelledby="incidentes-titulo"
    >
      <header className="incidentes-encabezado">
        <p className="incidentes-etiqueta">Panel administrativo</p>
        <h1 id="incidentes-titulo">Gestión de incidentes</h1>
        <p>Revisa y realiza el seguimiento de los reportes ciudadanos.</p>
      </header>

      <div
        className="incidentes-indicadores"
        role="group"
        aria-label="Resumen de los resultados actuales"
        aria-busy={cargando}
      >
        {tarjetas.map((tarjeta) => (
          <div
            key={tarjeta.clave}
            className={`incidentes-indicador incidentes-indicador--${tarjeta.clave}`}
          >
            <strong>
              {cargando || error ? '—' : tarjeta.cantidad}
            </strong>
            <span>{tarjeta.etiqueta}</span>
          </div>
        ))}
      </div>

      <p className="incidentes-nota-resumen">
        Resumen de todos los resultados de la consulta actual, antes de
        paginar. Los estados rechazados u otros no se incluyen en estas
        cuatro tarjetas.
      </p>

      <IncidentFilterBar
        filtros={filtros}
        ciudades={CIUDADES_INCIDENTES}
        estados={estados}
        categorias={categorias}
        onChange={cambiarFiltros}
        onLimpiar={restablecerFiltros}
        defaultExpanded
        titulo="Filtros de incidentes"
        ariaLabel="Filtros de incidentes"
        idPrefix="incidentes-admin-filtros"
        className="incidentes-filtros-barra"
        disabled={cargando}
      />

      <div aria-busy={cargando}>
        {cargando ? (
          <EstadoVistaMensaje
            tipo="loading"
            mensaje="Cargando incidentes…"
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
            titulo={hayFiltros
              ? 'No se encontraron coincidencias con los filtros aplicados'
              : 'No hay incidentes disponibles'}
            mensaje={
              hayFiltros
                ? 'Ajusta los criterios o usa Limpiar filtros en la barra.'
                : 'Los incidentes registrados aparecerán en este listado.'
            }
          />
        ) : (
          <TablaIncidentes incidentes={incidentesPagina} />
        )}
      </div>

      <nav
        className="incidentes-paginacion"
        aria-label="Paginación de incidentes"
      >
        <p className="incidentes-resumen" role="status">
          {cargando
            ? 'Consultando resultados…'
            : error
              ? 'Resultados no disponibles.'
              : totalResultados === 0
                ? '0 resultados'
                : `Mostrando ${desde}–${hasta} de ${totalResultados} incidentes`}
        </p>

        <div className="incidentes-paginacion-controles">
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
    </section>
  )
}

// Catálogo compatible con las agrupaciones del servicio de incidentes (#315).
const ciudadesCiudadano = (REGIONES_COMUNAS.find(region => region.nombre === 'La Araucanía')?.comunas ?? []).map(ciudad => ({
  ciudad,
  comunas: CIUDADES_INCIDENTES.find(opcion => opcion.ciudad === ciudad)?.comunas ?? [ciudad],
}))

type PropsFiltrosCiudadano = Pick<ReturnType<typeof useInicioCiudadano>,
  'vista' | 'filtros' | 'estados' | 'categorias' | 'busqueda' | 'cambiarBusqueda' |
  'cambiarVista' | 'cambiarFiltros' | 'limpiarFiltros'>

export function FiltrosIncidentesCiudadano(props: PropsFiltrosCiudadano) {
  return (
    <div className="inicio-ciudadano-filtros">
      <div className="inicio-ciudadano-vistas" role="group" aria-label="Reportes que deseas consultar">
        <button type="button" aria-pressed={props.vista === 'todos'} onClick={() => props.cambiarVista('todos')}>Todos</button>
        <button type="button" aria-pressed={props.vista === 'mis-reportes'} onClick={() => props.cambiarVista('mis-reportes')}>Mis reportes</button>
      </div>
      <div className="inicio-ciudadano-buscador">
        <label htmlFor="inicio-ciudadano-busqueda">Buscar reportes</label>
        <input id="inicio-ciudadano-busqueda" type="search" value={props.busqueda}
          placeholder="Buscar por categoría o comuna" onChange={event => props.cambiarBusqueda(event.target.value)} />
      </div>
      <IncidentFilterBar filtros={props.filtros} ciudades={ciudadesCiudadano}
        estados={props.estados} categorias={props.categorias} onChange={props.cambiarFiltros}
        onLimpiar={props.limpiarFiltros} defaultExpanded />
    </div>
  )
}
