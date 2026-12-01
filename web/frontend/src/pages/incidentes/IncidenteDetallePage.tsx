import { Link, useLocation, useParams } from 'react-router-dom'
import { EstadoIncidenteBadge } from '../../components/ui/EstadoIncidenteBadge'
import { EstadoVistaMensaje } from '../../components/ui/EstadoVistaMensaje'
import { PrioridadIncidenteBadge } from '../../components/ui/PrioridadIncidenteBadge'
import { useAuth } from '../../contexts/AuthContext'
import { useIncidenteDetalle } from '../../hooks/useIncidenteDetalle'
import type { IncidenteDetalle } from '../../types/incidenteDetalle'
import { AsignacionIncidente } from './AsignacionIncidente'
import { CambioPrioridadIncidente } from './CambioPrioridadIncidente'
import { CambioEstadoIncidente } from './CambioEstadoIncidente'
import { HistorialIncidente } from './HistorialIncidente'
import {
  puedeGestionarIncidente,
  resolverEnlaceRetornoDetalle,
} from './detalleIncidenteAcceso'
import './IncidenteDetallePage.css'
import { GaleriaEvidencias } from '../../components/incidentes/GaleriaEvidencias'

function texto(valor?: string | null): string {
  return valor?.trim() || 'Sin información'
}

function fecha(valor?: string | null): string {
  if (!valor) return 'Sin información'

  const fechaInterpretada = new Date(valor)

  if (Number.isNaN(fechaInterpretada.getTime())) {
    return 'Sin información'
  }

  return new Intl.DateTimeFormat('es-CL', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(fechaInterpretada)
}

function coordenada(valor?: number | null): string {
  return typeof valor === 'number' && Number.isFinite(valor)
    ? String(valor)
    : 'Sin información'
}

function DatosIncidente({ incidente }: { incidente: IncidenteDetalle }) {
  const ubicacion = incidente.ubicacion
  const asignacion = incidente.asignacionActiva

  return (
    <div
      className="detalle-contenido"
      data-incidente-id={incidente.id}
      data-estado-id={incidente.estadoId}
    >
      <header className="detalle-encabezado">
        <p className="detalle-etiqueta">Detalle del incidente</p>
        <h1>{texto(incidente.titulo)}</h1>
        <p className="detalle-folio">Folio: {incidente.id}</p>
      </header>

      <div className="detalle-cuadricula">
        <section
          className="detalle-tarjeta"
          aria-labelledby="detalle-datos"
        >
          <h2 id="detalle-datos">Información general</h2>

          <dl className="detalle-datos">
            <div>
              <dt>Categoría</dt>
              <dd>{texto(incidente.categoria?.nombre)}</dd>
            </div>

            <div>
              <dt>Estado</dt>
              <dd>
                <EstadoIncidenteBadge nombre={incidente.estado?.nombre} />
              </dd>
            </div>

            <div>
              <dt>Prioridad</dt>
              <dd>
                <PrioridadIncidenteBadge nivel={incidente.nivelPrioridad} />
              </dd>
            </div>

            <div>
              <dt>Fecha de creación</dt>
              <dd>{fecha(incidente.fechaCreacion)}</dd>
            </div>

            <div>
              <dt>Última actualización</dt>
              <dd>{fecha(incidente.fechaActualizacion)}</dd>
            </div>
          </dl>
        </section>

        <section
          className="detalle-tarjeta"
          aria-labelledby="detalle-ubicacion"
        >
          <h2 id="detalle-ubicacion">Ubicación</h2>

          <dl className="detalle-datos">
            <div>
              <dt>Región</dt>
              <dd>{texto(ubicacion?.region)}</dd>
            </div>

            <div>
              <dt>Comuna</dt>
              <dd>{texto(ubicacion?.comuna)}</dd>
            </div>

            <div>
              <dt>Sector</dt>
              <dd>{texto(ubicacion?.sector)}</dd>
            </div>

            <div>
              <dt>Dirección de referencia</dt>
              <dd>{texto(ubicacion?.direccionReferencia)}</dd>
            </div>

            <div>
              <dt>Latitud</dt>
              <dd>{coordenada(ubicacion?.latitud)}</dd>
            </div>

            <div>
              <dt>Longitud</dt>
              <dd>{coordenada(ubicacion?.longitud)}</dd>
            </div>
          </dl>
        </section>

        <section
          className="detalle-tarjeta detalle-ancho-completo"
          aria-labelledby="detalle-descripcion"
        >
          <h2 id="detalle-descripcion">Descripción</h2>
          <p className="detalle-descripcion">
            {texto(incidente.descripcion)}
          </p>
        </section>

        <section
          className="detalle-tarjeta"
          aria-labelledby="detalle-reportante"
        >
          <h2 id="detalle-reportante">Reportante</h2>

          <dl className="detalle-datos">
            <div>
              <dt>Identificador del reportante</dt>
              <dd>{texto(incidente.usuarioReportaId)}</dd>
            </div>
          </dl>
        </section>

        <section
          className="detalle-tarjeta"
          aria-labelledby="detalle-asignacion"
        >
          <h2 id="detalle-asignacion">Asignación activa</h2>

          {asignacion?.activa ? (
            <dl className="detalle-datos">
              <div>
                <dt>Identificador del responsable</dt>
                <dd>{texto(asignacion.usuarioAsignadoId)}</dd>
              </div>

              <div>
                <dt>Asignado por</dt>
                <dd>{texto(asignacion.asignadoPorId)}</dd>
              </div>

              <div>
                <dt>Fecha de asignación</dt>
                <dd>{fecha(asignacion.fechaAsignacion)}</dd>
              </div>
            </dl>
          ) : (
            <p className="detalle-sin-asignacion">
              Sin responsable asignado.
            </p>
          )}
        </section>
      </div>

      <GaleriaEvidencias
        key={`galeria-${incidente.id}`}
        incidenteId={incidente.id}
        evidencias={incidente.evidencias}
      />

      <HistorialIncidente
        key={`historial-${incidente.id}`}
        incidenteId={incidente.id}
        historialIncluido={incidente.historial}
        versionHistorial={incidente.historialVersion}
      />
    </div>
  )
}

export function IncidenteDetallePage() {
  const { id } = useParams<{ id: string }>()
  const location = useLocation()
  const { user } = useAuth()

  const esAdmin = puedeGestionarIncidente(user?.roles)
  const retorno = resolverEnlaceRetornoDetalle(location.state, user?.roles)

  const {
    incidente,
    cargando,
    error,
    noEncontrado,
    actualizando,
    errorActualizacion,
    reintentar,
    actualizarEstadoConfirmado,
    actualizarAsignacionConfirmada,
    actualizarPrioridadConfirmada,
    recargarDetalle,
  } = useIncidenteDetalle(id)

  return (
    <section
      className="detalle-pagina"
      aria-label="Detalle del incidente"
    >
      <Link className="detalle-volver" to={retorno.destino}>
        {retorno.etiqueta}
      </Link>

      <div aria-busy={cargando}>
        {cargando ? (
          <EstadoVistaMensaje
            tipo="loading"
            mensaje="Cargando incidente…"
          />
        ) : noEncontrado ? (
          <EstadoVistaMensaje
            tipo="empty"
            headingLevel="h1"
            titulo="Incidente no encontrado"
            mensaje="El incidente solicitado no existe o ya no está disponible."
          />
        ) : error ? (
          <EstadoVistaMensaje
            tipo="error"
            headingLevel="h1"
            titulo={
              error.accesoDenegado
                ? 'Acceso denegado'
                : 'No se pudo consultar el incidente'
            }
            mensaje={error.mensaje}
            dataAccesoDenegado={error.accesoDenegado ? 'true' : undefined}
          >
            {error.permiteReintentar && (
              <button
                type="button"
                className="ui-btn ui-btn--primary"
                onClick={reintentar}
              >
                Reintentar
              </button>
            )}
          </EstadoVistaMensaje>
        ) : incidente ? (
          <>
            <DatosIncidente incidente={incidente} />
            {actualizando && (
              <p role="status" aria-live="polite">
                Actualizando información del incidente…
              </p>
            )}

            {errorActualizacion && (
              <div className="gestion-error" role="alert">
                <p>{errorActualizacion.mensaje}</p>

                {errorActualizacion.permiteReintentar && (
                  <button
                    type="button"
                    className="ui-btn ui-btn--primary"
                    onClick={() => void recargarDetalle()}
                    disabled={actualizando}
                  >
                    {actualizando
                      ? 'Actualizando…'
                      : 'Reintentar actualización'}
                  </button>
                )}
              </div>
            )}

            {esAdmin && (
              <>
                <div className="detalle-gestion-cuadricula">
                  <AsignacionIncidente
                    key={`asignacion-${incidente.id}`}
                    incidente={incidente}
                    alConfirmar={actualizarAsignacionConfirmada}
                  />

                  <CambioPrioridadIncidente
                    key={`prioridad-${incidente.id}`}
                    incidente={incidente}
                    alConfirmar={actualizarPrioridadConfirmada}
                  />
                </div>

                <CambioEstadoIncidente
                  key={incidente.id}
                  incidente={incidente}
                  alConfirmar={actualizarEstadoConfirmado}
                  alConflicto={() =>
                    recargarDetalle({ porConflicto: true })
                  }
                />
              </>
            )}
          </>
        ) : null}
      </div>
    </section>
  )
}
