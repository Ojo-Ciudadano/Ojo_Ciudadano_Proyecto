import { REGIONES_COMUNAS } from '../config/regionesComunas'
import type { CoordenadasReporte } from '../types/nuevoIncidente'

const NOMINATIM_URL = 'https://nominatim.openstreetmap.org'
const REGION_REPORTE = 'La Araucanía'

// Límites aproximados de La Araucanía para acotar búsquedas.
const VIEWBOX = '-73.9,-37.4,-71.0,-39.7'

const COMUNAS_ARAUCANIA = REGIONES_COMUNAS.find(
  (region) => region.nombre === REGION_REPORTE,
)?.comunas ?? []

export interface ResultadoGeocodificacion {
  coordenadas: CoordenadasReporte
  comunaSugerida?: string
}

export interface ResultadoGeocodificacionInversa {
  comuna?: string
  direccionReferencia?: string
  sector?: string
}

function normalizarTexto(valor: string): string {
  return valor
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('es')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

const COMUNAS_NORMALIZADAS = COMUNAS_ARAUCANIA.map((comuna) => ({
  comuna,
  normalizada: normalizarTexto(comuna),
}))

export function resolverComunaAraucania(
  valor?: string | null,
): string | undefined {
  const normalizado = normalizarTexto(valor ?? '')
  if (!normalizado) return undefined

  const exacta = COMUNAS_NORMALIZADAS.find(
    (item) => item.normalizada === normalizado,
  )
  if (exacta) return exacta.comuna

  // Algunos resultados de geocodificación incluyen "Comuna de X" o variaciones.
  const contiene = COMUNAS_NORMALIZADAS.find(
    (item) =>
      normalizado === `comuna de ${item.normalizada}` ||
      normalizado.includes(item.normalizada) ||
      (normalizado.length >= 4 && item.normalizada.includes(normalizado)),
  )

  return contiene?.comuna
}

function construirDireccionConsulta(
  direccion: string,
  comuna: string,
): string {
  const partes = [direccion.trim(), comuna.trim(), REGION_REPORTE, 'Chile']
    .filter(Boolean)
  return partes.join(', ')
}

async function fetchJson<T>(
  url: string,
  signal?: AbortSignal,
): Promise<T> {
  const response = await fetch(url, {
    method: 'GET',
    headers: {
      Accept: 'application/json',
      'Accept-Language': 'es',
    },
    signal,
  })

  if (!response.ok) {
    throw new Error(
      `La consulta de geocodificación falló (${response.status}).`,
    )
  }

  return response.json() as Promise<T>
}

interface NominatimSearchItem {
  lat?: string
  lon?: string
  display_name?: string
  address?: Record<string, string | undefined>
}

export async function geocodificarDireccion(
  direccion: string,
  comuna: string,
  signal?: AbortSignal,
): Promise<ResultadoGeocodificacion> {
  const consulta = construirDireccionConsulta(direccion, comuna)
  const params = new URLSearchParams({
    q: consulta,
    format: 'jsonv2',
    addressdetails: '1',
    limit: '1',
    countrycodes: 'cl',
    viewbox: VIEWBOX,
    bounded: '1',
  })

  const resultados = await fetchJson<NominatimSearchItem[]>(
    `${NOMINATIM_URL}/search?${params.toString()}`,
    signal,
  )

  const primero = Array.isArray(resultados) ? resultados[0] : undefined
  const latitud = Number(primero?.lat)
  const longitud = Number(primero?.lon)

  if (
    !primero ||
    !Number.isFinite(latitud) ||
    !Number.isFinite(longitud)
  ) {
    throw new Error(
      'No se encontró la dirección ingresada. Revisa la comuna y la dirección e inténtalo nuevamente.',
    )
  }

  return {
    coordenadas: { latitud, longitud },
    comunaSugerida: resolverComunaAraucania(
      primero.address?.city ||
        primero.address?.town ||
        primero.address?.village ||
        primero.address?.municipality ||
        primero.address?.county,
    ),
  }
}

interface NominatimReverseResult {
  address?: Record<string, string | undefined>
  display_name?: string
  error?: string
}

function primeraLineaDireccion(
  address: Record<string, string | undefined>,
): string | undefined {
  const via = address.road || address.pedestrian || address.footway
  const numero = address.house_number
  if (via && numero) return `${via} ${numero}`
  if (via) return via
  const lugar =
    address.amenity ||
    address.building ||
    address.shop ||
    address.tourism ||
    address.neighbourhood ||
    address.suburb
  return lugar || undefined
}

export async function geocodificarInversa(
  coordenadas: CoordenadasReporte,
  signal?: AbortSignal,
): Promise<ResultadoGeocodificacionInversa> {
  const params = new URLSearchParams({
    lat: String(coordenadas.latitud),
    lon: String(coordenadas.longitud),
    format: 'jsonv2',
    addressdetails: '1',
    zoom: '18',
  })

  const resultado = await fetchJson<NominatimReverseResult>(
    `${NOMINATIM_URL}/reverse?${params.toString()}`,
    signal,
  )

  if (!resultado || resultado.error) {
    throw new Error(
      'No se pudo obtener la dirección asociada a tu ubicación actual.',
    )
  }

  const address = resultado.address ?? {}
  const comuna = resolverComunaAraucania(
    address.city ||
      address.town ||
      address.village ||
      address.municipality ||
      address.county ||
      address.city_district,
  )

  return {
    comuna,
    direccionReferencia: primeraLineaDireccion(address),
    sector:
      address.neighbourhood ||
      address.suburb ||
      address.quarter ||
      address.hamlet ||
      undefined,
  }
}
