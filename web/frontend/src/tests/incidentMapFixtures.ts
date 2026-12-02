import type { Incidente } from '../types/incidente'

/**
 * Fixtures controladas del Issue #323.
 *
 * No dependen del seed del Issue #322 ni del backend: cinco incidentes
 * deterministas con prioridades 5, 4, 3, 2 y 1. Los cuatro primeros están
 * separados por ~1–1,7 km alrededor de Temuco, de modo que a zoom 10 quedan
 * dentro del radio de agrupación de MarkerCluster y a zoom 14 se separan. El
 * quinto está a ~23 km, fuera de ese radio en el zoom inicial.
 */
export const IDS_INCIDENTES_MAPA = {
  critica: 'INC-323-P5-CRITICA',
  alta: 'INC-323-P4-ALTA',
  media: 'INC-323-P3-MEDIA',
  bajaDos: 'INC-323-P2-BAJA',
  aislado: 'INC-323-P1-AISLADO',
} as const

export const IDS_CERCANOS_MAPA = [
  IDS_INCIDENTES_MAPA.critica,
  IDS_INCIDENTES_MAPA.alta,
  IDS_INCIDENTES_MAPA.media,
  IDS_INCIDENTES_MAPA.bajaDos,
] as const

export const ID_AISLADO_MAPA = IDS_INCIDENTES_MAPA.aislado

export const IDS_TODOS_MAPA = [...IDS_CERCANOS_MAPA, ID_AISLADO_MAPA] as const

/** Coordenadas de los cuatro incidentes cercanos (zoom 10: mismo clúster). */
export const COORDENADAS_CERCANAS_MAPA: readonly (readonly [number, number])[] =
  [
    [-38.74, -72.596],
    [-38.73, -72.586],
    [-38.742, -72.584],
    [-38.728, -72.598],
  ]

/**
 * Incidente aislado, fuera del radio de clúster en el zoom inicial.
 *
 * Coordenada sintética en zona rural cercana a Lautaro (~23 km al noreste del
 * clúster de Temuco), elegida para mantener aislamiento a zoom 10 y visibilidad
 * en un viewport 800x600 centrado en Temuco.
 */
export const COORDENADA_AISLADA_MAPA: readonly [number, number] = [
  -38.62, -72.36,
]

export const ESTADO_NUEVO_MAPA = {
  id: 'estado-323-nuevo',
  nombre: 'Nuevo',
} as const

export const ESTADO_ATENCION_MAPA = {
  id: 'estado-323-atencion',
  nombre: 'En atención',
} as const

export const CATEGORIA_INCENDIO_MAPA = {
  id: 'categoria-323-incendio',
  nombre: 'Incendio forestal',
} as const

export const CATEGORIA_ALUMBRADO_MAPA = {
  id: 'categoria-323-alumbrado',
  nombre: 'Alumbrado público',
} as const

export const CIUDAD_TEMUCO_MAPA = 'Temuco'
export const COMUNA_TEMUCO_MAPA = 'Temuco'
export const COMUNA_PADRE_LAS_CASAS_MAPA = 'Padre Las Casas'
export const CIUDAD_LAUTARO_MAPA = 'Lautaro'
export const COMUNA_LAUTARO_MAPA = 'Lautaro'

function crearIncidenteMapaPrueba(
  id: string,
  titulo: string,
  nivelPrioridad: number,
  coordenada: readonly [number, number],
  comuna: string,
  estado: typeof ESTADO_NUEVO_MAPA | typeof ESTADO_ATENCION_MAPA,
  categoria:
    | typeof CATEGORIA_INCENDIO_MAPA
    | typeof CATEGORIA_ALUMBRADO_MAPA,
): Incidente {
  return {
    id,
    titulo,
    descripcion: `Incidente de prueba ${id}`,
    fechaCreacion: '2026-11-30T12:00:00.000Z',
    nivelPrioridad,
    estadoId: estado.id,
    categoriaId: categoria.id,
    estado: { id: estado.id, nombre: estado.nombre },
    categoria: { id: categoria.id, nombre: categoria.nombre },
    ubicacion: {
      latitud: coordenada[0],
      longitud: coordenada[1],
      comuna,
      region: 'La Araucanía',
    },
  }
}

export const INCIDENTES_MAPA_PRUEBA: readonly Incidente[] = [
  crearIncidenteMapaPrueba(
    IDS_INCIDENTES_MAPA.critica,
    'Incendio forestal crítico',
    5,
    COORDENADAS_CERCANAS_MAPA[0],
    COMUNA_TEMUCO_MAPA,
    ESTADO_NUEVO_MAPA,
    CATEGORIA_INCENDIO_MAPA,
  ),
  crearIncidenteMapaPrueba(
    IDS_INCIDENTES_MAPA.alta,
    'Luminaria dañada de alta prioridad',
    4,
    COORDENADAS_CERCANAS_MAPA[1],
    COMUNA_TEMUCO_MAPA,
    ESTADO_ATENCION_MAPA,
    CATEGORIA_ALUMBRADO_MAPA,
  ),
  crearIncidenteMapaPrueba(
    IDS_INCIDENTES_MAPA.media,
    'Incendio de pastizal',
    3,
    COORDENADAS_CERCANAS_MAPA[2],
    COMUNA_PADRE_LAS_CASAS_MAPA,
    ESTADO_NUEVO_MAPA,
    CATEGORIA_INCENDIO_MAPA,
  ),
  crearIncidenteMapaPrueba(
    IDS_INCIDENTES_MAPA.bajaDos,
    'Poste sin alumbrado',
    2,
    COORDENADAS_CERCANAS_MAPA[3],
    COMUNA_PADRE_LAS_CASAS_MAPA,
    ESTADO_ATENCION_MAPA,
    CATEGORIA_ALUMBRADO_MAPA,
  ),
  crearIncidenteMapaPrueba(
    IDS_INCIDENTES_MAPA.aislado,
    'Humo distante en zona rural',
    1,
    COORDENADA_AISLADA_MAPA,
    COMUNA_LAUTARO_MAPA,
    ESTADO_NUEVO_MAPA,
    CATEGORIA_INCENDIO_MAPA,
  ),
]
