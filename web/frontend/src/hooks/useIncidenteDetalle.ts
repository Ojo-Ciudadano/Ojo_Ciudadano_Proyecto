
import { useEffect, useRef, useState } from 'react'
import { obtenerIncidenteDetalle } from '../services/incidentes.service'
import type { Incidente } from '../types/incidente'
import type {
  AsignacionActiva,
  IncidenteDetalle,
} from '../types/incidenteDetalle'

export interface ErrorDetalle {
  mensaje: string
  permiteReintentar: boolean
  accesoDenegado?: boolean
}

interface ResultadoConsulta {
  clave: string
  incidente: IncidenteDetalle | null
  error: ErrorDetalle | null
  noEncontrado: boolean
}

export function interpretarErrorDetalleIncidente(error: unknown): {
  error: ErrorDetalle | null
  noEncontrado: boolean
} {
  const candidato =
    typeof error === 'object' && error !== null
      ? (error as {
          statusCode?: unknown
          status?: unknown
          response?: { status?: unknown } | null
        })
      : null

  const statusCode = Number(
    candidato?.statusCode ?? candidato?.response?.status ?? candidato?.status,
  )

  if (statusCode === 404) {
    return { error: null, noEncontrado: true }
  }

  if (statusCode === 400) {
    return {
      error: {
        mensaje: 'El identificador del incidente no es válido.',
        permiteReintentar: false,
      },
      noEncontrado: false,
    }
  }

  if (statusCode === 401) {
    return {
      error: {
        mensaje: 'Tu sesión no es válida. Ingresa nuevamente.',
        permiteReintentar: false,
      },
      noEncontrado: false,
    }
  }

  if (statusCode === 403) {
    return {
      error: {
        mensaje: 'No tienes permisos para consultar este incidente.',
        permiteReintentar: false,
        accesoDenegado: true,
      },
      noEncontrado: false,
    }
  }

  return {
    error: {
      mensaje: 'No se pudo cargar el incidente. Inténtalo nuevamente.',
      permiteReintentar: true,
    },
    noEncontrado: false,
  }
}

export function useIncidenteDetalle(id: string | undefined) {
  const [intento, setIntento] = useState(0)
  const [resultado, setResultado] =
    useState<ResultadoConsulta | null>(null)

  const [actualizando, setActualizando] = useState(false)
  const [errorActualizacion, setErrorActualizacion] =
    useState<ErrorDetalle | null>(null)

  const solicitudRef = useRef(0)
  const controllerRef = useRef<AbortController | null>(null)

  const idNormalizado = id?.trim() ?? ''
  const claveConsulta = JSON.stringify([idNormalizado, intento])

  useEffect(() => {
    const controller = new AbortController()
    const numeroSolicitud = ++solicitudRef.current
    setErrorActualizacion(null)
    controllerRef.current = controller

    async function cargarDetalle() {
      if (!idNormalizado) {
        setResultado({
          clave: claveConsulta,
          incidente: null,
          error: {
            mensaje: 'El identificador del incidente no es válido.',
            permiteReintentar: false,
          },
          noEncontrado: false,
        })
        return
      }

      try {
        const incidente = await obtenerIncidenteDetalle(
          idNormalizado,
          controller.signal,
        )

        if (
          controller.signal.aborted ||
          numeroSolicitud !== solicitudRef.current
        ) {
          return
        }

        setResultado({
          clave: claveConsulta,
          incidente,
          error: null,
          noEncontrado: false,
        })
      } catch (error: unknown) {
        if (
          controller.signal.aborted ||
          numeroSolicitud !== solicitudRef.current
        ) {
          return
        }

        const fallo = interpretarErrorDetalleIncidente(error)

        setResultado({
          clave: claveConsulta,
          incidente: null,
          ...fallo,
        })
      }
    }

    void cargarDetalle()

    return () => {
      controller.abort()

      if (controllerRef.current === controller) {
        controllerRef.current = null
      }
    }
  }, [idNormalizado, claveConsulta])

  const resultadoActual =
    resultado?.clave === claveConsulta ? resultado : null

  async function recargarDetalle(
    opciones?: { porConflicto?: boolean },
  ): Promise<void> {
    if (!idNormalizado) {
      setErrorActualizacion({
        mensaje: 'Falta el identificador del incidente.',
        permiteReintentar: false,
      })
      return
    }

    // Invalida y cancela cualquier consulta anterior.
    const numeroSolicitud = ++solicitudRef.current

    controllerRef.current?.abort()

    const controller = new AbortController()
    controllerRef.current = controller

    setActualizando(true)
    setErrorActualizacion(null)

    try {
      const actualizado = await obtenerIncidenteDetalle(
        idNormalizado,
        controller.signal,
      )

      if (
        controller.signal.aborted ||
        numeroSolicitud !== solicitudRef.current
      ) {
        return
      }

      setResultado((actual) => {
        if (
          !actual ||
          actual.clave !== claveConsulta ||
          actual.incidente?.id !== actualizado.id
        ) {
          return actual
        }

        return {
          ...actual,
          incidente: actualizado,
          error: null,
          noEncontrado: false,
        }
      })
    } catch (error: unknown) {
      if (
        controller.signal.aborted ||
        numeroSolicitud !== solicitudRef.current
      ) {
        return
      }

      const fallo = interpretarErrorDetalleIncidente(error)

      setErrorActualizacion({
        mensaje: opciones?.porConflicto
          ? `Se produjo un conflicto y no se pudo consultar el estado actual del incidente. ${fallo.error?.mensaje ?? 'Inténtalo nuevamente.'}`
          : fallo.noEncontrado
            ? 'El incidente ya no está disponible para actualizar su información.'
            : `El cambio fue confirmado, pero no se pudo actualizar el detalle. ${fallo.error?.mensaje ?? 'Inténtalo nuevamente.'}`,
        permiteReintentar: fallo.noEncontrado
          ? false
          : fallo.error?.permiteReintentar ?? true,
      })
    } finally {
      if (numeroSolicitud === solicitudRef.current) {
        setActualizando(false)

        if (controllerRef.current === controller) {
          controllerRef.current = null
        }
      }
    }
  }

  function reintentar() {
    setErrorActualizacion(null)
    setIntento((actual) => actual + 1)
  }
  function actualizarEstadoConfirmado(confirmado: Incidente) {
    const estadoIdConfirmado = confirmado.estadoId

    if (
      typeof estadoIdConfirmado !== 'string' ||
      !estadoIdConfirmado.trim()
    ) {
      throw new Error(
        'El servidor no devolvió un identificador de estado válido.',
      )
    }

    setResultado((actual) => {
      if (
        !actual ||
        actual.clave !== claveConsulta ||
        !actual.incidente ||
        actual.incidente.id !== confirmado.id
      ) {
        return actual
      }

      return {
        ...actual,
        incidente: {
          ...actual.incidente,
          estadoId: estadoIdConfirmado,
          estado: confirmado.estado,
          fechaActualizacion:
            confirmado.fechaActualizacion ??
            actual.incidente.fechaActualizacion,
          historial: null,
          historialVersion:
            (actual.incidente.historialVersion ?? 0) + 1,
        },
      }
    })

    return recargarDetalle()
  }

  function actualizarAsignacionConfirmada(
    asignacion: AsignacionActiva,
  ) {
    setResultado((actual) => {
      if (
        !actual ||
        actual.clave !== claveConsulta ||
        !actual.incidente ||
        actual.incidente.id !== asignacion.incidenteId ||
        !asignacion.activa
      ) {
        return actual
      }

      return {
        ...actual,
        incidente: {
          ...actual.incidente,
          asignacionActiva: asignacion,
          historial: null,
          historialVersion:
            (actual.incidente.historialVersion ?? 0) + 1,
        },
      }
    })

    return recargarDetalle()
  }

  function actualizarPrioridadConfirmada(confirmado: Incidente) {
    const prioridad = confirmado.nivelPrioridad

    if (
      typeof prioridad !== 'number' ||
      !Number.isInteger(prioridad) ||
      prioridad < 1 ||
      prioridad > 5
    ) {
      throw new Error(
        'El servidor no devolvió una prioridad válida.',
      )
    }

    setResultado((actual) => {
      if (
        !actual ||
        actual.clave !== claveConsulta ||
        !actual.incidente ||
        actual.incidente.id !== confirmado.id
      ) {
        return actual
      }

      return {
        ...actual,
        incidente: {
          ...actual.incidente,
          nivelPrioridad: prioridad,
          fechaActualizacion:
            confirmado.fechaActualizacion ??
            actual.incidente.fechaActualizacion,
          historial: null,
          historialVersion:
            (actual.incidente.historialVersion ?? 0) + 1,
        },
      }
    })

    return recargarDetalle()
  }

  return {
    incidente: resultadoActual?.incidente ?? null,
    cargando: resultadoActual === null,
    error: resultadoActual?.error ?? null,
    noEncontrado: resultadoActual?.noEncontrado ?? false,
    actualizando,
    errorActualizacion,
    reintentar,
    actualizarEstadoConfirmado,
    actualizarAsignacionConfirmada,
    actualizarPrioridadConfirmada,
    recargarDetalle,
  }
}
