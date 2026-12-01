import { useCallback, useMemo, useState, useSyncExternalStore } from 'react'
import { useAuth } from '../contexts/AuthContext'
import { getSessionEpoch, subscribeSessionChanges } from '../services/api'
import type { EvidenciaIncidente } from '../types/evidenciaIncidente'
import {
  consultarFotografia,
  reintentarFotografia,
  suscribirFotografia,
} from './recursosFotografiaEvidencia'

const ERROR_IMAGEN = {
  mensaje: 'El navegador no pudo mostrar esta fotografía. Puedes reintentar.',
  permiteReintentar: true,
}

export function useFotografiaEvidencia(evidencia: EvidenciaIncidente) {
  const { user, isAuthenticated, isLoading } = useAuth()
  const epoca = useSyncExternalStore(subscribeSessionChanges, getSessionEpoch)
  const usuarioId = user?.id

  // La época cambia al limpiar la sesión, antes de que AuthContext publique
  // el nuevo estado. No iniciar una descarga durante ese intervalo.
  const sesionDisponible =
    isAuthenticated && !isLoading && Boolean(usuarioId && localStorage.getItem('access_token'))
  const { id, incidenteId, tipoMime, tamanoArchivo, fechaCreacion, url } = evidencia
  const recurso = useMemo(() => ({
    clave: JSON.stringify([
      usuarioId, epoca, incidenteId, id, url, tipoMime, tamanoArchivo, fechaCreacion,
    ]),
    epoca,
    evidencia: { id, incidenteId, tipoMime, tamanoArchivo, fechaCreacion, url },
  }), [usuarioId, epoca, incidenteId, id, url, tipoMime, tamanoArchivo, fechaCreacion])

  const suscribir = useCallback((consumidor: () => void) => {
    return sesionDisponible ? suscribirFotografia(recurso, consumidor) : () => {}
  }, [recurso, sesionDisponible])
  const consultar = useCallback(() => {
    return sesionDisponible ? consultarFotografia(recurso) : null
  }, [recurso, sesionDisponible])
  const resultado = useSyncExternalStore(suscribir, consultar)
  const [urlFallida, setUrlFallida] = useState<string | null>(null)
  const falloImagen = resultado?.url != null && resultado.url === urlFallida

  const informarErrorImagen = useCallback(() => {
    if (resultado?.url && consultar()?.url === resultado.url) {
      setUrlFallida(resultado.url)
    }
  }, [consultar, resultado])

  const reintentar = useCallback(() => {
    if (resultado && (resultado.error?.permiteReintentar ?? falloImagen)) {
      reintentarFotografia(recurso, resultado)
    }
  }, [recurso, resultado, falloImagen])

  const urlVisible = falloImagen ? null : resultado?.url ?? null
  const cargando = isLoading || (sesionDisponible &&
    (!resultado || (resultado.cargando && !urlVisible)))
  const error = cargando || urlVisible ? null : resultado?.error ?? (falloImagen ? ERROR_IMAGEN : null)

  return {
    url: urlVisible,
    error,
    cargando,
    sesionDisponible,
    reintentar,
    informarErrorImagen,
  }
}
