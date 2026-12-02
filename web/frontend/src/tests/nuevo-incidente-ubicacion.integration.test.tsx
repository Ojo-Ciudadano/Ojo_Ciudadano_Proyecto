import { act, type ReactNode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AuthProvider } from '../contexts/AuthContext'
import { NuevoIncidentePage } from '../pages/reportes/NuevoIncidentePage'
import { apiClient, resetApiAuthStateForTests, startNewSession } from '../services/api'
import type { NuevoIncidente } from '../types/nuevoIncidente'

let ultimoClickMapa: ((evento: { latlng: { lat: number; lng: number } }) => void) | null = null

vi.mock('react-leaflet', async () => {
  const { forwardRef, useImperativeHandle } = await import('react')
  const mapa = {
    getContainer: () => document.querySelector('[data-testid="mapa-leaflet"]')!,
    invalidateSize: () => {},
    setView: () => {},
    getZoom: () => 10,
    getCenter: () => ({ lat: -38.7359, lng: -72.5904 }),
  }
  return {
    MapContainer: forwardRef<typeof mapa, { children: ReactNode }>(function MapaSimulado({ children }, ref) {
      useImperativeHandle(ref, () => mapa, [])
      return <div data-testid="mapa-leaflet">{children}</div>
    }),
    TileLayer: () => null,
    CircleMarker: ({ center }: { center: [number, number] }) => (
      <div data-testid="marcador-manual" data-lat={String(center[0])} data-lng={String(center[1])} />
    ),
    useMap: () => mapa,
    useMapEvents: (handlers: { click?: (evento: { latlng: { lat: number; lng: number } }) => void }) => {
      ultimoClickMapa = handlers.click ?? null
      return mapa
    },
  }
})

const GPS = { latitud: -38.7359, longitud: -72.5904 }
const DIRECCION_COORDS = { latitud: -38.7397, longitud: -72.5984 }
const USUARIO = { id: 'ciudadano-1', nombre: 'Ciudadano', roles: ['CIUDADANO'] }
const CATEGORIA_ID = 'categoria-1'

interface SolicitudGpsSimulada {
  exito: PositionCallback
  error?: PositionErrorCallback
  opciones?: PositionOptions
}

let contenedor: HTMLDivElement
let raiz: Root
let envios: NuevoIncidente[]
let solicitudesGps: SolicitudGpsSimulada[]
let solicitudesInesperadas: string[]
const adaptadorOriginal = apiClient.defaults.adapter
const geolocalizacionOriginal = Object.getOwnPropertyDescriptor(navigator, 'geolocation')
const fetchOriginal = globalThis.fetch

function elemento<T extends HTMLElement>(selector: string): T {
  const encontrado = contenedor.querySelector<T>(selector)
  if (!encontrado) throw new Error(`No se encontró ${selector}`)
  return encontrado
}

async function esperar(ms = 0) {
  await act(async () => { await new Promise((r) => setTimeout(r, ms)) })
}

async function montar() {
  await act(async () => {
    raiz.render(
      <AuthProvider>
        <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
          <NuevoIncidentePage />
        </MemoryRouter>
      </AuthProvider>,
    )
  })
  await esperar(20)
  expect(elemento<HTMLSelectElement>('#reporte-categoria').options[1]?.value).toBe(CATEGORIA_ID)
}

async function cambiarModo(modo: 'gps' | 'manual') {
  await act(async () => { elemento<HTMLInputElement>(`input[name="modoUbicacion"][value="${modo}"]`).click() })
  await esperar(20)
}

async function cambiarCampo(id: string, valor: string) {
  const campo = elemento<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>(`#${id}`)
  const setter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(campo), 'value')?.set
  if (!setter) throw new Error(`No se puede editar ${id}`)
  await act(async () => {
    setter.call(campo, valor)
    campo.dispatchEvent(new Event(campo instanceof HTMLSelectElement ? 'change' : 'input', { bubbles: true }))
  })
}

async function responderGps() {
  const solicitud = solicitudesGps.shift()
  if (!solicitud) throw new Error('No hay solicitud GPS pendiente')
  const coords = { latitude: GPS.latitud, longitude: GPS.longitud, accuracy: 10, altitude: null, altitudeAccuracy: null, heading: null, speed: null }
  await act(async () => { solicitud.exito({ coords: { ...coords, toJSON: () => coords } as unknown as GeolocationCoordinates, timestamp: 0, toJSON: () => ({ coords, timestamp: 0 }) } as unknown as GeolocationPosition) })
  await esperar(50)
}

function mockFetchNominatim({ searchOk = true, reverseComuna = 'Temuco' }: { searchOk?: boolean; reverseComuna?: string | null } = {}) {
  globalThis.fetch = vi.fn(async (input: string | URL) => {
    const url = String(input)
    if (url.includes('/reverse')) {
      return new Response(JSON.stringify({
        address: reverseComuna ? { road: 'Av. Alemania', house_number: '0123', city: reverseComuna, neighbourhood: 'Centro' } : { road: 'Camino Rural' },
      }), { status: 200, headers: { 'content-type': 'application/json' } })
    }
    if (url.includes('/search')) {
      if (!searchOk) return new Response(JSON.stringify([]), { status: 200, headers: { 'content-type': 'application/json' } })
      return new Response(JSON.stringify([{ lat: String(DIRECCION_COORDS.latitud), lon: String(DIRECCION_COORDS.longitud), address: { city: 'Temuco' } }]), { status: 200, headers: { 'content-type': 'application/json' } })
    }
    return new Response('not found', { status: 404 })
  }) as unknown as typeof fetch
}

beforeEach(() => {
  localStorage.clear()
  resetApiAuthStateForTests()
  envios = []
  solicitudesGps = []
  solicitudesInesperadas = []
  contenedor = document.createElement('div')
  document.body.appendChild(contenedor)
  raiz = createRoot(contenedor)
  vi.stubGlobal('isSecureContext', true)
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} })
  Object.defineProperty(navigator, 'geolocation', {
    configurable: true,
    value: {
      getCurrentPosition: (
        exito: PositionCallback,
        error?: PositionErrorCallback,
        opciones?: PositionOptions,
      ) => {
        solicitudesGps.push({ exito, error, opciones })
      },
    },
  })
  mockFetchNominatim()

  apiClient.defaults.adapter = async (config) => {
    const peticion = `${config.method} ${config.url}`
    let data: unknown
    if (peticion === 'get /usuarios/me') data = USUARIO
    else if (peticion === 'get /categorias') data = [{ id: CATEGORIA_ID, nombre: 'Aseo y basura' }]
    else if (peticion === 'post /incidentes') { envios.push(JSON.parse(config.data as string)); data = { id: 'incidente-creado-1', titulo: 'Reporte' } }
    else { solicitudesInesperadas.push(peticion); throw new Error(`Petición no simulada: ${peticion}`) }
    return { config, data, headers: {}, status: 200, statusText: 'OK' }
  }
  startNewSession('sesion-simulada')
})

afterEach(async () => {
  await act(async () => { raiz.unmount() })
  contenedor.remove()
  localStorage.clear()
  resetApiAuthStateForTests()
  apiClient.defaults.adapter = adaptadorOriginal
  globalThis.fetch = fetchOriginal
  if (geolocalizacionOriginal) Object.defineProperty(navigator, 'geolocation', geolocalizacionOriginal)
  else Reflect.deleteProperty(navigator, 'geolocation')
  vi.unstubAllGlobals()
  expect(solicitudesInesperadas).toEqual([])
})

describe('Nuevo reporte - ubicación manual y GPS', () => {
  it('manual: geocodifica dirección, muestra marcador y envía coordenadas', async () => {
    await montar()
    await cambiarCampo('reporte-titulo', 'Título')
    await cambiarCampo('reporte-descripcion', 'Descripción')
    await cambiarCampo('reporte-categoria', CATEGORIA_ID)
    await cambiarCampo('reporte-comuna', 'Temuco')
    await cambiarCampo('reporte-direccion', 'Av. Alemania 0123')
    await cambiarCampo('reporte-sector', 'Centro')
    await esperar(1100)

    const marcador = contenedor.querySelector('[data-testid="marcador-manual"]')
    expect(marcador).toBeTruthy()
    expect(Number(marcador?.getAttribute('data-lat'))).toBeCloseTo(DIRECCION_COORDS.latitud, 4)

    const boton = elemento<HTMLButtonElement>('button[type="submit"]')
    expect(boton.disabled).toBe(false)
    await act(async () => { boton.click() })
    await esperar(20)

    expect(envios).toHaveLength(1)
    expect(envios[0].ubicacion.latitud).toBeCloseTo(DIRECCION_COORDS.latitud, 4)
    expect(envios[0].ubicacion.longitud).toBeCloseTo(DIRECCION_COORDS.longitud, 4)
    expect(envios[0].ubicacion.comuna).toBe('Temuco')
  })

  it('manual: muestra error si la dirección no se encuentra y no permite enviar', async () => {
    mockFetchNominatim({ searchOk: false })
    await montar()
    await cambiarCampo('reporte-titulo', 'Título')
    await cambiarCampo('reporte-descripcion', 'Descripción')
    await cambiarCampo('reporte-categoria', CATEGORIA_ID)
    await cambiarCampo('reporte-comuna', 'Temuco')
    await cambiarCampo('reporte-direccion', 'Dirección inexistente')
    await cambiarCampo('reporte-sector', 'Centro')
    await esperar(1100)

    expect(contenedor.textContent).toContain('No se encontró la dirección ingresada')
    const boton = elemento<HTMLButtonElement>('button[type="submit"]')
    expect(boton.disabled).toBe(true)
  })

  it('GPS: autocompleta región/comuna y las deshabilita; dirección y sector editables', async () => {
    await montar()
    await cambiarModo('gps')
    await responderGps()

    const region = elemento<HTMLInputElement>('#reporte-region')
    const comuna = elemento<HTMLSelectElement>('#reporte-comuna')
    expect(region.value).toBe('La Araucanía')
    expect(region.disabled).toBe(true)
    expect(comuna.value).toBe('Temuco')
    expect(comuna.disabled).toBe(true)
    expect(elemento<HTMLInputElement>('#reporte-direccion').disabled).toBe(false)
    expect(elemento<HTMLInputElement>('#reporte-sector').disabled).toBe(false)
  })

  it('alternar modos limpia coordenadas inconsistentes', async () => {
    await montar()
    await cambiarModo('gps')
    await responderGps()
    expect(contenedor.textContent).toContain(String(GPS.latitud))

    await cambiarModo('manual')
    expect(elemento<HTMLSelectElement>('#reporte-comuna').value).toBe('')
    expect(contenedor.querySelector('[data-testid="marcador-manual"]')).toBeNull()
  })

  it('manual: permite fijar punto en el mapa como respaldo si Nominatim no encuentra la dirección y limpia coordenadas al editar dirección geocodificada', async () => {
    await montar()
    await cambiarCampo('reporte-titulo', 'Título')
    await cambiarCampo('reporte-descripcion', 'Descripción')
    await cambiarCampo('reporte-categoria', CATEGORIA_ID)
    await cambiarCampo('reporte-comuna', 'Temuco')
    await cambiarCampo('reporte-direccion', 'Av. Alemania 0123')
    await cambiarCampo('reporte-sector', 'Centro')
    await esperar(1100)

    const boton = elemento<HTMLButtonElement>('button[type="submit"]')
    expect(boton.disabled).toBe(false)

    // Editar la dirección debe invalidar inmediatamente las coordenadas geocodificadas previas
    mockFetchNominatim({ searchOk: false })
    await cambiarCampo('reporte-direccion', 'Frente a la plaza sin número')
    expect(boton.disabled).toBe(true)
    await esperar(1100)
    expect(contenedor.textContent).toContain('No se encontró la dirección ingresada')

    // Clic manual en el mapa desbloquea el envío con las coordenadas elegidas
    expect(ultimoClickMapa).toBeTruthy()
    await act(async () => {
      ultimoClickMapa?.({ latlng: { lat: -38.7365, lng: -72.5912 } })
    })
    await esperar(20)

    expect(boton.disabled).toBe(false)
    await act(async () => { boton.click() })
    await esperar(20)

    expect(envios).toHaveLength(1)
    expect(envios[0].ubicacion.latitud).toBeCloseTo(-38.7365, 4)
    expect(envios[0].ubicacion.longitud).toBeCloseTo(-72.5912, 4)
  })

  it('GPS denegado (CP-NEG-05): muestra aviso claro, impide envío sin coordenadas y permite completar en modo manual', async () => {
    await montar()
    await cambiarCampo('reporte-titulo', 'Poste caído')
    await cambiarCampo('reporte-descripcion', 'Riesgo eléctrico en vereda')
    await cambiarCampo('reporte-categoria', CATEGORIA_ID)
    await cambiarCampo('reporte-direccion', 'Esquina norte')
    await cambiarCampo('reporte-sector', 'Centro')

    await cambiarModo('gps')
    const solicitud = solicitudesGps.shift()
    expect(solicitud?.error).toBeTruthy()
    await act(async () => {
      solicitud?.error?.({
        code: 1,
        message: 'User denied Geolocation',
        PERMISSION_DENIED: 1,
        POSITION_UNAVAILABLE: 2,
        TIMEOUT: 3,
      } as GeolocationPositionError)
    })
    await esperar(30)

    expect(contenedor.querySelector('[role="alert"]')?.textContent).toMatch(/permiso/i)
    expect(elemento<HTMLButtonElement>('button[type="submit"]').disabled).toBe(true)

    await cambiarModo('manual')
    await cambiarCampo('reporte-comuna', 'Temuco')
    await act(async () => {
      ultimoClickMapa?.({ latlng: { lat: -38.7359, lng: -72.5904 } })
    })
    await esperar(20)
    expect(elemento<HTMLButtonElement>('button[type="submit"]').disabled).toBe(false)
  })

  it('GPS sin geocodificación inversa disponible: habilita selector de comuna como respaldo sin bloquear envío', async () => {
    mockFetchNominatim({ reverseComuna: null })
    await montar()
    await cambiarCampo('reporte-titulo', 'Bache rural')
    await cambiarCampo('reporte-descripcion', 'Camino secundario')
    await cambiarCampo('reporte-categoria', CATEGORIA_ID)
    await cambiarCampo('reporte-direccion', 'Km 4 camino rural')
    await cambiarCampo('reporte-sector', 'Sector rural')

    await cambiarModo('gps')
    await responderGps()

    const comuna = elemento<HTMLSelectElement>('#reporte-comuna')
    expect(comuna.disabled).toBe(false)
    await cambiarCampo('reporte-comuna', 'Temuco')
    await esperar(20)

    const boton = elemento<HTMLButtonElement>('button[type="submit"]')
    expect(boton.disabled).toBe(false)
    await act(async () => { boton.click() })
    await esperar(20)

    expect(envios).toHaveLength(1)
    expect(envios[0].ubicacion.comuna).toBe('Temuco')
    expect(envios[0].ubicacion.latitud).toBeCloseTo(GPS.latitud, 4)
  })
})
