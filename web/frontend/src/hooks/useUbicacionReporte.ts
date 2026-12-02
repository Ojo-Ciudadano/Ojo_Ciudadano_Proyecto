import { useEffect, useRef, useState } from 'react'
import {
  sonCoordenadasValidas,
  type CoordenadasReporte,
} from '../types/nuevoIncidente'

const OPCIONES_UBICACION_RAPIDA: PositionOptions = {
  enableHighAccuracy: false,
  timeout: 12000,
  maximumAge: 60000,
}

const OPCIONES_UBICACION_PRECISA: PositionOptions = {
  enableHighAccuracy: true,
  timeout: 20000,
  maximumAge: 0,
}

function mensajeErrorUbicacion(error: GeolocationPositionError): string {
  switch (error.code) {
    case 1:
      return 'No permitiste el acceso a tu ubicación. Habilita el permiso en el navegador y vuelve a intentarlo.'
    case 2:
      return 'No se pudo determinar tu ubicación. Activa la ubicación del dispositivo y permite el acceso del sitio; si continúa, cambia a “Ingresar manualmente”.'
    case 3:
      return 'Se agotó el tiempo para obtener tu ubicación. Vuelve a intentarlo.'
    default:
      return 'No se pudo obtener tu ubicación. Vuelve a intentarlo.'
  }
}

export function useUbicacionReporte() {
  const [coordenadas, setCoordenadas] =
    useState<CoordenadasReporte | null>(null)

  const [obteniendo, setObteniendo] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const solicitudActiva = useRef(false)
  const numeroSolicitud = useRef(0)

  useEffect(() => {
    return () => {
      numeroSolicitud.current += 1
      solicitudActiva.current = false
    }
  }, [])

  function cancelarUbicacion() {
    // Invalida solicitudes GPS pendientes, incluidos los reintentos.
    numeroSolicitud.current += 1
    solicitudActiva.current = false

    setCoordenadas(null)
    setObteniendo(false)
    setError(null)
  }

  function solicitarUbicacion() {
    if (solicitudActiva.current) return

    setError(null)
    setCoordenadas(null)

    if (!window.isSecureContext) {
      setError(
        'La ubicación requiere una conexión segura HTTPS. Para desarrollo local, utiliza localhost.',
      )
      return
    }

    if (!navigator.geolocation) {
      setError(
        'Este navegador no permite obtener tu ubicación. Utiliza un navegador compatible.',
      )
      return
    }

    solicitudActiva.current = true
    const solicitud = ++numeroSolicitud.current

    setObteniendo(true)

    function finalizar() {
      if (solicitud !== numeroSolicitud.current) return
      solicitudActiva.current = false
      setObteniendo(false)
    }

    function procesarPosicion(posicion: GeolocationPosition) {
      if (solicitud !== numeroSolicitud.current) return

      const ubicacion: CoordenadasReporte = {
        latitud: posicion.coords.latitude,
        longitud: posicion.coords.longitude,
      }

      try {
        if (!sonCoordenadasValidas(ubicacion)) {
          setCoordenadas(null)
          setError(
            'El navegador devolvió coordenadas inválidas. Solicita nuevamente tu ubicación.',
          )
          return
        }

        setCoordenadas(ubicacion)
        setError(null)
      } catch {
        if (solicitud !== numeroSolicitud.current) return

        setCoordenadas(null)
        setError('No se pudo obtener tu ubicación. Vuelve a intentarlo.')
      } finally {
        finalizar()
      }
    }

    function registrarFallo(fallo: GeolocationPositionError) {
      if (solicitud !== numeroSolicitud.current) return

      setCoordenadas(null)
      setError(mensajeErrorUbicacion(fallo))
      finalizar()
    }

    function iniciar(conAltaPrecision: boolean) {
      try {
        navigator.geolocation.getCurrentPosition(
          procesarPosicion,
          (fallo) => {
            if (solicitud !== numeroSolicitud.current) return

            // En equipos sin GPS, una primera solicitud de baja precisión
            // puede resolver por red/Wi-Fi. Si no hay fix, se reintenta
            // solicitando alta precisión antes de mostrar el error final.
            if (
              !conAltaPrecision &&
              (fallo.code === 2 || fallo.code === 3)
            ) {
              iniciar(true)
              return
            }

            registrarFallo(fallo)
          },
          conAltaPrecision
            ? OPCIONES_UBICACION_PRECISA
            : OPCIONES_UBICACION_RAPIDA,
        )
      } catch {
        if (solicitud !== numeroSolicitud.current) return

        setCoordenadas(null)
        setError(
          'No se pudo solicitar tu ubicación. Revisa los permisos del navegador y vuelve a intentarlo.',
        )
        finalizar()
      }
    }

    iniciar(false)
  }

  return {
    coordenadas,
    obteniendo,
    error,
    solicitarUbicacion,
    cancelarUbicacion,
  }
}
