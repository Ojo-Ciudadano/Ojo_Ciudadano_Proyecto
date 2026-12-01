import type { LatLngTuple } from 'leaflet'
import { ARAUCANIA_BOUNDS } from '../../components/map/mapConfig'
import { CIUDADES_INCIDENTES } from '../../config/ciudadesIncidentes'
import { sonCoordenadasValidas, type CoordenadasReporte } from '../../types/nuevoIncidente'

export function comunasUbicacionManual(ciudad: string): readonly string[] {
  return CIUDADES_INCIDENTES.find((opcion) => opcion.ciudad === ciudad)?.comunas ?? []
}

export function esPuntoManualValido(punto: CoordenadasReporte | null): punto is CoordenadasReporte {
  // mapConfig define este rectángulo como las esquinas suroeste y noreste.
  const [[sur, oeste], [norte, este]] = ARAUCANIA_BOUNDS as [LatLngTuple, LatLngTuple]
  return (
    sonCoordenadasValidas(punto) &&
    punto.latitud >= sur &&
    punto.latitud <= norte &&
    punto.longitud >= oeste &&
    punto.longitud <= este
  )
}
