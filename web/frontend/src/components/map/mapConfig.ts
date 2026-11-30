import type {
  LatLngBoundsExpression,
  LatLngBoundsLiteral,
  LatLngTuple,
} from 'leaflet'

/**
 * Configuración y utilidades puras del mapa de incidentes (#139).
 *
 * Este módulo no depende del DOM ni de Leaflet en tiempo de ejecución, por lo
 * que puede probarse directamente con la suite `node:test` del frontend.
 */

/** Centro inicial: plaza de Temuco, Región de La Araucanía. */
export const ARAUCANIA_CENTER: LatLngTuple = [-38.7359, -72.5904]

/** Zoom inicial: cubre el área metropolitana de Temuco y comunas cercanas. */
export const DEFAULT_ZOOM = 10

export const MIN_ZOOM = 8
export const MAX_ZOOM = 18

/**
 * Encuadre por filtro geográfico (#321). El techo de zoom evita acercar en
 * exceso cuando hay un solo marcador o varios comparten la misma ubicación.
 */
export const FIT_BOUNDS_PADDING: [number, number] = [32, 32]
export const FIT_BOUNDS_MAX_ZOOM = 15

/** Límites aproximados de la Región de La Araucanía para acotar el paneo. */
export const ARAUCANIA_BOUNDS: LatLngBoundsExpression = [
  [-39.7, -73.9],
  [-37.4, -71.0],
]

/** Capa base estándar de OpenStreetMap con su atribución obligatoria. */
export const OSM_TILE_URL = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png'
export const OSM_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'

export const TILE_ERROR_MESSAGE =
  'No se pudo cargar la cartografía base. Revisa tu conexión e inténtalo nuevamente.'

/**
 * Representación visual de la prioridad en el mapa web (#320).
 *
 * La API conserva la escala del dominio: 1 mínima … 5 crítica. El mapa agrupa
 * visualmente los niveles 1 y 2 en «Baja» para cumplir las cuatro categorías
 * solicitadas por el Issue, sin alterar el valor numérico del incidente.
 */
export type CategoriaPrioridadMapa =
  | 'critica'
  | 'alta'
  | 'media'
  | 'baja'
  | 'sin-prioridad'

export interface ConfiguracionPrioridadMapa {
  readonly categoria: CategoriaPrioridadMapa
  readonly etiqueta: string
  readonly color: string
  readonly simbolo: string
  readonly orden: number
}

export interface ResolucionPrioridadMapa {
  readonly configuracion: ConfiguracionPrioridadMapa
  /** Nivel 1…5 recibido, o `null` cuando es ausente o inválido. */
  readonly nivelOriginal: number | null
}

const CRITICA: ConfiguracionPrioridadMapa = {
  categoria: 'critica',
  etiqueta: 'Crítica',
  color: '#B91C1C',
  simbolo: '!!',
  orden: 1,
}

const ALTA: ConfiguracionPrioridadMapa = {
  categoria: 'alta',
  etiqueta: 'Alta',
  color: '#C2410C',
  simbolo: '!',
  orden: 2,
}

const MEDIA: ConfiguracionPrioridadMapa = {
  categoria: 'media',
  etiqueta: 'Media',
  color: '#1D4ED8',
  simbolo: '–',
  orden: 3,
}

const BAJA: ConfiguracionPrioridadMapa = {
  categoria: 'baja',
  etiqueta: 'Baja',
  color: '#15803D',
  simbolo: '↓',
  orden: 4,
}

/** Respaldo neutral: no se cuenta como una quinta prioridad válida. */
export const CONFIGURACION_SIN_PRIORIDAD: ConfiguracionPrioridadMapa = {
  categoria: 'sin-prioridad',
  etiqueta: 'Sin prioridad',
  color: '#64748B',
  simbolo: '?',
  orden: 5,
}

/**
 * Única fuente de verdad de los marcadores, la leyenda y el popup.
 * El orden de este arreglo es el orden en que se muestran las cuatro categorías.
 */
export const PRIORIDADES_VISUALES_MAPA: readonly ConfiguracionPrioridadMapa[] = [
  CRITICA,
  ALTA,
  MEDIA,
  BAJA,
]

const CONFIGURACION_POR_NIVEL: Readonly<Record<number, ConfiguracionPrioridadMapa>> = {
  5: CRITICA,
  4: ALTA,
  3: MEDIA,
  2: BAJA,
  1: BAJA,
}

/**
 * Marcador que la pantalla podrá recibir en el futuro. Se define aquí para que
 * la capa de marcadores y el resto de la UI compartan el mismo contrato.
 */
export interface IncidentMapMarker {
  id: string
  latitud: number
  longitud: number
  titulo: string
  descripcion?: string | null
  prioridad?: number | null
  categoria?: string | null
  estado?: string | null
  fechaCreacion?: string | null
}

/** Petición de encuadre generada por un cambio vigente de ubicación (#321). */
export interface SolicitudEncuadreMapa {
  /** Identificador monotónico: evita repetir el mismo encuadre en otros renders. */
  readonly id: number
  readonly limites: LatLngBoundsLiteral
}

/**
 * Calcula los límites válidos de los marcadores visibles para `fitBounds`.
 *
 * Reutiliza la validación existente: las coordenadas cero son válidas y los
 * valores nulos, no finitos o fuera de rango no producen límites. Si no queda
 * ningún marcador válido se devuelve `null` para conservar el viewport actual.
 */
export function obtenerLimitesEncuadreMapa(
  marcadores?: readonly IncidentMapMarker[] | null,
): LatLngBoundsLiteral | null {
  const validos = normalizarMarcadores(marcadores)
  if (validos.length === 0) {
    return null
  }

  let minLatitud = validos[0].latitud
  let maxLatitud = validos[0].latitud
  let minLongitud = validos[0].longitud
  let maxLongitud = validos[0].longitud

  for (const marcador of validos) {
    minLatitud = Math.min(minLatitud, marcador.latitud)
    maxLatitud = Math.max(maxLatitud, marcador.latitud)
    minLongitud = Math.min(minLongitud, marcador.longitud)
    maxLongitud = Math.max(maxLongitud, marcador.longitud)
  }

  return [
    [minLatitud, minLongitud],
    [maxLatitud, maxLongitud],
  ]
}

/** Verifica que las coordenadas sean números finitos dentro del rango válido. */
export function esCoordenadaValida(latitud: unknown, longitud: unknown): boolean {
  if (typeof latitud !== 'number' || typeof longitud !== 'number') {
    return false
  }
  if (!Number.isFinite(latitud) || !Number.isFinite(longitud)) {
    return false
  }
  return latitud >= -90 && latitud <= 90 && longitud >= -180 && longitud <= 180
}

/**
 * Descarta marcadores inválidos o duplicados por `id` antes de dibujarlos.
 * Mantiene el orden de entrada para que la capa sea determinista.
 */
export function normalizarMarcadores(
  marcadores?: readonly IncidentMapMarker[] | null,
): IncidentMapMarker[] {
  if (!Array.isArray(marcadores)) {
    return []
  }

  const ids = new Set<string>()
  const resultado: IncidentMapMarker[] = []

  for (const marcador of marcadores) {
    if (!marcador || typeof marcador.id !== 'string' || marcador.id.trim() === '') {
      continue
    }
    if (!esCoordenadaValida(marcador.latitud, marcador.longitud)) {
      continue
    }
    if (ids.has(marcador.id)) {
      continue
    }
    ids.add(marcador.id)
    resultado.push(marcador)
  }

  return resultado
}

/**
 * Resuelve la categoría visual sin perder el nivel original.
 *
 * Los valores no enteros, fuera de 1…5, nulos o ausentes caen al respaldo
 * neutral; nunca se convierten en una prioridad baja válida.
 */
export function resolverPrioridadMapa(
  prioridad?: number | null,
): ResolucionPrioridadMapa {
  if (
    typeof prioridad !== 'number' ||
    !Number.isInteger(prioridad) ||
    prioridad < 1 ||
    prioridad > 5
  ) {
    return { configuracion: CONFIGURACION_SIN_PRIORIDAD, nivelOriginal: null }
  }

  return {
    configuracion: CONFIGURACION_POR_NIVEL[prioridad],
    nivelOriginal: prioridad,
  }
}
