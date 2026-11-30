import type { OpcionCiudadComunas } from '../components/incidentes/incidentFilterBar.utils'
import { REGIONES_COMUNAS } from './regionesComunas'

const COMUNAS_POR_CIUDAD_COMPUESTA: Readonly<Record<string, readonly string[]>> =
  {
    Temuco: ['Temuco', 'Padre Las Casas'],
    Villarrica: ['Villarrica', 'Pucón'],
  }

const COMUNAS_ARAUCANIA = REGIONES_COMUNAS[0]?.comunas ?? []

/**
 * Catálogo de ciudades y comunas de La Araucanía alineado 1:1 con
 * `CIUDADES_ARAUCANIA` del backend (#314, #316).
 */
export const CIUDADES_INCIDENTES: readonly OpcionCiudadComunas[] =
  COMUNAS_ARAUCANIA.map((comuna) => ({
    ciudad: comuna,
    comunas: COMUNAS_POR_CIUDAD_COMPUESTA[comuna] ?? [comuna],
  }))