import { getSessionEpoch, subscribeSessionChanges } from '../services/api'
import {
  interpretarErrorEvidencia,
  obtenerArchivoEvidencia,
} from '../services/evidenciasIncidente.service'
import type { EvidenciaIncidente } from '../types/evidenciaIncidente'

interface Resultado {
  url: string | null
  error: ReturnType<typeof interpretarErrorEvidencia> | null
  cargando: boolean
}

interface Recurso {
  clave: string
  epoca: number
  evidencia: EvidenciaIncidente
}

interface Entrada extends Recurso {
  consumidores: Set<() => void>
  intento: AbortController | null
  resultado: Resultado | null
}

const activos = new Map<string, Entrada>()
let cancelarSuscripcionSesion: (() => void) | undefined

function notificar(entrada: Entrada) {
  for (const consumidor of entrada.consumidores) consumidor()
}

function liberar(entrada: Entrada) {
  activos.delete(entrada.clave)
  const resultado = entrada.resultado
  entrada.resultado = null
  entrada.intento?.abort()
  entrada.intento = null
  if (resultado?.url) URL.revokeObjectURL(resultado.url)

  if (activos.size === 0) {
    cancelarSuscripcionSesion?.()
    cancelarSuscripcionSesion = undefined
  }
}

function invalidarSesion() {
  for (const entrada of activos.values()) {
    if (entrada.epoca === getSessionEpoch()) continue
    liberar(entrada)
    notificar(entrada)
  }
}

async function descargar(entrada: Entrada) {
  const anterior = entrada.intento
  const urlAnterior = entrada.resultado?.url ?? null
  const intento = new AbortController()
  entrada.intento = intento
  entrada.resultado = { url: urlAnterior, error: null, cargando: true }
  anterior?.abort()
  notificar(entrada)

  function sigueVigente() {
    return activos.get(entrada.clave) === entrada &&
      entrada.intento === intento &&
      entrada.epoca === getSessionEpoch() &&
      entrada.consumidores.size > 0
  }

  let urlARevocar: string | null = null

  if (!sigueVigente()) return
  try {
    const archivo = await obtenerArchivoEvidencia(entrada.evidencia, intento.signal)
    if (!sigueVigente()) return
    entrada.resultado = {
      url: URL.createObjectURL(archivo),
      error: null,
      cargando: false,
    }
    urlARevocar = urlAnterior
  } catch (error) {
    if (!sigueVigente()) return
    entrada.resultado = {
      url: urlAnterior,
      error: interpretarErrorEvidencia(error),
      cargando: false,
    }
  }

  notificar(entrada)
  if (urlARevocar) URL.revokeObjectURL(urlARevocar)
}

export function consultarFotografia(recurso: Recurso) {
  if (recurso.epoca !== getSessionEpoch()) return null
  return activos.get(recurso.clave)?.resultado ?? null
}

export function suscribirFotografia(recurso: Recurso, consumidor: () => void) {
  if (recurso.epoca !== getSessionEpoch()) return () => {}

  let entrada = activos.get(recurso.clave)
  if (!entrada) {
    cancelarSuscripcionSesion ??= subscribeSessionChanges(invalidarSesion)
    entrada = {
      ...recurso,
      consumidores: new Set([consumidor]),
      intento: null,
      resultado: null,
    }
    activos.set(entrada.clave, entrada)
    void descargar(entrada)
  } else {
    entrada.consumidores.add(consumidor)
  }

  const adquirida = entrada
  return () => {
    adquirida.consumidores.delete(consumidor)
    if (adquirida.consumidores.size > 0) return

    // StrictMode limpia y repite las suscripciones en el mismo ciclo.
    queueMicrotask(() => {
      if (
        activos.get(adquirida.clave) === adquirida &&
        adquirida.consumidores.size === 0
      ) {
        liberar(adquirida)
      }
    })
  }
}

export function reintentarFotografia(recurso: Recurso, resultado: Resultado) {
  if (recurso.epoca !== getSessionEpoch()) return
  const entrada = activos.get(recurso.clave)
  if (entrada?.resultado !== resultado || resultado.cargando || entrada.consumidores.size === 0) return

  // Si falló un <img>, los demás consumidores pueden seguir utilizando su URL
  // mientras llega el reemplazo. Un fallo de la renovación tampoco la retira.
  void descargar(entrada)
}
