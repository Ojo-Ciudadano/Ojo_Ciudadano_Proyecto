
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react'
import axios from 'axios'
import { useAuth } from '../contexts/AuthContext'
import { useNotification } from '../components/notifications/NotificationProvider'
import {
  getSessionEpoch,
  subscribeSessionChanges,
} from '../services/api'
import { obtenerNotificaciones } from '../services/notificaciones.service'
import type { Notificacion } from '../types/notificacion'

const INTERVALO_POLLING = 30_000

interface EstadoNotificaciones {
  sesion: string
  notificaciones: Notificacion[]
  cargando: boolean
  error: string | null
}

export interface UseNotificacionesResult {
  notificaciones: Notificacion[]
  noLeidas: number
  cargando: boolean
  error: string | null
  reintentar: () => void
}

function obtenerMensajeError(err: unknown): string {
  if (err instanceof Error && err.message) {
    return err.message
  }

  if (
    typeof err === 'object' &&
    err !== null &&
    'message' in err &&
    typeof err.message === 'string'
  ) {
    return err.message
  }

  return 'No fue posible cargar las notificaciones.'
}

export function useNotificaciones(): UseNotificacionesResult {
  const { user, isAuthenticated, isLoading } = useAuth()
  const { showNotification } = useNotification()

  const sessionEpoch = useSyncExternalStore(
    subscribeSessionChanges,
    getSessionEpoch,
    () => 0,
  )

  const sesionActiva =
    !isLoading && isAuthenticated && Boolean(user)

  const claveSesion = sesionActiva
    ? `${sessionEpoch}:${user?.id}`
    : ''

  const [estado, setEstado] = useState<EstadoNotificaciones>({
    sesion: '',
    notificaciones: [],
    cargando: false,
    error: null,
  })

  const [intento, setIntento] = useState(0)

  const idsConocidos = useRef<Set<string>>(new Set())
  const sesionReferencias = useRef('')
  const primeraConsultaExitosa = useRef(false)

  useEffect(() => {
    if (!claveSesion) {
      idsConocidos.current.clear()
      sesionReferencias.current = ''
      primeraConsultaExitosa.current = false
      return
    }

    // Reiniciar la línea base solamente cuando cambia la sesión.
    // Un reintento no debe borrar las notificaciones ya conocidas.
    if (sesionReferencias.current !== claveSesion) {
      idsConocidos.current.clear()
      sesionReferencias.current = claveSesion
      primeraConsultaExitosa.current = false
    }

    const controller = new AbortController()
    let vigente = true
    let solicitudEnCurso = false
    let intervalo: ReturnType<typeof setInterval> | null = null

    const tieneDocumento = typeof document !== 'undefined'

    setEstado((anterior) => ({
      sesion: claveSesion,
      notificaciones:
        anterior.sesion === claveSesion
          ? anterior.notificaciones
          : [],
      cargando: true,
      error: null,
    }))

    const consultar = async () => {
      if (
        !vigente ||
        solicitudEnCurso ||
        controller.signal.aborted ||
        getSessionEpoch() !== sessionEpoch
      ) {
        return
      }

      solicitudEnCurso = true

      try {
        const resultado = await obtenerNotificaciones(
          controller.signal,
        )

        if (
          !vigente ||
          controller.signal.aborted ||
          getSessionEpoch() !== sessionEpoch
        ) {
          return
        }

        const idsActuales = new Set(
          resultado.map((notificacion) => notificacion.id),
        )

        if (primeraConsultaExitosa.current) {
          const nuevas = resultado.filter(
            (notificacion) =>
              !idsConocidos.current.has(notificacion.id),
          )

          if (nuevas.length === 1) {
            showNotification(
              'Tienes una notificación nueva.',
              'info',
            )
          } else if (nuevas.length > 1) {
            showNotification(
              `Tienes ${nuevas.length} notificaciones nuevas.`,
              'info',
            )
          }
        } else {
          // La primera consulta exitosa establece la línea base.
          // No se muestran toast por notificaciones anteriores.
          primeraConsultaExitosa.current = true
        }

        idsConocidos.current = new Set([
          ...idsConocidos.current,
          ...idsActuales,
        ])

        setEstado({
          sesion: claveSesion,
          notificaciones: resultado,
          cargando: false,
          error: null,
        })
      } catch (err: unknown) {
        if (
          !vigente ||
          controller.signal.aborted ||
          axios.isCancel(err) ||
          getSessionEpoch() !== sessionEpoch
        ) {
          return
        }

        setEstado((anterior) => ({
          sesion: claveSesion,
          notificaciones:
            anterior.sesion === claveSesion
              ? anterior.notificaciones
              : [],
          cargando: false,
          error: obtenerMensajeError(err),
        }))
      } finally {
        solicitudEnCurso = false
      }
    }

    const iniciarPolling = () => {
      if (intervalo !== null) {
        clearInterval(intervalo)
      }

      intervalo = setInterval(() => {
        void consultar()
      }, INTERVALO_POLLING)
    }

    const detenerPolling = () => {
      if (intervalo !== null) {
        clearInterval(intervalo)
        intervalo = null
      }
    }

    const manejarVisibilidad = () => {
      if (!tieneDocumento) {
        return
      }

      if (document.visibilityState === 'hidden') {
        detenerPolling()
        return
      }

      void consultar()
      iniciarPolling()
    }

    // Consulta inicial solamente si la pestaña está visible.
    // Si está oculta, visibilitychange realizará la consulta al volver.
    if (
      !tieneDocumento ||
      document.visibilityState !== 'hidden'
    ) {
      void consultar()
    }

    // El polling y el listener solo se activan en entornos con document.
    if (tieneDocumento) {
      if (document.visibilityState !== 'hidden') {
        iniciarPolling()
      }

      document.addEventListener(
        'visibilitychange',
        manejarVisibilidad,
      )
    }

    return () => {
      vigente = false
      detenerPolling()

      if (tieneDocumento) {
        document.removeEventListener(
          'visibilitychange',
          manejarVisibilidad,
        )
      }

      controller.abort()
    }
  }, [
    claveSesion,
    sessionEpoch,
    intento,
    showNotification,
  ])

  const reintentar = useCallback(() => {
    if (claveSesion) {
      setIntento((actual) => actual + 1)
    }
  }, [claveSesion])

  // No exponer datos pertenecientes a una sesión anterior.
  if (!claveSesion || estado.sesion !== claveSesion) {
    return {
      notificaciones: [],
      noLeidas: 0,
      cargando: Boolean(claveSesion),
      error: null,
      reintentar,
    }
  }

  return {
    notificaciones: estado.notificaciones,
    noLeidas: estado.notificaciones.filter(
      (notificacion) => !notificacion.leido,
    ).length,
    cargando: estado.cargando,
    error: estado.error,
    reintentar,
  }
}
