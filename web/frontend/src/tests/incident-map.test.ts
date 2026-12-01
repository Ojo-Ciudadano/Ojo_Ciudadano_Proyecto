import { describe, it } from 'vitest'
import assert from 'node:assert/strict'
import * as L from 'leaflet'
import 'leaflet.markercluster'
import {
  COORDENADAS_CERCANAS_MAPA,
  COORDENADA_AISLADA_MAPA,
  IDS_CERCANOS_MAPA,
  ID_AISLADO_MAPA,
} from './incidentMapFixtures'
import {
  ARAUCANIA_BOUNDS,
  ARAUCANIA_CENTER,
  CONFIGURACION_SIN_PRIORIDAD,
  DEFAULT_ZOOM,
  FIT_BOUNDS_MAX_ZOOM,
  FIT_BOUNDS_PADDING,
  MAX_ZOOM,
  MIN_ZOOM,
  OSM_ATTRIBUTION,
  OSM_TILE_URL,
  PRIORIDADES_VISUALES_MAPA,
  TILE_ERROR_MESSAGE,
  esCoordenadaValida,
  normalizarMarcadores,
  obtenerLimitesEncuadreMapa,
  resolverPrioridadMapa,
  type IncidentMapMarker,
} from '../components/map/mapConfig'
import {
  FILTROS_MAPA_INICIALES,
  actualizarColeccionCatalogoMapa,
  capturarViewportMapa,
  claveFiltrosUbicacionMapa,
  crearCoordinadorConsultasMapa,
  crearElementoPrioridadMarcador,
  debeCerrarPopupMapa,
  interpretarErrorMapa,
  mapearIncidenteAMarcador,
  mapearIncidentesAMarcadores,
  obtenerOpcionesFiltroMapa,
  resolverSolicitudEncuadreMapa,
  restablecerFiltrosMapa,
  sincronizarIncidenteSeleccionado,
  tieneFiltrosMapaActivos,
  type EstadoEncuadreMapa,
} from '../components/map/incidentMarkers'
import {
  ESTADO_SELECCION_INICIAL,
  ORIGEN_NAVEGACION_MAPA,
  TEXTO_ACCION_DETALLE,
  TEXTO_CATEGORIA_DESCONOCIDA,
  TEXTO_ESTADO_DESCONOCIDO,
  TEXTO_FECHA_DESCONOCIDA,
  construirResumenIncidente,
  construirRutaDetalleIncidente,
  crearContenidoPopup,
  crearContenidoTooltip,
  formatearFechaCreacion,
  formatearPrioridadPopup,
  reducirSeleccionPopup,
  resolverIncidenteNavegacion,
  type DocumentoPopup,
} from '../components/map/incidentPopup'
import {
  crearControladorIncidentesMapa,
} from '../hooks/useIncidentesMapa'
import {
  normalizarFiltrosMapa,
  normalizarIncidentes,
  obtenerIncidenteDetalle,
  obtenerIncidentesParaMapa,
} from '../services/incidentes.service'
import { interpretarErrorDetalleIncidente } from '../hooks/useIncidenteDetalle'
import {
  puedeGestionarIncidente,
  resolverEnlaceRetornoDetalle,
} from '../pages/incidentes/detalleIncidenteAcceso'
import { apiClient } from '../services/api'
import {
  INCIDENT_DETAIL_ALLOWED_ROLES,
  NAVIGATION_RULES,
  ROLES,
  getVisibleNavigation,
  isRoleAuthorized,
} from '../config/navigation'
import type { Incidente } from '../types/incidente'

const almacenamiento = new Map<string, string>()

// `apiClient` lee el token desde localStorage; node:test no incluye Storage.
if (typeof globalThis.localStorage === 'undefined') {
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (clave: string) => almacenamiento.get(clave) ?? null,
      setItem: (clave: string, valor: string) => {
        almacenamiento.set(clave, String(valor))
      },
      removeItem: (clave: string) => {
        almacenamiento.delete(clave)
      },
      clear: () => {
        almacenamiento.clear()
      },
      key: (indice: number) =>
        Array.from(almacenamiento.keys())[indice] ?? null,
      get length() {
        return almacenamiento.size
      },
    },
  })
}

const ESTADO_NUEVO_ID = 'd0eebc99-9c0b-4ef8-bb6d-6bb9bd380a14'
const ESTADO_ATENCION_ID = 'e0eebc99-9c0b-4ef8-bb6d-6bb9bd380a15'
const CATEGORIA_INCENDIO_ID = 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11'
const CATEGORIA_ALUMBRADO_ID = 'f0eebc99-9c0b-4ef8-bb6d-6bb9bd380a16'

const incidenteBase: Incidente = {
  id: 'INC-1',
  titulo: 'Incendio forestal',
  descripcion: 'Humo visible en el cerro',
  fechaCreacion: '2026-11-03T15:12:00.000Z',
  nivelPrioridad: 1,
  estadoId: ESTADO_NUEVO_ID,
  categoriaId: CATEGORIA_INCENDIO_ID,
  estado: {
    id: ESTADO_NUEVO_ID,
    nombre: 'Nuevo',
  },
  categoria: {
    id: CATEGORIA_INCENDIO_ID,
    nombre: 'Incendio forestal',
  },
  ubicacion: {
    latitud: -38.7359,
    longitud: -72.5904,
    comuna: 'Temuco',
    region: 'La Araucanía',
  },
}

const incidenteSecundario: Incidente = {
  id: 'INC-2',
  titulo: 'Luminaria apagada en Av. Alemania',
  descripcion: 'Poste sin suministro eléctrico',
  nivelPrioridad: 3,
  estadoId: ESTADO_ATENCION_ID,
  categoriaId: CATEGORIA_ALUMBRADO_ID,
  estado: {
    id: ESTADO_ATENCION_ID,
    nombre: 'En atención',
  },
  categoria: {
    id: CATEGORIA_ALUMBRADO_ID,
    nombre: 'Alumbrado público',
  },
  ubicacion: {
    latitud: -38.74,
    longitud: -72.6,
    comuna: 'Temuco',
    region: 'La Araucanía',
  },
}

const marcadorBase: IncidentMapMarker = {
  id: 'INC-1',
  latitud: -38.7359,
  longitud: -72.5904,
  titulo: 'Incendio forestal',
  descripcion: 'Humo visible en el cerro',
  categoria: 'Incendios',
  estado: 'Reportado',
  fechaCreacion: '2026-11-03T15:12:00.000Z',
  prioridad: 1,
}

interface ElementoFalso {
  tagName: string
  className: string
  textContent: string
  atributos: Record<string, string>
  style: { backgroundColor: string }
  hijos: ElementoFalso[]
  listeners: Record<string, Array<() => void>>
  appendChild(hijo: ElementoFalso): void
  setAttribute(nombre: string, valor: string): void
  addEventListener(evento: string, handler: () => void): void
  click(): void
}

function crearElementoFalso(tagName: string): ElementoFalso {
  const elemento: ElementoFalso = {
    tagName,
    className: '',
    textContent: '',
    atributos: {},
    style: { backgroundColor: '' },
    hijos: [],
    listeners: {},
    appendChild(hijo: ElementoFalso) {
      elemento.hijos.push(hijo)
    },
    setAttribute(nombre: string, valor: string) {
      elemento.atributos[nombre] = valor
    },
    addEventListener(evento: string, handler: () => void) {
      if (!elemento.listeners[evento]) {
        elemento.listeners[evento] = []
      }
      elemento.listeners[evento].push(handler)
    },
    click() {
      for (const handler of elemento.listeners.click ?? []) {
        handler()
      }
    },
  }
  return elemento
}

function crearDocumentoFalso(): DocumentoPopup {
  return {
    createElement(tagName: string): HTMLElement {
      return crearElementoFalso(tagName) as unknown as HTMLElement
    },
  }
}

function comoElementoFalso(elemento: HTMLElement): ElementoFalso {
  return elemento as unknown as ElementoFalso
}

describe('Configuración del mapa de incidentes (#139)', () => {
  it('define un centro y zoom iniciales coherentes con La Araucanía', () => {
    assert.equal(esCoordenadaValida(ARAUCANIA_CENTER[0], ARAUCANIA_CENTER[1]), true)

    const [suroeste, noreste] = ARAUCANIA_BOUNDS as [number, number][]
    assert.ok(ARAUCANIA_CENTER[0] >= suroeste[0] && ARAUCANIA_CENTER[0] <= noreste[0])
    assert.ok(ARAUCANIA_CENTER[1] >= suroeste[1] && ARAUCANIA_CENTER[1] <= noreste[1])

    assert.ok(DEFAULT_ZOOM >= MIN_ZOOM)
    assert.ok(DEFAULT_ZOOM <= MAX_ZOOM)
  })

  it('usa la capa base de OpenStreetMap con atribución y placeholders de tiles', () => {
    assert.match(OSM_TILE_URL, /\{z\}/)
    assert.match(OSM_TILE_URL, /\{x\}/)
    assert.match(OSM_TILE_URL, /\{y\}/)
    assert.match(OSM_ATTRIBUTION, /OpenStreetMap/)
    assert.match(OSM_ATTRIBUTION, /openstreetmap\.org/)
  })

  it('expone un mensaje de error de carga cartográfica', () => {
    assert.ok(TILE_ERROR_MESSAGE.length > 0)
    assert.match(TILE_ERROR_MESSAGE, /cartografía/i)
  })
})

describe('Validación de coordenadas y marcadores', () => {
  it('acepta coordenadas válidas y rechaza valores fuera de rango o no numéricos', () => {
    assert.equal(esCoordenadaValida(-38.7359, -72.5904), true)
    assert.equal(esCoordenadaValida(0, 0), true)

    assert.equal(esCoordenadaValida(91, 0), false)
    assert.equal(esCoordenadaValida(-91, 0), false)
    assert.equal(esCoordenadaValida(0, 181), false)
    assert.equal(esCoordenadaValida(0, -181), false)
    assert.equal(esCoordenadaValida(Number.NaN, 0), false)
    assert.equal(esCoordenadaValida(0, Number.POSITIVE_INFINITY), false)
    assert.equal(esCoordenadaValida('-38.7', '-72.5'), false)
    assert.equal(esCoordenadaValida(null, undefined), false)
  })

  it('descarta marcadores inválidos y duplicados conservando el orden', () => {
    const marcadores: IncidentMapMarker[] = [
      marcadorBase,
      { ...marcadorBase, id: 'INC-2', latitud: 120 },
      { ...marcadorBase, id: '   ' },
      { ...marcadorBase, id: 'INC-3', longitud: Number.NaN },
      { ...marcadorBase, id: 'INC-4', titulo: 'Corte de servicio', prioridad: 2 },
      { ...marcadorBase, titulo: 'Duplicado de INC-1' },
    ]

    const resultado = normalizarMarcadores(marcadores)

    assert.deepEqual(
      resultado.map((marcador) => marcador.id),
      ['INC-1', 'INC-4'],
    )
    assert.equal(resultado[1].titulo, 'Corte de servicio')
  })

  it('tolera entradas nulas o no definidas', () => {
    assert.deepEqual(normalizarMarcadores(undefined), [])
    assert.deepEqual(normalizarMarcadores(null), [])
    assert.deepEqual(normalizarMarcadores([]), [])
  })
})

describe('Representación visual de prioridades del mapa (#320)', () => {
  it('resuelve categoría, etiqueta, color y símbolo de los cinco niveles del dominio', () => {
    const casos = [
      [5, 'critica', 'Crítica', '#B91C1C', '!!'],
      [4, 'alta', 'Alta', '#C2410C', '!'],
      [3, 'media', 'Media', '#1D4ED8', '–'],
      [2, 'baja', 'Baja', '#15803D', '↓'],
      [1, 'baja', 'Baja', '#15803D', '↓'],
    ] as const

    for (const [nivel, categoria, etiqueta, color, simbolo] of casos) {
      const resultado = resolverPrioridadMapa(nivel)
      assert.equal(resultado.nivelOriginal, nivel)
      assert.equal(resultado.configuracion.categoria, categoria)
      assert.equal(resultado.configuracion.etiqueta, etiqueta)
      assert.equal(resultado.configuracion.color, color)
      assert.equal(resultado.configuracion.simbolo, simbolo)
    }
  })

  it('agrupa 1 y 2 como Baja sin perder el nivel numérico original', () => {
    const nivelUno = resolverPrioridadMapa(1)
    const nivelDos = resolverPrioridadMapa(2)

    assert.equal(nivelUno.configuracion.categoria, 'baja')
    assert.equal(nivelDos.configuracion.categoria, 'baja')
    assert.equal(nivelUno.configuracion, nivelDos.configuracion)
    assert.notEqual(nivelUno.nivelOriginal, nivelDos.nivelOriginal)
    assert.equal(formatearPrioridadPopup(1), 'Baja (nivel 1)')
    assert.equal(formatearPrioridadPopup(2), 'Baja (nivel 2)')
  })

  it('aplica el respaldo neutral a prioridades nulas, ausentes o inválidas', () => {
    const entradas: unknown[] = [
      null,
      undefined,
      0,
      6,
      1.5,
      Number.NaN,
      Number.POSITIVE_INFINITY,
      '5',
      {},
    ]

    for (const entrada of entradas) {
      const resultado = resolverPrioridadMapa(entrada as number | null | undefined)
      assert.equal(resultado.configuracion, CONFIGURACION_SIN_PRIORIDAD)
      assert.equal(resultado.configuracion.etiqueta, 'Sin prioridad')
      assert.equal(resultado.nivelOriginal, null)
      assert.equal(formatearPrioridadPopup(entrada as number | null), 'Sin prioridad')
    }
  })

  it('define cuatro categorías ordenadas con símbolos y colores diferenciados', () => {
    assert.deepEqual(
      PRIORIDADES_VISUALES_MAPA.map((item) => item.categoria),
      ['critica', 'alta', 'media', 'baja'],
    )
    assert.deepEqual(
      PRIORIDADES_VISUALES_MAPA.map((item) => item.orden),
      [1, 2, 3, 4],
    )
    assert.equal(
      new Set(PRIORIDADES_VISUALES_MAPA.map((item) => item.simbolo)).size,
      4,
    )
    assert.equal(
      new Set(PRIORIDADES_VISUALES_MAPA.map((item) => item.color)).size,
      4,
    )
    assert.ok(
      PRIORIDADES_VISUALES_MAPA.every(
        (item) => item.categoria !== CONFIGURACION_SIN_PRIORIDAD.categoria,
      ),
    )
  })

  it('usa la misma configuración para marcador y leyenda en cada nivel válido', () => {
    for (const nivel of [5, 4, 3, 2, 1]) {
      const resuelto = resolverPrioridadMapa(nivel)
      const entradaLeyenda = PRIORIDADES_VISUALES_MAPA.find(
        (item) => item.categoria === resuelto.configuracion.categoria,
      )

      assert.ok(entradaLeyenda)
      assert.equal(entradaLeyenda.color, resuelto.configuracion.color)
      assert.equal(entradaLeyenda.simbolo, resuelto.configuracion.simbolo)
      assert.equal(entradaLeyenda.etiqueta, resuelto.configuracion.etiqueta)
    }
  })

  it('construye el icono desde la configuración sin interpretar datos del incidente', () => {
    const icono = comoElementoFalso(
      crearElementoPrioridadMarcador(
        {
          ...marcadorBase,
          prioridad: 5,
          titulo: '<img src=x onerror=alert(1)>',
        },
        crearDocumentoFalso(),
      ),
    )

    assert.equal(icono.className, 'incident-map__marker-circulo')
    assert.equal(icono.style.backgroundColor, '#B91C1C')
    assert.equal(icono.textContent, '!!')
    assert.equal(icono.atributos['data-prioridad'], 'critica')
    assert.equal(icono.atributos['role'], 'img')
    assert.equal(icono.atributos['aria-label'], 'Prioridad Crítica, nivel 5')
  })
})

describe('Integración del mapa en la navegación autenticada', () => {
  it('registra /mapa para CIUDADANO y ADMIN con etiqueta de incidentes', () => {
    const regla = NAVIGATION_RULES.find((item) => item.path === '/mapa')

    assert.ok(regla)
    assert.equal(regla.label, 'Mapa de incidentes')
    assert.deepEqual([...regla.allowedRoles].sort(), [ROLES.ADMIN, ROLES.CIUDADANO].sort())
  })

  it('muestra el mapa a ambos roles en la navegación principal', () => {
    for (const rol of [ROLES.CIUDADANO, ROLES.ADMIN]) {
      const rutas = getVisibleNavigation([rol], 'main').map((item) => item.path)
      assert.ok(rutas.includes('/mapa'), `El rol ${rol} debería ver /mapa`)
    }
  })
})

describe('Mapeo de incidentes a marcadores (#140)', () => {
  it('asocia el id del incidente y conserva sus datos de presentación', () => {
    const marcador = mapearIncidenteAMarcador(incidenteBase)

    assert.ok(marcador)
    assert.equal(marcador.id, 'INC-1')
    assert.equal(marcador.latitud, -38.7359)
    assert.equal(marcador.longitud, -72.5904)
    assert.equal(marcador.titulo, 'Incendio forestal')
    assert.equal(marcador.descripcion, 'Humo visible en el cerro')
    assert.equal(marcador.categoria, 'Incendio forestal')
    assert.equal(marcador.estado, 'Nuevo')
    assert.equal(marcador.fechaCreacion, '2026-11-03T15:12:00.000Z')
    assert.equal(marcador.prioridad, 1)
  })

  it('excluye coordenadas nulas, ausentes, no numéricas o fuera de rango', () => {
    const invalidos: (Incidente | null)[] = [
      null,
      { ...incidenteBase, id: 'SIN-UBICACION', ubicacion: null },
      { ...incidenteBase, id: 'SIN-LATITUD', ubicacion: { longitud: -72.5904 } },
      { ...incidenteBase, id: 'NULAS', ubicacion: { latitud: null, longitud: null } },
      { ...incidenteBase, id: 'FUERA-RANGO', ubicacion: { latitud: 120, longitud: -72.5904 } },
      { ...incidenteBase, id: 'TEXTO', ubicacion: { latitud: 'abc' as unknown as number, longitud: -72.5904 } },
      { ...incidenteBase, id: 'NAN', ubicacion: { latitud: Number.NaN, longitud: -72.5904 } },
      { ...incidenteBase, id: 'INFINITO', ubicacion: { latitud: -38.7359, longitud: Number.POSITIVE_INFINITY } },
    ]

    for (const incidente of invalidos) {
      assert.equal(mapearIncidenteAMarcador(incidente), null)
    }
  })

  it('filtra inválidos sin romper los válidos y deduplica por id', () => {
    const incidentes: Incidente[] = [
      incidenteBase,
      { ...incidenteBase, id: 'INC-2', ubicacion: { latitud: 91, longitud: 0 } },
      {
        ...incidenteBase,
        id: 'INC-3',
        titulo: 'Corte de suministro',
        nivelPrioridad: 2,
        ubicacion: {
          latitud: '-38.70' as unknown as number,
          longitud: '-72.60' as unknown as number,
        },
      },
      { ...incidenteBase, id: 'INC-1', titulo: 'Duplicado de INC-1' },
    ]

    const marcadores = mapearIncidentesAMarcadores(incidentes)

    assert.deepEqual(
      marcadores.map((marcador) => marcador.id),
      ['INC-1', 'INC-3'],
    )
    assert.equal(marcadores[1].titulo, 'Corte de suministro')
    assert.equal(marcadores[1].prioridad, 2)
  })

  it('tolera listados nulos y actualiza la capa reemplazando el listado previo', () => {
    assert.deepEqual(mapearIncidentesAMarcadores(undefined), [])
    assert.deepEqual(mapearIncidentesAMarcadores(null), [])

    const inicial = mapearIncidentesAMarcadores([incidenteBase])
    const actualizado = mapearIncidentesAMarcadores([
      { ...incidenteBase, id: 'INC-9', titulo: 'Nuevo reporte' },
    ])

    assert.deepEqual(inicial.map((marcador) => marcador.id), ['INC-1'])
    assert.deepEqual(actualizado.map((marcador) => marcador.id), ['INC-9'])

    // Cada sincronización entrega ids únicos aunque la API repita registros.
    const conDuplicados = mapearIncidentesAMarcadores([
      incidenteBase,
      incidenteBase,
    ])
    assert.equal(conDuplicados.length, 1)
  })

  it('traduce errores de sesión, permisos y fallos generales de la consulta', () => {
    const sesion = interpretarErrorMapa({ statusCode: 401 })
    assert.equal(sesion.permiteReintentar, false)
    assert.match(sesion.mensaje, /sesión/i)

    const permisos = interpretarErrorMapa({ response: { status: 403 } })
    assert.equal(permisos.permiteReintentar, false)
    assert.match(permisos.mensaje, /permisos/i)

    const red = interpretarErrorMapa(new Error('network error'))
    assert.equal(red.permiteReintentar, true)
    assert.match(red.mensaje, /Inténtalo nuevamente/i)
  })
})

describe('Popup resumen del marcador (#141)', () => {
  it('resume título, categoría, prioridad, estado y fecha de creación', () => {
    const resumen = construirResumenIncidente(marcadorBase)
    assert.equal(resumen.incidentId, 'INC-1')
    assert.equal(resumen.titulo, 'Incendio forestal')
    assert.equal(resumen.categoria, 'Incendios')
    assert.equal(resumen.prioridad, 'Baja (nivel 1)')
    assert.equal(resumen.estado, 'Reportado')
    assert.notEqual(resumen.fechaCreacion, TEXTO_FECHA_DESCONOCIDA)
    assert.match(resumen.fechaCreacion, /2026/)
  })

  it('conserva los campos de resumen en el recorrido incidente -> mapear -> normalizar -> resumen', () => {
    const mapeado = mapearIncidenteAMarcador(incidenteBase)
    assert.ok(mapeado)
    const [normalizado] = normalizarMarcadores([mapeado])
    assert.ok(normalizado)
    const resumen = construirResumenIncidente(normalizado)

    assert.equal(resumen.incidentId, 'INC-1')
    assert.equal(resumen.titulo, 'Incendio forestal')
    assert.equal(resumen.categoria, 'Incendio forestal')
    assert.equal(resumen.prioridad, 'Baja (nivel 1)')
    assert.equal(resumen.estado, 'Nuevo')
    assert.notEqual(resumen.fechaCreacion, TEXTO_FECHA_DESCONOCIDA)
  })

  it('usa respaldos legibles cuando faltan datos o la fecha es inválida', () => {
    const resumen = construirResumenIncidente({
      ...marcadorBase,
      titulo: '   ',
      categoria: null,
      prioridad: null,
      estado: '',
      fechaCreacion: 'no-es-fecha',
    })
    assert.equal(resumen.titulo, 'Incidente INC-1')
    assert.equal(resumen.categoria, TEXTO_CATEGORIA_DESCONOCIDA)
    assert.equal(resumen.prioridad, 'Sin prioridad')
    assert.equal(resumen.estado, TEXTO_ESTADO_DESCONOCIDO)
    assert.equal(resumen.fechaCreacion, TEXTO_FECHA_DESCONOCIDA)
    assert.equal(formatearFechaCreacion(null), TEXTO_FECHA_DESCONOCIDA)
    assert.equal(formatearFechaCreacion(undefined), TEXTO_FECHA_DESCONOCIDA)
  })

  it('construye el popup con nodos de texto, conserva el id y expone el botón Ver detalle', () => {
    const documento = crearDocumentoFalso()
    const contenido = comoElementoFalso(
      crearContenidoPopup(marcadorBase, documento),
    )
    assert.equal(contenido.className, 'incident-map__popup')
    assert.equal(contenido.atributos['data-incident-id'], 'INC-1')
    const [titulo, datos, boton] = contenido.hijos
    assert.equal(titulo.tagName, 'strong')
    assert.equal(titulo.textContent, 'Incendio forestal')
    assert.equal(datos.tagName, 'dl')
    assert.deepEqual(
      datos.hijos.map((hijo) => `${hijo.tagName}:${hijo.textContent}`),
      [
        'dt:Categoría',
        'dd:Incendios',
        'dt:Prioridad',
        'dd:Baja (nivel 1)',
        'dt:Estado',
        'dd:Reportado',
        'dt:Fecha de creación',
        `dd:${construirResumenIncidente(marcadorBase).fechaCreacion}`,
      ],
    )
    assert.equal(
      datos.hijos.filter((hijo) => hijo.textContent === 'Estado').length,
      1,
    )
    assert.equal(boton.tagName, 'button')
    assert.equal(boton.textContent, TEXTO_ACCION_DETALLE)
    assert.equal(boton.atributos['data-incident-id'], 'INC-1')
  })

  it('trata un título con HTML como texto literal en popup y tooltip, sin interpretarlo', () => {
    const documento = crearDocumentoFalso()
    const marcadorXss = {
      ...marcadorBase,
      titulo: '<img src=x onerror=alert(1)>',
    }
    const contenido = comoElementoFalso(
      crearContenidoPopup(marcadorXss, documento),
    )
    const tooltip = comoElementoFalso(
      crearContenidoTooltip(marcadorXss, documento),
    )
    assert.equal(
      contenido.hijos[0].textContent,
      '<img src=x onerror=alert(1)>',
    )
    assert.equal(tooltip.textContent, '<img src=x onerror=alert(1)>')
  })

  it('reemplaza la selección al cambiar de marcador y solo limpia al cerrar el seleccionado', () => {
    let estado = reducirSeleccionPopup(ESTADO_SELECCION_INICIAL, {
      tipo: 'seleccionar',
      incidenteId: 'INC-1',
    })
    assert.equal(estado.incidenteSeleccionadoId, 'INC-1')
    estado = reducirSeleccionPopup(estado, {
      tipo: 'seleccionar',
      incidenteId: 'INC-2',
    })
    assert.equal(estado.incidenteSeleccionadoId, 'INC-2')
    estado = reducirSeleccionPopup(estado, {
      tipo: 'cerrar',
      incidenteId: 'INC-1',
    })
    assert.equal(estado.incidenteSeleccionadoId, 'INC-2')
    estado = reducirSeleccionPopup(estado, {
      tipo: 'cerrar',
      incidenteId: 'INC-2',
    })
    assert.equal(estado.incidenteSeleccionadoId, null)
    estado = reducirSeleccionPopup(
      { incidenteSeleccionadoId: 'INC-3' },
      { tipo: 'limpiar' },
    )
    assert.equal(estado.incidenteSeleccionadoId, null)
  })
})

describe('Navegación desde un marcador al detalle del incidente Web (#142)', () => {
  it('invoca la acción de detalle con el identificador real del marcador seleccionado', () => {
    const documento = crearDocumentoFalso()
    const abiertos: string[] = []

    const contenido = comoElementoFalso(
      crearContenidoPopup(marcadorBase, documento, {
        onVerDetalle: (id) => abiertos.push(id),
      }),
    )

    const boton = contenido.hijos.find((hijo) => hijo.tagName === 'button')
    assert.ok(boton)
    boton.click()

    assert.deepEqual(abiertos, ['INC-1'])
    assert.equal(construirRutaDetalleIncidente(abiertos[0]), '/incidentes/INC-1')
  })

  it('evita abrir un incidente anterior cuando el usuario selecciona varios marcadores antes de navegar', () => {
    let estado = reducirSeleccionPopup(ESTADO_SELECCION_INICIAL, {
      tipo: 'seleccionar',
      incidenteId: 'INC-1',
    })
    estado = reducirSeleccionPopup(estado, {
      tipo: 'seleccionar',
      incidenteId: 'INC-2',
    })
    // Aunque llegue un cierre tardío de INC-1 o un clic residual de INC-1, el destino activo es INC-2
    estado = reducirSeleccionPopup(estado, {
      tipo: 'cerrar',
      incidenteId: 'INC-1',
    })

    const idResuelto = resolverIncidenteNavegacion(estado, 'INC-1')
    assert.equal(idResuelto, 'INC-2')
    assert.equal(construirRutaDetalleIncidente(idResuelto), '/incidentes/INC-2')
  })

  it('rechaza identificadores vacíos o inválidos al construir la ruta del detalle', () => {
    assert.equal(construirRutaDetalleIncidente(''), null)
    assert.equal(construirRutaDetalleIncidente('   '), null)
    assert.equal(construirRutaDetalleIncidente(null), null)
    assert.equal(construirRutaDetalleIncidente(undefined), null)
    assert.equal(
      construirRutaDetalleIncidente('INC/42'),
      '/incidentes/INC%2F42',
    )
  })

  it('autoriza el acceso a la ruta del detalle para CIUDADANO y ADMIN pero restringe las acciones administrativas a ADMIN', () => {
    assert.equal(
      isRoleAuthorized([ROLES.CIUDADANO], INCIDENT_DETAIL_ALLOWED_ROLES),
      true,
    )
    assert.equal(
      isRoleAuthorized([ROLES.ADMIN], INCIDENT_DETAIL_ALLOWED_ROLES),
      true,
    )
    assert.equal(isRoleAuthorized([], INCIDENT_DETAIL_ALLOWED_ROLES), false)

    assert.equal(puedeGestionarIncidente([ROLES.CIUDADANO]), false)
    assert.equal(puedeGestionarIncidente([ROLES.ADMIN]), true)
    assert.equal(puedeGestionarIncidente(null), false)
  })

  it('ofrece retorno al mapa cuando el detalle se abre desde el mapa y conserva el retorno por rol en otros orígenes', () => {
    const desdeMapaCiudadano = resolverEnlaceRetornoDetalle(
      { origen: ORIGEN_NAVEGACION_MAPA },
      [ROLES.CIUDADANO],
    )
    assert.deepEqual(desdeMapaCiudadano, {
      destino: '/mapa',
      etiqueta: '← Volver al mapa',
    })

    const desdeMapaAdmin = resolverEnlaceRetornoDetalle(
      { origen: ORIGEN_NAVEGACION_MAPA },
      [ROLES.ADMIN],
    )
    assert.deepEqual(desdeMapaAdmin, {
      destino: '/mapa',
      etiqueta: '← Volver al mapa',
    })

    const desdeTablaAdmin = resolverEnlaceRetornoDetalle(null, [ROLES.ADMIN])
    assert.deepEqual(desdeTablaAdmin, {
      destino: '/incidentes',
      etiqueta: '← Volver a la tabla de incidentes',
    })
  })

  it('representa de forma controlada acceso denegado (403), inexistente (404) e identificador inválido (400)', () => {
    const denegado = interpretarErrorDetalleIncidente({ statusCode: 403 })
    assert.equal(denegado.noEncontrado, false)
    assert.equal(denegado.error?.accesoDenegado, true)
    assert.equal(denegado.error?.permiteReintentar, false)
    assert.match(denegado.error?.mensaje ?? '', /permisos/i)

    const noEncontrado = interpretarErrorDetalleIncidente({ statusCode: 404 })
    assert.equal(noEncontrado.noEncontrado, true)
    assert.equal(noEncontrado.error, null)

    const idInvalido = interpretarErrorDetalleIncidente({ statusCode: 400 })
    assert.equal(idInvalido.noEncontrado, false)
    assert.equal(idInvalido.error?.permiteReintentar, false)
    assert.match(idInvalido.error?.mensaje ?? '', /identificador/i)
  })

  it('reutiliza obtenerIncidenteDetalle (#133) consultando el incidente elegido por su id real', async () => {
    const adapterOriginal = apiClient.defaults.adapter
    let urlConsultada = ''

    apiClient.defaults.adapter = async (config) => {
      urlConsultada = config.url ?? ''
      return {
        data: {
          ...incidenteBase,
          id: 'INC-1',
          estadoId: 'EST-1',
        },
        status: 200,
        statusText: 'OK',
        headers: {},
        config,
      }
    }

    try {
      const detalle = await obtenerIncidenteDetalle('INC-1')
      assert.equal(urlConsultada, '/incidentes/INC-1')
      assert.equal(detalle.id, 'INC-1')
      assert.equal(detalle.titulo, 'Incendio forestal')
    } finally {
      apiClient.defaults.adapter = adapterOriginal
    }
  })
})

describe('Normalización de respuestas de incidentes (#140)', () => {
  it('acepta el arreglo plano actual de la API', () => {
    assert.deepEqual(normalizarIncidentes([incidenteBase]), [incidenteBase])
  })

  it('rechaza respuestas que no son un arreglo de incidentes', () => {
    assert.equal(normalizarIncidentes(null), null)
    assert.equal(normalizarIncidentes(undefined), null)
    assert.equal(normalizarIncidentes({ mensaje: 'sin datos' }), null)
    assert.equal(normalizarIncidentes({ data: [incidenteBase] }), null)
    assert.equal(normalizarIncidentes('texto'), null)
  })
})

describe('Consulta de incidentes para el mapa (#140)', () => {
  it('consulta el listado plano una sola vez y sin parámetros de paginación', async () => {
    const adapterOriginal = apiClient.defaults.adapter
    const solicitudes: unknown[] = []

    apiClient.defaults.adapter = async (config) => {
      solicitudes.push(config.params)

      return {
        data: [incidenteBase, { ...incidenteBase, id: 'INC-2' }],
        status: 200,
        statusText: 'OK',
        headers: {},
        config,
      }
    }

    try {
      const incidentes = await obtenerIncidentesParaMapa()

      assert.deepEqual(
        incidentes.map((incidente) => incidente.id),
        ['INC-1', 'INC-2'],
      )
      assert.equal(solicitudes.length, 1)
      assert.deepEqual(solicitudes[0], {})

      const marcadores = mapearIncidentesAMarcadores(incidentes)
      assert.equal(marcadores.length, 2)
      assert.deepEqual(
        marcadores.map((marcador) => marcador.id),
        ['INC-1', 'INC-2'],
      )
    } finally {
      apiClient.defaults.adapter = adapterOriginal
    }
  })

  it('rechaza respuestas que no son un arreglo de incidentes', async () => {
    const adapterOriginal = apiClient.defaults.adapter

    apiClient.defaults.adapter = async (config) => ({
      data: { items: [incidenteBase] },
      status: 200,
      statusText: 'OK',
      headers: {},
      config,
    })

    try {
      await assert.rejects(
        () => obtenerIncidentesParaMapa(),
        /lista de incidentes inválida/i,
      )
    } finally {
      apiClient.defaults.adapter = adapterOriginal
    }
  })

  it('propaga los errores de la API para que la pantalla ofrezca reintento', async () => {
    const adapterOriginal = apiClient.defaults.adapter

    apiClient.defaults.adapter = async (config) => {
      const error = Object.assign(new Error('Fallo interno'), {
        config,
        response: {
          status: 500,
          statusText: 'Internal Server Error',
          headers: {},
          config,
          data: { statusCode: 500, message: 'Fallo interno' },
        },
      })
      throw error
    }

    try {
      await assert.rejects(
        () => obtenerIncidentesParaMapa(),
        (error: unknown) => {
          const info = interpretarErrorMapa(error)
          assert.equal(info.permiteReintentar, true)
          assert.match(info.mensaje, /No se pudieron cargar/i)
          return true
        },
      )
    } finally {
      apiClient.defaults.adapter = adapterOriginal
    }
  })
})

describe('Filtros por estado y categoría en el mapa Web (#143)', () => {
  it('extrae valores e identificadores válidos de los catálogos existentes sin duplicados', () => {
    const listado: Incidente[] = [
      incidenteBase,
      incidenteSecundario,
      { ...incidenteBase, id: 'INC-DUPLICADO' },
      {
        ...incidenteBase,
        id: 'INC-SIN-CATALOGO',
        estadoId: '',
        categoriaId: '',
        estado: { id: '   ', nombre: '   ' },
        categoria: null,
      },
    ]

    const estados = obtenerOpcionesFiltroMapa(listado, 'estado')
    const categorias = obtenerOpcionesFiltroMapa(listado, 'categoria')

    assert.deepEqual(estados, [
      { id: ESTADO_ATENCION_ID, nombre: 'En atención' },
      { id: ESTADO_NUEVO_ID, nombre: 'Nuevo' },
    ])

    assert.deepEqual(categorias, [
      { id: CATEGORIA_ALUMBRADO_ID, nombre: 'Alumbrado público' },
      { id: CATEGORIA_INCENDIO_ID, nombre: 'Incendio forestal' },
    ])
  })

  it('conserva las opciones del catálogo inicial cuando una consulta filtrada retorna menos o ningún resultado', () => {
    const catalogoInicial = actualizarColeccionCatalogoMapa(
      [],
      [incidenteBase, incidenteSecundario],
      true,
    )
    const trasFiltroVacio = actualizarColeccionCatalogoMapa(
      catalogoInicial,
      [],
      false,
    )

    assert.equal(
      obtenerOpcionesFiltroMapa(trasFiltroVacio, 'estado').length,
      2,
    )
    assert.equal(
      obtenerOpcionesFiltroMapa(trasFiltroVacio, 'categoria').length,
      2,
    )
  })

  it('normaliza, detecta y restablece los filtros de ubicación, estado y categoría', () => {
    assert.equal(tieneFiltrosMapaActivos(FILTROS_MAPA_INICIALES), false)
    assert.equal(
      tieneFiltrosMapaActivos({ estadoId: '  ', categoriaId: '' }),
      false,
    )

    const normalizados = normalizarFiltrosMapa({
      ciudad: '  Temuco ',
      comuna: '  ',
      estadoId: `  ${ESTADO_NUEVO_ID}  `,
      categoriaId: ` ${CATEGORIA_INCENDIO_ID} `,
    })

    assert.deepEqual(normalizados, {
      ciudad: 'Temuco',
      comuna: '',
      estadoId: ESTADO_NUEVO_ID,
      categoriaId: CATEGORIA_INCENDIO_ID,
    })
    assert.equal(tieneFiltrosMapaActivos(normalizados), true)
    assert.deepEqual(restablecerFiltrosMapa(), FILTROS_MAPA_INICIALES)
  })

  it('consulta GET /incidentes con filtro individual por estado, por categoría, combinados y al restablecer', async () => {
    const adapterOriginal = apiClient.defaults.adapter
    const parametrosRecibidos: Record<string, string>[] = []

    const catalogoCompleto: Incidente[] = [
      incidenteBase,
      incidenteSecundario,
      {
        ...incidenteBase,
        id: 'INC-COORD-INVALIDA',
        ubicacion: { latitud: 150, longitud: -72.59 },
      },
    ]

    apiClient.defaults.adapter = async (config) => {
      const params = (config.params ?? {}) as Record<string, string>
      parametrosRecibidos.push({ ...params })

      const filtrados = catalogoCompleto.filter((inc) => {
        const cumpleEstado = !params.estadoId || inc.estadoId === params.estadoId
        const cumpleCategoria =
          !params.categoriaId || inc.categoriaId === params.categoriaId
        return cumpleEstado && cumpleCategoria
      })

      return {
        data: filtrados,
        status: 200,
        statusText: 'OK',
        headers: {},
        config,
      }
    }

    try {
      // 1. Filtro individual por estado (excluye coordenadas inválidas)
      const porEstado = await obtenerIncidentesParaMapa(undefined, {
        estadoId: ESTADO_NUEVO_ID,
      })
      assert.deepEqual(parametrosRecibidos[0], { estadoId: ESTADO_NUEVO_ID })
      assert.deepEqual(
        mapearIncidentesAMarcadores(porEstado).map((m) => m.id),
        ['INC-1'],
      )

      // 2. Filtro individual por categoría
      const porCategoria = await obtenerIncidentesParaMapa(undefined, {
        categoriaId: CATEGORIA_ALUMBRADO_ID,
      })
      assert.deepEqual(parametrosRecibidos[1], {
        categoriaId: CATEGORIA_ALUMBRADO_ID,
      })
      assert.deepEqual(
        mapearIncidentesAMarcadores(porCategoria).map((m) => m.id),
        ['INC-2'],
      )

      // 3. Filtros combinados simultáneos (estado + categoría)
      const combinados = await obtenerIncidentesParaMapa(undefined, {
        estadoId: ESTADO_ATENCION_ID,
        categoriaId: CATEGORIA_ALUMBRADO_ID,
      })
      assert.deepEqual(parametrosRecibidos[2], {
        estadoId: ESTADO_ATENCION_ID,
        categoriaId: CATEGORIA_ALUMBRADO_ID,
      })
      assert.deepEqual(
        mapearIncidentesAMarcadores(combinados).map((m) => m.id),
        ['INC-2'],
      )

      // 4. Restablecer filtros recupera todos los incidentes georreferenciados válidos
      const restablecidos = await obtenerIncidentesParaMapa(
        undefined,
        restablecerFiltrosMapa(),
      )
      assert.deepEqual(parametrosRecibidos[3], {})
      assert.deepEqual(
        mapearIncidentesAMarcadores(restablecidos).map((m) => m.id),
        ['INC-1', 'INC-2'],
      )
    } finally {
      apiClient.defaults.adapter = adapterOriginal
    }
  })

  it('evita que una respuesta desactualizada sobrescriba los resultados de una selección más reciente', async () => {
    const adapterOriginal = apiClient.defaults.adapter
    const coordinador = crearCoordinadorConsultasMapa()

    let resolverPrimeraConsulta!: (datos: Incidente[]) => void
    let notificarPrimeraEnVuelo!: () => void

    const primeraSolicitudEnVuelo = new Promise<void>((resolve) => {
      notificarPrimeraEnVuelo = resolve
    })

    apiClient.defaults.adapter = (config) => {
      const params = (config.params ?? {}) as Record<string, string>

      if (params.estadoId === ESTADO_NUEVO_ID) {
        notificarPrimeraEnVuelo()
        return new Promise((resolve) => {
          resolverPrimeraConsulta = (datos) => {
            resolve({
              data: datos,
              status: 200,
              statusText: 'OK',
              headers: {},
              config,
            })
          }
        })
      }

      return Promise.resolve({
        data: [incidenteSecundario],
        status: 200,
        statusText: 'OK',
        headers: {},
        config,
      })
    }

    try {
      let marcadoresEnPantalla: IncidentMapMarker[] = []

      // 1. Inicia una primera consulta lenta (Estado = Nuevo) y espera a que esté en vuelo
      const consultaAnterior = coordinador.iniciarConsulta()
      const promesaAnterior = obtenerIncidentesParaMapa(consultaAnterior.signal, {
        estadoId: ESTADO_NUEVO_ID,
      })
        .then((datos) => {
          if (consultaAnterior.esVigente()) {
            marcadoresEnPantalla = mapearIncidentesAMarcadores(datos)
          }
        })
        .catch(() => {
          // Si el adaptador rechaza por aborto, se ignora sin tocar el estado
        })

      await primeraSolicitudEnVuelo

      // 2. El usuario cambia el filtro antes de que responda la primera solicitud
      const consultaReciente = coordinador.iniciarConsulta()
      assert.equal(consultaAnterior.signal.aborted, true)
      assert.equal(consultaAnterior.esVigente(), false)
      assert.equal(consultaReciente.esVigente(), true)

      const datosRecientes = await obtenerIncidentesParaMapa(
        consultaReciente.signal,
        { estadoId: ESTADO_ATENCION_ID },
      )
      if (consultaReciente.esVigente()) {
        marcadoresEnPantalla = mapearIncidentesAMarcadores(datosRecientes)
      }

      // 3. La primera consulta responde tardíamente, pero no reemplaza la selección reciente
      resolverPrimeraConsulta([incidenteBase])
      await promesaAnterior

      assert.deepEqual(
        marcadoresEnPantalla.map((m) => m.id),
        ['INC-2'],
      )
    } finally {
      apiClient.defaults.adapter = adapterOriginal
    }
  })

  it('cierra el popup seleccionado si su marcador desaparece por los filtros y lo conserva si permanece visible', () => {
    const marcadoresIniciales = mapearIncidentesAMarcadores([
      incidenteBase,
      incidenteSecundario,
    ])
    const marcadoresFiltrados = mapearIncidentesAMarcadores([
      incidenteSecundario,
    ])

    // Inicialmente INC-1 tiene el popup abierto y está presente
    assert.equal(debeCerrarPopupMapa('INC-1', marcadoresIniciales), false)
    assert.equal(
      sincronizarIncidenteSeleccionado('INC-1', marcadoresIniciales),
      'INC-1',
    )

    // Al filtrar, INC-1 desaparece: debe cerrarse el popup
    assert.equal(debeCerrarPopupMapa('INC-1', marcadoresFiltrados), true)
    assert.equal(
      sincronizarIncidenteSeleccionado('INC-1', marcadoresFiltrados),
      null,
    )

    // Si el popup abierto era INC-2 y sigue en los resultados filtrados, se conserva
    assert.equal(debeCerrarPopupMapa('INC-2', marcadoresFiltrados), false)
    assert.equal(
      sincronizarIncidenteSeleccionado('INC-2', marcadoresFiltrados),
      'INC-2',
    )
  })

  it('limpia incidenteSeleccionadoId en el estado del hook al excluir el incidente y no reabre el popup al restablecer los filtros', async () => {
    const adapterOriginal = apiClient.defaults.adapter
    const catalogoCompleto: Incidente[] = [incidenteBase, incidenteSecundario]

    apiClient.defaults.adapter = async (config) => {
      const params = (config.params ?? {}) as Record<string, string>
      const filtrados = catalogoCompleto.filter((inc) => {
        const cumpleEstado = !params.estadoId || inc.estadoId === params.estadoId
        const cumpleCategoria =
          !params.categoriaId || inc.categoriaId === params.categoriaId
        return cumpleEstado && cumpleCategoria
      })

      return {
        data: filtrados,
        status: 200,
        statusText: 'OK',
        headers: {},
        config,
      }
    }

    try {
      const controlador = crearControladorIncidentesMapa()

      // 1. Carga inicial con INC-1 e INC-2 disponibles y se abre el popup de INC-1
      await controlador.cargarInicial()
      controlador.seleccionarIncidente('INC-1')
      assert.equal(controlador.obtenerEstado().incidenteSeleccionadoId, 'INC-1')

      // 2. Se aplica un filtro que excluye a INC-1 (solo queda INC-2):
      // el popup se cierra y la selección almacenada queda en null
      await controlador.cambiarFiltro('estadoId', ESTADO_ATENCION_ID)
      let estado = controlador.obtenerEstado()
      assert.deepEqual(
        estado.marcadores.map((m) => m.id),
        ['INC-2'],
      )
      assert.equal(estado.incidenteSeleccionadoId, null)

      // 3. Se restablecen los filtros: INC-1 vuelve al mapa pero su popup permanece cerrado (null)
      await controlador.restablecerFiltros()
      estado = controlador.obtenerEstado()
      assert.deepEqual(
        estado.marcadores.map((m) => m.id),
        ['INC-1', 'INC-2'],
      )
      assert.equal(estado.incidenteSeleccionadoId, null)

      // 4. Si se abre nuevamente el popup de INC-1 y se aplica un filtro que lo mantiene visible,
      // su selección y popup permanecen abiertos
      controlador.seleccionarIncidente('INC-1')
      assert.equal(controlador.obtenerEstado().incidenteSeleccionadoId, 'INC-1')

      await controlador.cambiarFiltro('estadoId', ESTADO_NUEVO_ID)
      estado = controlador.obtenerEstado()
      assert.deepEqual(
        estado.marcadores.map((m) => m.id),
        ['INC-1'],
      )
      assert.equal(estado.incidenteSeleccionadoId, 'INC-1')
    } finally {
      apiClient.defaults.adapter = adapterOriginal
    }
  })
})

describe('Integración de la barra compartida con el mapa Web (#321)', () => {
  it('serializa los cuatro filtros combinados y omite los campos vacíos', async () => {
    const adapterOriginal = apiClient.defaults.adapter
    const parametrosRecibidos: Record<string, string>[] = []

    apiClient.defaults.adapter = async (config) => {
      parametrosRecibidos.push({
        ...((config.params ?? {}) as Record<string, string>),
      })
      return {
        data: [incidenteBase],
        status: 200,
        statusText: 'OK',
        headers: {},
        config,
      }
    }

    try {
      await obtenerIncidentesParaMapa(undefined, FILTROS_MAPA_INICIALES)
      assert.deepEqual(parametrosRecibidos[0], {})

      await obtenerIncidentesParaMapa(undefined, {
        ciudad: '  Temuco  ',
        comuna: ' Padre Las Casas ',
        estadoId: `  ${ESTADO_ATENCION_ID} `,
        categoriaId: `${CATEGORIA_ALUMBRADO_ID}  `,
      })
      assert.deepEqual(parametrosRecibidos[1], {
        ciudad: 'Temuco',
        comuna: 'Padre Las Casas',
        estadoId: ESTADO_ATENCION_ID,
        categoriaId: CATEGORIA_ALUMBRADO_ID,
      })
    } finally {
      apiClient.defaults.adapter = adapterOriginal
    }
  })

  it('actualiza los marcadores y la fuente de clústeres con los cuatro filtros aplicados', async () => {
    const adapterOriginal = apiClient.defaults.adapter
    const enPucion: Incidente = {
      ...incidenteSecundario,
      id: 'INC-PUC',
      ubicacion: { ...incidenteSecundario.ubicacion, comuna: 'Pucón' },
    }
    const enPadreLasCasas: Incidente = {
      ...incidenteBase,
      id: 'INC-PLC',
      ubicacion: { ...incidenteBase.ubicacion, comuna: 'Padre Las Casas' },
    }
    const catalogo: Incidente[] = [
      incidenteBase,
      incidenteSecundario,
      enPucion,
      enPadreLasCasas,
    ]

    apiClient.defaults.adapter = async (config) => {
      const params = (config.params ?? {}) as Record<string, string>
      const comunasDeTemuco = ['Temuco', 'Padre Las Casas']
      const filtrados = catalogo.filter((incidente) => {
        const comuna = incidente.ubicacion?.comuna ?? ''
        const porCiudad =
          !params.ciudad ||
          (params.ciudad === 'Temuco' && comunasDeTemuco.includes(comuna))
        const porComuna = !params.comuna || comuna === params.comuna
        const porEstado =
          !params.estadoId || incidente.estadoId === params.estadoId
        const porCategoria =
          !params.categoriaId || incidente.categoriaId === params.categoriaId
        return porCiudad && porComuna && porEstado && porCategoria
      })

      return {
        data: filtrados,
        status: 200,
        statusText: 'OK',
        headers: {},
        config,
      }
    }

    try {
      const todos = await obtenerIncidentesParaMapa(
        undefined,
        FILTROS_MAPA_INICIALES,
      )
      assert.deepEqual(
        mapearIncidentesAMarcadores(todos).map((marcador) => marcador.id),
        ['INC-1', 'INC-2', 'INC-PUC', 'INC-PLC'],
      )

      const combinados = await obtenerIncidentesParaMapa(undefined, {
        ciudad: 'Temuco',
        comuna: 'Padre Las Casas',
        estadoId: ESTADO_NUEVO_ID,
        categoriaId: CATEGORIA_INCENDIO_ID,
      })
      assert.deepEqual(
        mapearIncidentesAMarcadores(combinados).map((marcador) => marcador.id),
        ['INC-PLC'],
      )

      const sinResultados = await obtenerIncidentesParaMapa(undefined, {
        ciudad: 'Temuco',
        comuna: 'Padre Las Casas',
        estadoId: ESTADO_ATENCION_ID,
        categoriaId: CATEGORIA_INCENDIO_ID,
      })
      assert.deepEqual(mapearIncidentesAMarcadores(sinResultados), [])
    } finally {
      apiClient.defaults.adapter = adapterOriginal
    }
  })

  it('aplica la cascada ciudad/comuna en el controlador del mapa', async () => {
    const adapterOriginal = apiClient.defaults.adapter
    const parametrosRecibidos: Record<string, string>[] = []

    apiClient.defaults.adapter = async (config) => {
      parametrosRecibidos.push({
        ...((config.params ?? {}) as Record<string, string>),
      })
      return {
        data: [],
        status: 200,
        statusText: 'OK',
        headers: {},
        config,
      }
    }

    try {
      const controlador = crearControladorIncidentesMapa()
      await controlador.cargarInicial()
      await controlador.cambiarFiltro('comuna', 'Pucón')
      assert.equal(controlador.obtenerEstado().filtros.comuna, 'Pucón')

      // Cambiar de ciudad descarta una comuna que ya no pertenece a ella.
      await controlador.cambiarFiltro('ciudad', 'Temuco')
      let estado = controlador.obtenerEstado()
      assert.equal(estado.filtros.ciudad, 'Temuco')
      assert.equal(estado.filtros.comuna, '')
      assert.deepEqual(parametrosRecibidos[parametrosRecibidos.length - 1], { ciudad: 'Temuco' })

      await controlador.cambiarFiltro('comuna', 'Padre Las Casas')
      estado = controlador.obtenerEstado()
      assert.equal(estado.filtros.comuna, 'Padre Las Casas')
      assert.equal(estado.hayFiltros, true)

      await controlador.cambiarFiltros({
        ciudad: 'Villarrica',
        comuna: 'Pucón',
        estadoId: ESTADO_ATENCION_ID,
        categoriaId: CATEGORIA_ALUMBRADO_ID,
      })
      estado = controlador.obtenerEstado()
      assert.deepEqual(estado.filtros, {
        ciudad: 'Villarrica',
        comuna: 'Pucón',
        estadoId: ESTADO_ATENCION_ID,
        categoriaId: CATEGORIA_ALUMBRADO_ID,
      })
      assert.deepEqual(parametrosRecibidos[parametrosRecibidos.length - 1], {
        ciudad: 'Villarrica',
        comuna: 'Pucón',
        estadoId: ESTADO_ATENCION_ID,
        categoriaId: CATEGORIA_ALUMBRADO_ID,
      })

      await controlador.restablecerFiltros()
      assert.deepEqual(
        controlador.obtenerEstado().filtros,
        FILTROS_MAPA_INICIALES,
      )
      assert.deepEqual(parametrosRecibidos[parametrosRecibidos.length - 1], {})
    } finally {
      apiClient.defaults.adapter = adapterOriginal
    }
  })

  it('descarta una respuesta obsoleta cuando cambia la ubicación durante la consulta', async () => {
    const adapterOriginal = apiClient.defaults.adapter
    let notificarEnVuelo!: () => void
    let resolverLenta!: (datos: Incidente[]) => void
    let senalLenta: { aborted: boolean } | undefined

    const primeraEnVuelo = new Promise<void>((resolve) => {
      notificarEnVuelo = resolve
    })

    apiClient.defaults.adapter = (config) => {
      const params = (config.params ?? {}) as Record<string, string>

      if (params.ciudad === 'Temuco') {
        senalLenta = config.signal ?? undefined
        notificarEnVuelo()
        return new Promise((resolve) => {
          resolverLenta = (datos) => {
            resolve({
              data: datos,
              status: 200,
              statusText: 'OK',
              headers: {},
              config,
            })
          }
        })
      }

      return Promise.resolve({
        data: [incidenteSecundario],
        status: 200,
        statusText: 'OK',
        headers: {},
        config,
      })
    }

    try {
      const controlador = crearControladorIncidentesMapa()
      const consultaLenta = controlador.cambiarFiltro('ciudad', 'Temuco')
      await primeraEnVuelo

      await controlador.cambiarFiltro('ciudad', 'Villarrica')
      assert.equal(senalLenta?.aborted, true)

      let estado = controlador.obtenerEstado()
      assert.equal(estado.filtros.ciudad, 'Villarrica')
      assert.deepEqual(
        estado.marcadores.map((marcador) => marcador.id),
        ['INC-2'],
      )

      resolverLenta([incidenteBase])
      await consultaLenta

      estado = controlador.obtenerEstado()
      assert.equal(estado.filtros.ciudad, 'Villarrica')
      assert.deepEqual(
        estado.marcadores.map((marcador) => marcador.id),
        ['INC-2'],
      )
    } finally {
      apiClient.defaults.adapter = adapterOriginal
    }
  })

  it('conserva y limpia la selección controlada al filtrar por ubicación', async () => {
    const adapterOriginal = apiClient.defaults.adapter
    const enPucion: Incidente = {
      ...incidenteSecundario,
      id: 'INC-PUC',
      ubicacion: { ...incidenteSecundario.ubicacion, comuna: 'Pucón' },
    }
    const catalogo: Incidente[] = [incidenteBase, enPucion]

    apiClient.defaults.adapter = async (config) => {
      const params = (config.params ?? {}) as Record<string, string>
      const comunasPorCiudad: Record<string, string[]> = {
        Temuco: ['Temuco', 'Padre Las Casas'],
        Villarrica: ['Villarrica', 'Pucón'],
      }
      const filtrados = catalogo.filter((incidente) => {
        const comuna = incidente.ubicacion?.comuna ?? ''
        const porCiudad =
          !params.ciudad ||
          (comunasPorCiudad[params.ciudad] ?? []).includes(comuna)
        const porComuna = !params.comuna || comuna === params.comuna
        return porCiudad && porComuna
      })

      return {
        data: filtrados,
        status: 200,
        statusText: 'OK',
        headers: {},
        config,
      }
    }

    try {
      const controlador = crearControladorIncidentesMapa()
      await controlador.cargarInicial()
      controlador.seleccionarIncidente('INC-1')
      assert.equal(controlador.obtenerEstado().incidenteSeleccionadoId, 'INC-1')

      await controlador.cambiarFiltro('ciudad', 'Villarrica')
      let estado = controlador.obtenerEstado()
      assert.deepEqual(
        estado.marcadores.map((marcador) => marcador.id),
        ['INC-PUC'],
      )
      assert.equal(estado.incidenteSeleccionadoId, null)

      controlador.seleccionarIncidente('INC-PUC')
      await controlador.cambiarFiltro('comuna', 'Villarrica')
      estado = controlador.obtenerEstado()
      assert.deepEqual(estado.marcadores, [])
      assert.equal(estado.incidenteSeleccionadoId, null)

      await controlador.restablecerFiltros()
      estado = controlador.obtenerEstado()
      assert.deepEqual(
        estado.marcadores.map((marcador) => marcador.id),
        ['INC-1', 'INC-PUC'],
      )
      assert.equal(estado.incidenteSeleccionadoId, null)
    } finally {
      apiClient.defaults.adapter = adapterOriginal
    }
  })

  it('calcula límites de encuadre válidos, deduce duplicados y acepta el cero', () => {
    assert.equal(esCoordenadaValida(0, 0), true)
    assert.equal(esCoordenadaValida(91, 0), false)

    assert.deepEqual(
      obtenerLimitesEncuadreMapa([
        { ...marcadorBase, id: 'A', latitud: -38.7, longitud: -72.6 },
        { ...marcadorBase, id: 'B', latitud: -38.8, longitud: -72.5 },
        { ...marcadorBase, id: 'C', latitud: 200, longitud: -72.5 },
        { ...marcadorBase, id: 'A', latitud: 0, longitud: 0 },
      ]),
      [
        [-38.8, -72.6],
        [-38.7, -72.5],
      ],
    )
    assert.deepEqual(
      obtenerLimitesEncuadreMapa([
        { ...marcadorBase, latitud: 0, longitud: 0 },
      ]),
      [
        [0, 0],
        [0, 0],
      ],
    )
    assert.equal(obtenerLimitesEncuadreMapa([]), null)
    assert.equal(
      obtenerLimitesEncuadreMapa([
        { ...marcadorBase, id: 'NAN', latitud: Number.NaN, longitud: 0 },
        { ...marcadorBase, id: 'INF', latitud: 0, longitud: Infinity },
      ]),
      null,
    )
    assert.deepEqual(FIT_BOUNDS_PADDING, [32, 32])
    assert.ok(FIT_BOUNDS_MAX_ZOOM <= MAX_ZOOM)
  })

  it('captura el viewport del mapa para restaurarlo tras un remontaje por tiles', () => {
    assert.deepEqual(
      capturarViewportMapa({
        getCenter: () => ({ lat: -38.7359, lng: -72.5904 }),
        getZoom: () => 14,
      }),
      { centro: [-38.7359, -72.5904], zoom: 14 },
    )

    const invalidos: Parameters<typeof capturarViewportMapa>[0][] = [
      null,
      undefined,
      { getCenter: () => ({ lat: Number.NaN, lng: -72.5904 }), getZoom: () => 14 },
      { getCenter: () => ({ lat: -38.7359, lng: 200 }), getZoom: () => 14 },
      { getCenter: () => ({ lat: -38.7359, lng: -72.5904 }), getZoom: () => Number.NaN },
      { getCenter: () => ({ lat: -38.7359, lng: -72.5904 }), getZoom: () => MIN_ZOOM - 1 },
      { getCenter: () => ({ lat: -38.7359, lng: -72.5904 }), getZoom: () => MAX_ZOOM + 1 },
      {
        getCenter: () => {
          throw new Error('mapa sin centro')
        },
        getZoom: () => 14,
      },
    ]
    for (const mapa of invalidos) {
      assert.equal(capturarViewportMapa(mapa), null)
    }
  })

  it('normaliza la clave de ubicación sin reaccionar a cambios de estado o categoría', () => {
    const claveBase = claveFiltrosUbicacionMapa({
      ciudad: 'Temuco',
      comuna: 'Padre Las Casas',
      estadoId: ESTADO_NUEVO_ID,
      categoriaId: '',
    })
    assert.equal(claveBase, 'temuco|padre las casas')
    assert.equal(
      claveFiltrosUbicacionMapa({
        ciudad: '  TÉMUCO ',
        comuna: ' padre las casas  ',
        estadoId: ESTADO_ATENCION_ID,
        categoriaId: CATEGORIA_INCENDIO_ID,
      }),
      claveBase,
    )
    assert.notEqual(
      claveFiltrosUbicacionMapa({ ciudad: 'Temuco', comuna: 'Pucón' }),
      claveBase,
    )
    assert.equal(claveFiltrosUbicacionMapa(FILTROS_MAPA_INICIALES), '|')
  })

  it('sólo solicita encuadre con consulta terminada, sin error y con coordenadas válidas', () => {
    const inicial: EstadoEncuadreMapa = { claveAplicada: '|', ultimoId: 0 }
    const marcadores = [{ ...marcadorBase }]

    const duranteCarga = resolverSolicitudEncuadreMapa(inicial, {
      claveUbicacion: 'temuco|',
      cargando: true,
      error: null,
      marcadores,
    })
    assert.equal(duranteCarga.solicitud, null)
    assert.deepEqual(duranteCarga.estado, inicial)

    const conError = resolverSolicitudEncuadreMapa(inicial, {
      claveUbicacion: 'temuco|',
      cargando: false,
      error: new Error('falló la consulta'),
      marcadores,
    })
    assert.equal(conError.solicitud, null)

    const sinCoordenadas = resolverSolicitudEncuadreMapa(inicial, {
      claveUbicacion: 'temuco|',
      cargando: false,
      error: null,
      marcadores: [],
    })
    assert.equal(sinCoordenadas.solicitud, null)
    assert.equal(sinCoordenadas.estado.claveAplicada, 'temuco|')

    const valido = resolverSolicitudEncuadreMapa(inicial, {
      claveUbicacion: 'temuco|',
      cargando: false,
      error: null,
      marcadores,
    })
    assert.equal(valido.solicitud?.id, 1)
    assert.deepEqual(valido.solicitud?.limites, [
      [marcadorBase.latitud, marcadorBase.longitud],
      [marcadorBase.latitud, marcadorBase.longitud],
    ])
    assert.equal(valido.estado.ultimoId, 1)
  })

  it('no repite el encuadre de una ubicación y aumenta el identificador en cambios posteriores', () => {
    let estado: EstadoEncuadreMapa = { claveAplicada: '|', ultimoId: 0 }
    const marcadores = [{ ...marcadorBase }]
    const contexto = (claveUbicacion: string) => ({
      claveUbicacion,
      cargando: false,
      error: null,
      marcadores,
    })

    const primero = resolverSolicitudEncuadreMapa(estado, contexto('temuco|'))
    estado = primero.estado
    assert.equal(primero.solicitud?.id, 1)

    const repetido = resolverSolicitudEncuadreMapa(estado, contexto('temuco|'))
    assert.equal(repetido.solicitud, null)
    assert.deepEqual(repetido.estado, estado)

    const segundo = resolverSolicitudEncuadreMapa(
      estado,
      contexto('temuco|pucon'),
    )
    assert.equal(segundo.solicitud?.id, 2)
    assert.equal(segundo.estado.ultimoId, 2)
  })
})

/** jsdom normaliza los colores hexadecimales a `rgb(r, g, b)`. */
function convertirHexARgb(hex: string): string {
  const valor = hex.replace('#', '')
  const rojo = Number.parseInt(valor.slice(0, 2), 16)
  const verde = Number.parseInt(valor.slice(2, 4), 16)
  const azul = Number.parseInt(valor.slice(4, 6), 16)
  return `rgb(${rojo}, ${verde}, ${azul})`
}

describe('Iconos de prioridad en el DOM real (#323)', () => {
  const casos = [
    {
      prioridad: 5,
      categoria: 'critica',
      etiqueta: 'Crítica',
      color: '#B91C1C',
      simbolo: '!!',
    },
    {
      prioridad: 4,
      categoria: 'alta',
      etiqueta: 'Alta',
      color: '#C2410C',
      simbolo: '!',
    },
    {
      prioridad: 3,
      categoria: 'media',
      etiqueta: 'Media',
      color: '#1D4ED8',
      simbolo: '–',
    },
    {
      prioridad: 2,
      categoria: 'baja',
      etiqueta: 'Baja',
      color: '#15803D',
      simbolo: '↓',
    },
    {
      prioridad: 1,
      categoria: 'baja',
      etiqueta: 'Baja',
      color: '#15803D',
      simbolo: '↓',
    },
  ] as const

  it('genera símbolo, color, clase, rol y etiqueta accesible para los cinco niveles', () => {
    for (const caso of casos) {
      const elemento = crearElementoPrioridadMarcador(
        { ...marcadorBase, prioridad: caso.prioridad },
        document,
      )

      assert.equal(elemento.tagName, 'SPAN')
      assert.equal(elemento.className, 'incident-map__marker-circulo')
      assert.equal(elemento.getAttribute('data-prioridad'), caso.categoria)
      assert.equal(elemento.getAttribute('role'), 'img')
      assert.equal(elemento.textContent, caso.simbolo)
      assert.equal(
        elemento.style.backgroundColor,
        convertirHexARgb(caso.color),
      )
      assert.equal(
        elemento.getAttribute('aria-label'),
        `Prioridad ${caso.etiqueta}, nivel ${caso.prioridad}`,
      )
    }
  })

  it('usa el respaldo neutral para prioridad inválida o nula en el DOM real', () => {
    const prioridades: (number | null | undefined)[] = [
      null,
      undefined,
      0,
      6,
      1.5,
      Number.NaN,
      Number.POSITIVE_INFINITY,
    ]

    for (const prioridad of prioridades) {
      const elemento = crearElementoPrioridadMarcador(
        { ...marcadorBase, prioridad },
        document,
      )

      assert.equal(elemento.getAttribute('data-prioridad'), 'sin-prioridad')
      assert.equal(elemento.getAttribute('role'), 'img')
      assert.equal(elemento.textContent, '?')
      assert.equal(
        elemento.style.backgroundColor,
        convertirHexARgb('#64748B'),
      )
      assert.equal(elemento.getAttribute('aria-label'), 'Sin prioridad')
    }
  })
})

function fijarTamanoMapa(
  contenedor: HTMLElement,
  ancho: number,
  alto: number,
): void {
  Object.defineProperty(contenedor, 'clientWidth', {
    configurable: true,
    value: ancho,
  })
  Object.defineProperty(contenedor, 'clientHeight', {
    configurable: true,
    value: alto,
  })
}

interface MarcadorClusterPrueba extends L.Marker {
  incidenteId: string
}

function crearMarcadorClusterPrueba(
  incidenteId: string,
  coordenada: readonly [number, number],
): MarcadorClusterPrueba {
  const marcador = L.marker([
    coordenada[0],
    coordenada[1],
  ]) as MarcadorClusterPrueba
  marcador.incidenteId = incidenteId
  return marcador
}

/** Detecta una capa clúster usando su API pública en tiempo de ejecución. */
function esClusterMarkerCluster(
  capa: L.Layer | null,
): capa is L.MarkerCluster {
  const candidato = capa as Partial<L.MarkerCluster> | null
  return Boolean(
    candidato &&
      typeof candidato.getChildCount === 'function' &&
      typeof candidato.getAllChildMarkers === 'function',
  )
}

function idsDelCluster(cluster: L.MarkerCluster): string[] {
  return cluster
    .getAllChildMarkers()
    .map((marcador) => (marcador as MarcadorClusterPrueba).incidenteId)
    .sort()
}

function crearMapaDePrueba(): {
  contenedor: HTMLDivElement
  mapa: L.Map
} {
  const contenedor = document.createElement('div')
  fijarTamanoMapa(contenedor, 800, 600)
  document.body.appendChild(contenedor)

  // Animaciones deshabilitadas: el algoritmo agrupa de forma síncrona en jsdom.
  const mapa = L.map(contenedor, {
    center: [-38.7359, -72.5904],
    zoom: 10,
    minZoom: 8,
    maxZoom: 18,
    zoomAnimation: false,
    fadeAnimation: false,
    markerZoomAnimation: false,
  })

  return { contenedor, mapa }
}

describe('Agrupación real con Leaflet MarkerCluster (#323)', () => {
  it('agrupa exactamente los cuatro cercanos, conserva el aislado y muestra el conteo', () => {
    const { contenedor, mapa } = crearMapaDePrueba()

    try {
      const grupo = L.markerClusterGroup({ showCoverageOnHover: false })
      mapa.addLayer(grupo)

      const cercanos = COORDENADAS_CERCANAS_MAPA.map((coordenada, indice) => {
        const marcador = crearMarcadorClusterPrueba(
          IDS_CERCANOS_MAPA[indice],
          coordenada,
        )
        grupo.addLayer(marcador)
        return marcador
      })
      const aislado = crearMarcadorClusterPrueba(
        ID_AISLADO_MAPA,
        COORDENADA_AISLADA_MAPA,
      )
      grupo.addLayer(aislado)

      const padres = cercanos.map((marcador) =>
        grupo.getVisibleParent(marcador),
      )
      assert.equal(padres.every(esClusterMarkerCluster), true)

      const cluster = padres[0]
      assert.ok(esClusterMarkerCluster(cluster))
      assert.equal(cluster.getChildCount(), 4)
      assert.deepEqual(idsDelCluster(cluster), [...IDS_CERCANOS_MAPA].sort())
      assert.equal(cluster.getAllChildMarkers().includes(aislado), false)

      const padreAislado = grupo.getVisibleParent(aislado)
      assert.equal(padreAislado, aislado)
      assert.equal(esClusterMarkerCluster(padreAislado), false)

      const iconosCluster = contenedor.querySelectorAll('.marker-cluster')
      assert.equal(iconosCluster.length, 1)
      assert.equal(iconosCluster[0].textContent, '4')
      assert.equal(
        cluster.getChildCount() + 1,
        IDS_CERCANOS_MAPA.length + 1,
      )
    } finally {
      mapa.remove()
      contenedor.remove()
    }
  })

  it('separa los marcadores cercanos al aumentar el zoom según el algoritmo real', () => {
    const { contenedor, mapa } = crearMapaDePrueba()

    try {
      const grupo = L.markerClusterGroup({ showCoverageOnHover: false })
      mapa.addLayer(grupo)

      const cercanos = COORDENADAS_CERCANAS_MAPA.map((coordenada, indice) => {
        const marcador = crearMarcadorClusterPrueba(
          IDS_CERCANOS_MAPA[indice],
          coordenada,
        )
        grupo.addLayer(marcador)
        return marcador
      })

      for (const marcador of cercanos) {
        assert.equal(
          esClusterMarkerCluster(grupo.getVisibleParent(marcador)),
          true,
        )
      }

      // A zoom 14 los ~1–1,7 km entre puntos superan el radio de 80 px.
      mapa.setZoom(14, { animate: false })

      for (const marcador of cercanos) {
        assert.equal(grupo.getVisibleParent(marcador), marcador)
      }
    } finally {
      mapa.remove()
      contenedor.remove()
    }
  })
})