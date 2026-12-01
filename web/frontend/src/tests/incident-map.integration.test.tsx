import { act, createElement, type ReactElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { IncidentMap } from '../components/map/IncidentMap'
import { mapearIncidentesAMarcadores } from '../components/map/incidentMarkers'
import type { IncidentMapMarker } from '../components/map/mapConfig'
import { IncidentMapPage } from '../pages/map/IncidentMapPage'
import { apiClient } from '../services/api'
import type { Incidente } from '../types/incidente'
import {
  CATEGORIA_ALUMBRADO_MAPA,
  CATEGORIA_INCENDIO_MAPA,
  CIUDAD_LAUTARO_MAPA,
  CIUDAD_TEMUCO_MAPA,
  COMUNA_PADRE_LAS_CASAS_MAPA,
  ESTADO_NUEVO_MAPA,
  INCIDENTES_MAPA_PRUEBA,
} from './incidentMapFixtures'

/**
 * Pruebas de integración React + Leaflet + MarkerCluster del Issue #323.
 *
 * Todo el tráfico HTTP se resuelve con un adaptador de axios controlado: sin
 * backend, sin base de datos y sin red. jsdom no ejecuta el layout real, por lo
 * que se fija el tamaño del contenedor de Leaflet a 800×600 para que
 * MarkerCluster calcule distancias en píxeles de forma determinista.
 */

const adaptadorOriginal = apiClient.defaults.adapter
const descriptorAnchoOriginal = Object.getOwnPropertyDescriptor(
  HTMLElement.prototype,
  'clientWidth',
)
const descriptorAltoOriginal = Object.getOwnPropertyDescriptor(
  HTMLElement.prototype,
  'clientHeight',
)

let contenedor: HTMLDivElement
let raiz: Root | null = null

function instalarDimensionesMapa(): void {
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', {
    configurable: true,
    get(this: HTMLElement) {
      return this.classList.contains('leaflet-container') ? 800 : 0
    },
  })
  Object.defineProperty(HTMLElement.prototype, 'clientHeight', {
    configurable: true,
    get(this: HTMLElement) {
      return this.classList.contains('leaflet-container') ? 600 : 0
    },
  })
}

function restaurarDimensionesMapa(): void {
  if (descriptorAnchoOriginal) {
    Object.defineProperty(
      HTMLElement.prototype,
      'clientWidth',
      descriptorAnchoOriginal,
    )
  }
  if (descriptorAltoOriginal) {
    Object.defineProperty(
      HTMLElement.prototype,
      'clientHeight',
      descriptorAltoOriginal,
    )
  }
}

/** Vacía microtareas y efectos pendientes sin usar temporizadores. */
async function asentar(): Promise<void> {
  for (let paso = 0; paso < 6; paso += 1) {
    await act(async () => {
      await Promise.resolve()
    })
  }
}

async function montar(elemento: ReactElement): Promise<void> {
  const raizActual = createRoot(contenedor)
  raiz = raizActual
  await act(async () => {
    raizActual.render(elemento)
  })
  await asentar()
}

async function volverARenderizar(elemento: ReactElement): Promise<void> {
  if (!raiz) {
    throw new Error('La raíz de React no está montada')
  }
  const raizActual = raiz
  await act(async () => {
    raizActual.render(elemento)
  })
  await asentar()
}

function instalarAdaptador(catalogo: readonly Incidente[]): void {
  const comunasPorCiudad: Record<string, readonly string[]> = {
    [CIUDAD_TEMUCO_MAPA]: ['Temuco', 'Padre Las Casas'],
    [CIUDAD_LAUTARO_MAPA]: ['Lautaro'],
  }

  apiClient.defaults.adapter = async (config) => {
    const params = (config.params ?? {}) as Record<string, string>
    const filtrados = catalogo.filter((incidente) => {
      const comuna = incidente.ubicacion?.comuna ?? ''
      const porCiudad =
        !params.ciudad ||
        (comunasPorCiudad[params.ciudad] ?? []).includes(comuna)

      return (
        porCiudad &&
        (!params.comuna || comuna === params.comuna) &&
        (!params.estadoId || incidente.estadoId === params.estadoId) &&
        (!params.categoriaId ||
          incidente.categoriaId === params.categoriaId)
      )
    })

    return {
      data: filtrados,
      status: 200,
      statusText: 'OK',
      headers: {},
      config,
    }
  }
}

function iconosCluster(): Element[] {
  return Array.from(contenedor.querySelectorAll('.marker-cluster'))
}

function marcadoresVisibles(): HTMLElement[] {
  return Array.from(
    contenedor.querySelectorAll<HTMLElement>('.incident-map__marker'),
  )
}

function circulosVisibles(): HTMLElement[] {
  return Array.from(
    contenedor.querySelectorAll<HTMLElement>(
      '.incident-map__marker-circulo',
    ),
  )
}

function textoContadorFiltros(): string | null {
  return (
    contenedor.querySelector('[data-testid="incident-filter-bar-count"]')
      ?.textContent ?? null
  )
}

function botonLimpiar(): HTMLButtonElement {
  const boton = contenedor.querySelector<HTMLButtonElement>(
    '[data-testid="incident-filter-bar-clear"]',
  )
  if (!boton) {
    throw new Error('No se encontró el botón Limpiar filtros')
  }
  return boton
}

function seleccionarFiltro(testId: string, valor: string): void {
  const select = contenedor.querySelector<HTMLSelectElement>(
    `[data-testid="${testId}"]`,
  )
  if (!select) {
    throw new Error(`No se encontró el filtro ${testId}`)
  }

  const descriptorValor = Object.getOwnPropertyDescriptor(
    HTMLSelectElement.prototype,
    'value',
  )
  if (descriptorValor?.set) {
    descriptorValor.set.call(select, valor)
  } else {
    select.value = valor
  }

  select.dispatchEvent(new Event('change', { bubbles: true }))
}

async function cambiarFiltro(testId: string, valor: string): Promise<void> {
  await act(async () => {
    seleccionarFiltro(testId, valor)
  })
  await asentar()
}

async function limpiarFiltros(): Promise<void> {
  const boton = botonLimpiar()
  await act(async () => {
    boton.click()
  })
  await asentar()
}

async function montarPagina(): Promise<void> {
  await montar(
    createElement(
      MemoryRouter,
      null,
      createElement(IncidentMapPage),
    ),
  )
}

function convertirHexARgb(hex: string): string {
  const valor = hex.replace('#', '')
  const rojo = Number.parseInt(valor.slice(0, 2), 16)
  const verde = Number.parseInt(valor.slice(2, 4), 16)
  const azul = Number.parseInt(valor.slice(4, 6), 16)
  return `rgb(${rojo}, ${verde}, ${azul})`
}

beforeEach(() => {
  instalarDimensionesMapa()
  contenedor = document.createElement('div')
  document.body.appendChild(contenedor)
})

afterEach(async () => {
  if (raiz) {
    const raizActual = raiz
    raiz = null
    await act(async () => {
      raizActual.unmount()
    })
  }

  apiClient.defaults.adapter = adaptadorOriginal
  contenedor.remove()
  restaurarDimensionesMapa()
})

describe('IncidentMap usa MarkerCluster real (#323)', () => {
  it('muestra un clúster de cuatro y conserva el marcador aislado', async () => {
    const marcadores = mapearIncidentesAMarcadores(INCIDENTES_MAPA_PRUEBA)

    await montar(createElement(IncidentMap, { markers: marcadores }))

    expect(iconosCluster()).toHaveLength(1)
    expect(iconosCluster()[0].textContent).toBe('4')
    expect(marcadoresVisibles()).toHaveLength(1)

    const [circulo] = circulosVisibles()
    expect(circulo.getAttribute('data-prioridad')).toBe('baja')
    expect(circulo.getAttribute('aria-label')).toBe(
      'Prioridad Baja, nivel 1',
    )
  })

  it('actualiza el grupo al cambiar los marcadores sin duplicar capas', async () => {
    const todos = mapearIncidentesAMarcadores(INCIDENTES_MAPA_PRUEBA)
    const soloAislado = todos.filter(
      (marcador) => marcador.prioridad === 1,
    )

    await montar(createElement(IncidentMap, { markers: todos }))
    expect(iconosCluster()).toHaveLength(1)
    expect(iconosCluster()[0].textContent).toBe('4')
    expect(marcadoresVisibles()).toHaveLength(1)

    await volverARenderizar(
      createElement(IncidentMap, { markers: soloAislado }),
    )
    expect(iconosCluster()).toHaveLength(0)
    expect(marcadoresVisibles()).toHaveLength(1)
    expect(circulosVisibles()[0].getAttribute('data-prioridad')).toBe('baja')

    await volverARenderizar(createElement(IncidentMap, { markers: todos }))
    expect(iconosCluster()).toHaveLength(1)
    expect(iconosCluster()[0].textContent).toBe('4')
    expect(marcadoresVisibles()).toHaveLength(1)

    await volverARenderizar(createElement(IncidentMap, { markers: [] }))
    expect(iconosCluster()).toHaveLength(0)
    expect(marcadoresVisibles()).toHaveLength(0)
  })

  it('renderiza el icono Leaflet real de cada prioridad', async () => {
    const marcadores: IncidentMapMarker[] = [
      { id: 'P5', latitud: -38.6, longitud: -72.75, titulo: 'P5', prioridad: 5 },
      { id: 'P4', latitud: -38.6, longitud: -72.45, titulo: 'P4', prioridad: 4 },
      { id: 'P3', latitud: -38.85, longitud: -72.75, titulo: 'P3', prioridad: 3 },
      { id: 'P2', latitud: -38.85, longitud: -72.45, titulo: 'P2', prioridad: 2 },
      {
        id: 'P1',
        latitud: -38.7359,
        longitud: -72.5904,
        titulo: 'P1',
        prioridad: 1,
      },
    ]

    await montar(createElement(IncidentMap, { markers: marcadores }))

    expect(iconosCluster()).toHaveLength(0)
    expect(marcadoresVisibles()).toHaveLength(5)

    const casos = [
      {
        etiqueta: 'Crítica',
        nivel: 5,
        categoria: 'critica',
        color: '#B91C1C',
        simbolo: '!!',
      },
      {
        etiqueta: 'Alta',
        nivel: 4,
        categoria: 'alta',
        color: '#C2410C',
        simbolo: '!',
      },
      {
        etiqueta: 'Media',
        nivel: 3,
        categoria: 'media',
        color: '#1D4ED8',
        simbolo: '–',
      },
      {
        etiqueta: 'Baja',
        nivel: 2,
        categoria: 'baja',
        color: '#15803D',
        simbolo: '↓',
      },
      {
        etiqueta: 'Baja',
        nivel: 1,
        categoria: 'baja',
        color: '#15803D',
        simbolo: '↓',
      },
    ] as const

    const porEtiqueta = new Map(
      circulosVisibles().map((circulo) => [
        circulo.getAttribute('aria-label'),
        circulo,
      ]),
    )

    for (const caso of casos) {
      const circulo = porEtiqueta.get(
        `Prioridad ${caso.etiqueta}, nivel ${caso.nivel}`,
      )
      expect(circulo).toBeDefined()
      if (!circulo) {
        throw new Error(`Falta el icono de ${caso.etiqueta} ${caso.nivel}`)
      }

      expect(circulo.textContent).toBe(caso.simbolo)
      expect(circulo.getAttribute('data-prioridad')).toBe(caso.categoria)
      expect(circulo.getAttribute('role')).toBe('img')
      expect(circulo.style.backgroundColor).toBe(
        convertirHexARgb(caso.color),
      )

      const marcador = circulo.closest('.incident-map__marker')
      expect(marcador).toBeInstanceOf(HTMLElement)
      if (marcador instanceof HTMLElement) {
        expect(marcador.tagName).toBe('DIV')
        expect(marcador.classList.contains('leaflet-marker-icon')).toBe(true)
      }
    }
  })

  it('renderiza el icono neutral cuando la prioridad es inválida o nula', async () => {
    const marcadores: IncidentMapMarker[] = [
      {
        id: 'SIN-PRIORIDAD',
        latitud: -38.6,
        longitud: -72.75,
        titulo: 'Inválida',
        prioridad: 99,
      },
      {
        id: 'NULA',
        latitud: -38.6,
        longitud: -72.45,
        titulo: 'Nula',
        prioridad: null,
      },
    ]

    await montar(createElement(IncidentMap, { markers: marcadores }))

    expect(iconosCluster()).toHaveLength(0)
    expect(marcadoresVisibles()).toHaveLength(2)

    for (const circulo of circulosVisibles()) {
      expect(circulo.getAttribute('data-prioridad')).toBe('sin-prioridad')
      expect(circulo.textContent).toBe('?')
      expect(circulo.getAttribute('aria-label')).toBe('Sin prioridad')
      expect(circulo.style.backgroundColor).toBe(
        convertirHexARgb('#64748B'),
      )
    }
  })
})

describe('Filtros del mapa integrados con marcadores y clústeres (#323)', () => {
  it('parte del conjunto completo con un clúster de cuatro y un aislado', async () => {
    instalarAdaptador(INCIDENTES_MAPA_PRUEBA)
    await montarPagina()

    expect(textoContadorFiltros()).toBe('0')
    expect(iconosCluster()).toHaveLength(1)
    expect(iconosCluster()[0].textContent).toBe('4')
    expect(marcadoresVisibles()).toHaveLength(1)
    expect(circulosVisibles()[0].getAttribute('aria-label')).toBe(
      'Prioridad Baja, nivel 1',
    )
    expect(
      contenedor.querySelector('.mapa-nota')?.textContent ?? '',
    ).toContain('Mostrando 5 de 5 incidentes')
  })

  it('filtra por estado y actualiza el clúster y los marcadores', async () => {
    instalarAdaptador(INCIDENTES_MAPA_PRUEBA)
    await montarPagina()

    await cambiarFiltro(
      'incident-filter-bar-estado',
      ESTADO_NUEVO_MAPA.id,
    )

    expect(textoContadorFiltros()).toBe('1')
    expect(iconosCluster()).toHaveLength(1)
    expect(iconosCluster()[0].textContent).toBe('2')
    expect(marcadoresVisibles()).toHaveLength(1)
    expect(circulosVisibles()[0].getAttribute('data-prioridad')).toBe('baja')
    expect(circulosVisibles()[0].getAttribute('aria-label')).toBe(
      'Prioridad Baja, nivel 1',
    )
    expect(
      contenedor.querySelector('.mapa-nota')?.textContent ?? '',
    ).toContain('Mostrando 3 de 3 incidentes')
  })

  it('filtra por ciudad y deja únicamente el marcador aislado', async () => {
    instalarAdaptador(INCIDENTES_MAPA_PRUEBA)
    await montarPagina()

    await cambiarFiltro(
      'incident-filter-bar-ciudad',
      CIUDAD_LAUTARO_MAPA,
    )

    expect(textoContadorFiltros()).toBe('1')
    expect(iconosCluster()).toHaveLength(0)
    expect(marcadoresVisibles()).toHaveLength(1)
    expect(circulosVisibles()[0].getAttribute('aria-label')).toBe(
      'Prioridad Baja, nivel 1',
    )
    expect(
      contenedor.querySelector('.mapa-nota')?.textContent ?? '',
    ).toContain('Mostrando 1 de 1 incidentes')
  })

  it('filtra por comuna después de elegir la ciudad y recalcula el clúster', async () => {
    instalarAdaptador(INCIDENTES_MAPA_PRUEBA)
    await montarPagina()

    await cambiarFiltro(
      'incident-filter-bar-ciudad',
      CIUDAD_TEMUCO_MAPA,
    )
    expect(iconosCluster()).toHaveLength(1)
    expect(iconosCluster()[0].textContent).toBe('4')
    // El aislado (Lautaro) no debe aparecer al filtrar por Temuco.
    expect(
      circulosVisibles().some(
        (c) => c.getAttribute('aria-label') === 'Prioridad Baja, nivel 1',
      ),
    ).toBe(false)

    await cambiarFiltro(
      'incident-filter-bar-comuna',
      COMUNA_PADRE_LAS_CASAS_MAPA,
    )
    expect(textoContadorFiltros()).toBe('2')
    expect(
      contenedor.querySelector('.mapa-nota')?.textContent ?? '',
    ).toContain('Mostrando 2 de 2 incidentes')

    const etiquetasComuna = circulosVisibles().map((c) =>
      c.getAttribute('aria-label'),
    )
    const clustersComuna = iconosCluster()
    const hayClusterDeDos = clustersComuna.some((c) => c.textContent === '2')
    const hayP3 = etiquetasComuna.includes('Prioridad Media, nivel 3')
    const hayP2 = etiquetasComuna.includes('Prioridad Baja, nivel 2')

    // Los dos incidentes de Padre Las Casas (P3, P2) deben estar representados.
    // El encuadre automático puede dejar el par agrupado o como individuales.
    expect(hayClusterDeDos || (hayP3 && hayP2)).toBe(true)
    expect(etiquetasComuna).not.toContain('Prioridad Crítica, nivel 5')
    expect(etiquetasComuna).not.toContain('Prioridad Alta, nivel 4')
    expect(etiquetasComuna).not.toContain('Prioridad Baja, nivel 1')

    // Conteo total representado: sin incidentes excluidos.
    const totalEnClusters = clustersComuna.reduce(
      (acc, c) => acc + Number.parseInt(c.textContent ?? '0', 10),
      0,
    )
    for (const etiqueta of etiquetasComuna) {
      expect([
        'Prioridad Media, nivel 3',
        'Prioridad Baja, nivel 2',
      ]).toContain(etiqueta)
    }
    if (hayClusterDeDos) {
      expect(clustersComuna).toHaveLength(1)
      expect(totalEnClusters).toBe(2)
    } else {
      expect(hayP3 && hayP2).toBe(true)
      expect(totalEnClusters).toBe(0)
      expect(etiquetasComuna).toHaveLength(2)
    }
  })

  it('filtra por categoría y refleja el nuevo conjunto en el clúster', async () => {
    instalarAdaptador(INCIDENTES_MAPA_PRUEBA)
    await montarPagina()

    await cambiarFiltro(
      'incident-filter-bar-categoria',
      CATEGORIA_ALUMBRADO_MAPA.id,
    )

    expect(textoContadorFiltros()).toBe('1')
    expect(iconosCluster()).toHaveLength(1)
    expect(iconosCluster()[0].textContent).toBe('2')
    expect(
      contenedor.querySelector('.mapa-nota')?.textContent ?? '',
    ).toContain('Mostrando 2 de 2 incidentes')
    const etiquetasCategoria = circulosVisibles().map((c) =>
      c.getAttribute('aria-label'),
    )
    for (const etiqueta of etiquetasCategoria) {
      expect([
        'Prioridad Alta, nivel 4',
        'Prioridad Baja, nivel 2',
      ]).toContain(etiqueta)
    }
  })

  it('combina los cuatro filtros y reduce el resultado a un marcador individual', async () => {
    instalarAdaptador(INCIDENTES_MAPA_PRUEBA)
    await montarPagina()

    await cambiarFiltro(
      'incident-filter-bar-ciudad',
      CIUDAD_TEMUCO_MAPA,
    )
    await cambiarFiltro(
      'incident-filter-bar-comuna',
      COMUNA_PADRE_LAS_CASAS_MAPA,
    )
    await cambiarFiltro(
      'incident-filter-bar-estado',
      ESTADO_NUEVO_MAPA.id,
    )
    await cambiarFiltro(
      'incident-filter-bar-categoria',
      CATEGORIA_INCENDIO_MAPA.id,
    )

    expect(textoContadorFiltros()).toBe('4')
    expect(iconosCluster()).toHaveLength(0)
    expect(marcadoresVisibles()).toHaveLength(1)
    expect(circulosVisibles()[0].getAttribute('data-prioridad')).toBe(
      'media',
    )
    expect(circulosVisibles()[0].getAttribute('aria-label')).toBe(
      'Prioridad Media, nivel 3',
    )
    expect(
      contenedor.querySelector('.mapa-nota')?.textContent ?? '',
    ).toContain('Mostrando 1 de 1 incidentes')
  })

  it('una consulta sin coincidencias elimina marcadores y clústeres previos', async () => {
    instalarAdaptador(INCIDENTES_MAPA_PRUEBA)
    await montarPagina()

    // Primero existe un clúster de dos y un marcador; luego se aplica un
    // filtro de categoría incompatible que no devuelve resultados.
    await cambiarFiltro(
      'incident-filter-bar-estado',
      ESTADO_NUEVO_MAPA.id,
    )
    expect(iconosCluster()).toHaveLength(1)
    expect(iconosCluster()[0].textContent).toBe('2')
    expect(marcadoresVisibles()).toHaveLength(1)

    await cambiarFiltro(
      'incident-filter-bar-categoria',
      CATEGORIA_ALUMBRADO_MAPA.id,
    )

    expect(textoContadorFiltros()).toBe('2')
    expect(iconosCluster()).toHaveLength(0)
    expect(marcadoresVisibles()).toHaveLength(0)
    expect(
      contenedor.querySelectorAll('.leaflet-marker-icon'),
    ).toHaveLength(0)
    expect(
      contenedor.querySelector('.mapa-overlay--vacio')?.textContent ?? '',
    ).toContain(
      'No se encontraron incidentes georreferenciados con los filtros seleccionados.',
    )
  })

  it('limpiar filtros recupera el conjunto inicial y restablece los controles', async () => {
    instalarAdaptador(INCIDENTES_MAPA_PRUEBA)
    await montarPagina()

    await cambiarFiltro(
      'incident-filter-bar-estado',
      ESTADO_NUEVO_MAPA.id,
    )
    expect(iconosCluster()[0].textContent).toBe('2')

    await limpiarFiltros()

    expect(textoContadorFiltros()).toBe('0')
    expect(iconosCluster()).toHaveLength(1)
    expect(iconosCluster()[0].textContent).toBe('4')
    expect(marcadoresVisibles()).toHaveLength(1)
    expect(circulosVisibles()[0].getAttribute('aria-label')).toBe(
      'Prioridad Baja, nivel 1',
    )
    expect(
      contenedor.querySelector<HTMLSelectElement>(
        '[data-testid="incident-filter-bar-estado"]',
      )?.value,
    ).toBe('')
    expect(botonLimpiar().disabled).toBe(true)
    expect(
      contenedor.querySelector('.mapa-nota')?.textContent ?? '',
    ).toContain('Mostrando 5 de 5 incidentes')
  })

  it('una respuesta exitosa vacía muestra el estado vacío sin marcadores ni clústeres', async () => {
    instalarAdaptador([])
    await montarPagina()

    expect(textoContadorFiltros()).toBe('0')
    expect(iconosCluster()).toHaveLength(0)
    expect(marcadoresVisibles()).toHaveLength(0)
    expect(
      contenedor.querySelector('.mapa-overlay--vacio')?.textContent ?? '',
    ).toContain('No hay incidentes georreferenciados para mostrar.')
    expect(
      contenedor.querySelector('[role="alert"]'),
    ).toBeNull()
  })
})
