
import { useState } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import { EstadoVistaMensaje } from '../../components/ui/EstadoVistaMensaje'
import { useAuth } from '../../contexts/AuthContext'
import type { UseNotificacionesResult } from '../../hooks/useNotificaciones'
import {
  interpretarFecha,
  mostrarFecha,
  texto,
} from '../../utils/notificacionesFormato'
import './NotificacionesPage.css'

type FiltroNotificaciones = 'todas' | 'no-leidas'

export function NotificacionesPage() {
  const { isAuthenticated, isLoading } = useAuth()
  const [filtro, setFiltro] = useState<FiltroNotificaciones>('todas')

  const {
    notificaciones,
    noLeidas,
    cargando,
    error,
    errorAccion,
    marcandoIds,
    marcandoTodas,
    reintentar,
    marcarComoLeida,
    marcarTodasComoLeidas,
  } = useOutletContext<UseNotificacionesResult>()

  const consultando = isLoading || cargando

  const notificacionesVisibles =
    filtro === 'no-leidas'
      ? notificaciones.filter((notificacion) => !notificacion.leido)
      : notificaciones

  return (
    <section
      className="notificaciones-pagina"
      aria-labelledby="notificaciones-titulo"
    >
      <header className="notificaciones-encabezado">
        <div
          className="notificaciones-icono"
          aria-hidden="true"
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" />
            <path d="M10 21h4" />
          </svg>
        </div>

        <div>
          <h1 id="notificaciones-titulo">Notificaciones</h1>
          <p>
            Consulta los avisos y las actualizaciones asociados a tu cuenta.
          </p>
        </div>
      </header>

      <div aria-busy={consultando}>
        {consultando ? (
          <EstadoVistaMensaje
            tipo="loading"
            mensaje="Cargando notificaciones..."
          />
        ) : !isAuthenticated ? (
          <EstadoVistaMensaje
            tipo="empty"
            mensaje="Inicia sesión para consultar tus notificaciones."
          />
        ) : error && notificaciones.length === 0 ? (
          <EstadoVistaMensaje
            tipo="error"
            titulo="No se pudieron cargar las notificaciones"
            mensaje={error}
          >
            <button
              type="button"
              className="ui-btn ui-btn--danger"
              onClick={reintentar}
            >
              Reintentar
            </button>
          </EstadoVistaMensaje>
        ) : (
          <>
            {error && notificaciones.length > 0 && (
              <div
                className="notificaciones-error"
                role="alert"
              >
                <p>
                  No se pudieron actualizar las notificaciones.
                  Se muestran los datos cargados anteriormente.
                </p>
                <button
                  type="button"
                  className="ui-btn ui-btn--danger"
                  onClick={reintentar}
                >
                  Reintentar
                </button>
              </div>
            )}

            <div className="notificaciones-controles">
              <div
                className="notificaciones-filtros"
                role="group"
                aria-label="Filtrar notificaciones"
              >
                <button
                  type="button"
                  className={`notificaciones-filtro ${
                    filtro === 'todas' ? 'activo' : ''
                  }`}
                  aria-pressed={filtro === 'todas'}
                  onClick={() => setFiltro('todas')}
                >
                  Todas
                  <span>{notificaciones.length}</span>
                </button>

                <button
                  type="button"
                  className={`notificaciones-filtro ${
                    filtro === 'no-leidas' ? 'activo' : ''
                  }`}
                  aria-pressed={filtro === 'no-leidas'}
                  onClick={() => setFiltro('no-leidas')}
                >
                  No leídas
                  <span>{noLeidas}</span>
                </button>
              </div>

              <button
                type="button"
                className="notificaciones-marcar-todas"
                onClick={() => void marcarTodasComoLeidas()}
                disabled={
                  noLeidas === 0 ||
                  marcandoTodas ||
                  marcandoIds.size > 0
                }
              >
                {marcandoTodas
                  ? 'Marcando todas...'
                  : 'Marcar todas como leídas'}
              </button>
            </div>

            {errorAccion && (
              <div
                className="notificaciones-error-accion"
                role="alert"
              >
                {errorAccion}
              </div>
            )}

            {notificacionesVisibles.length === 0 ? (
              <EstadoVistaMensaje
                tipo="empty"
                titulo={
                  filtro === 'no-leidas'
                    ? 'No tienes notificaciones sin leer'
                    : 'No tienes notificaciones'
                }
                mensaje={
                  filtro === 'no-leidas'
                    ? '¡Estás al día! No hay notificaciones pendientes.'
                    : 'Cuando haya avisos para tu cuenta, aparecerán aquí.'
                }
              />
            ) : (
              <ol
                className="notificaciones-lista"
                aria-label="Notificaciones de tu cuenta"
              >
                {notificacionesVisibles.map((notificacion) => {
                  const fecha = interpretarFecha(notificacion.fecha)
                  const referencia = texto(
                    notificacion.incidenteId,
                  ).trim()
                  const marcando = marcandoIds.has(notificacion.id)

                  return (
                    <li
                      key={notificacion.id}
                      className={`notificaciones-tarjeta ${
                        notificacion.leido ? 'leida' : 'no-leida'
                      }`}
                      data-notificacion-id={notificacion.id}
                    >
                      <article>
                        <div className="notificaciones-tarjeta-encabezado">
                          <span
                            className={`notificaciones-estado ${
                              notificacion.leido
                                ? 'estado-leida'
                                : 'estado-no-leida'
                            }`}
                          >
                            {notificacion.leido
                              ? 'Leída'
                              : 'No leída'}
                          </span>
                        </div>

                        <h2>
                          {texto(notificacion.mensaje) ||
                            'Mensaje no disponible.'}
                        </h2>

                        <dl className="notificaciones-datos">
                          <div>
                            <dt>Fecha</dt>
                            <dd>
                              {fecha ? (
                                <time dateTime={fecha.toISOString()}>
                                  {mostrarFecha(fecha)}
                                </time>
                              ) : (
                                'Fecha no disponible'
                              )}
                            </dd>
                          </div>

                          {referencia && (
                            <div>
                              <dt>Incidente de referencia</dt>
                              <dd className="notificaciones-referencia">
                                {referencia}
                              </dd>
                            </div>
                          )}
                        </dl>

                        <div className="notificaciones-acciones">
                          {referencia && (
                            <Link
                              className="notificaciones-enlace-incidente"
                              to={`/incidentes/${encodeURIComponent(referencia)}`}
                            >
                              Ver incidente
                            </Link>
                          )}

                          {!notificacion.leido && (
                            <button
                              type="button"
                              className="notificaciones-marcar-leida"
                              onClick={() =>
                                void marcarComoLeida(notificacion.id)
                              }
                              disabled={marcando || marcandoTodas}
                            >
                              {marcando
                                ? 'Marcando...'
                                : 'Marcar como leída'}
                            </button>
                          )}
                        </div>
                      </article>
                    </li>
                  )
                })}
              </ol>
            )}
          </>
        )}
      </div>
    </section>
  )
}
