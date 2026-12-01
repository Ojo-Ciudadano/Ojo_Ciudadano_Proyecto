import { act, type ReactNode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AuthProvider } from '../contexts/AuthContext'
import { NuevoIncidentePage } from '../pages/reportes/NuevoIncidentePage'
import { apiClient, resetApiAuthStateForTests, startNewSession } from '../services/api'
import type { CoordenadasReporte } from '../types/nuevoIncidente'

type ClickMapa = (evento: { latlng: { lat: number; lng: number } }) => void
const eventosMapa = vi.hoisted(() => ({
  click: undefined as ClickMapa | undefined,
}))

// El selector real registra su evento Leaflet. El doble solo evita renderizar
// cartografía y entrega ese evento al controlador que registró el componente.
vi.mock('react-leaflet', async () => {
  const { forwardRef, useEffect, useImperativeHandle } = await import('react')
  const mapa = {
    getContainer: () => document.querySelector('[data-testid="mapa-leaflet"]')!,
    invalidateSize: () => {},
  }

  return {
    MapContainer: forwardRef<typeof mapa, { children: ReactNode }>(
      function MapaSimulado({ children }, ref) {
        useImperativeHandle(ref, () => mapa, [])
        return <div data-testid="mapa-leaflet">{children}</div>
      },
    ),
    TileLayer: () => null,
    CircleMarker: ({ center }: { center: [number, number] }) => (
      <div
        data-testid="marcador-manual"
        data-lat={String(center[0])}
        data-lng={String(center[1])}
      />
    ),
    useMapEvents({ click }: { click: ClickMapa }) {
      useEffect(() => {
        eventosMapa.click = click
        return () => { eventosMapa.click = undefined }
      }, [click])
      return mapa
    },
  }
})

const GPS = { latitud: -38.53, longitud: -72.43 }
const PUNTO_A = { latitud: -38.7, longitud: -72.5 }
const PUNTO_B = { latitud: -38.71, longitud: -72.51 }
const USUARIO = { id: 'ciudadano-1', nombre: 'Ciudadano', roles: ['CIUDADANO'] }
const DATOS = {
  titulo: 'Reporte de prueba',
  descripcion: 'Descripción de prueba',
  categoriaId: 'categoria-1',
  usuarioReportaId: USUARIO.id,
}
const DESCRIPCION_UBICACION = {
  comuna: 'Lautaro',
  direccionReferencia: 'Referencia de prueba',
  sector: 'Centro',
  region: 'La Araucanía',
}

let contenedor: HTMLDivElement
let raiz: Root
let envios: unknown[]
let solicitudesGps: PositionCallback[]
let solicitudesInesperadas: string[]
const adaptadorOriginal = apiClient.defaults.adapter
const geolocalizacionOriginal = Object.getOwnPropertyDescriptor(navigator, 'geolocation')

function elemento<T extends HTMLElement>(selector: string): T {
  const encontrado = contenedor.querySelector<T>(selector)
  if (!encontrado) throw new Error(`No se encontró ${selector}`)
  return encontrado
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
  expect(elemento<HTMLSelectElement>('#reporte-categoria').options[1]?.value)
    .toBe(DATOS.categoriaId)
}

async function cambiarModo(modo: 'gps' | 'manual') {
  await act(async () => elemento<HTMLInputElement>(`input[name="modoUbicacion"][value="${modo}"]`).click())
}

async function cambiarCampo(id: string, valor: string) {
  const campo = elemento<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>(`#${id}`)
  const setter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(campo), 'value')?.set
  if (!setter) throw new Error(`No se puede editar ${id}`)
  await act(async () => {
    setter.call(campo, valor)
    campo.dispatchEvent(new Event(campo instanceof HTMLSelectElement ? 'change' : 'input', {
      bubbles: true,
    }))
  })
}

async function completarReporte(modo: 'gps' | 'manual') {
  if (modo === 'manual') await cambiarCampo('reporte-ciudad', 'Lautaro')
  for (const [id, valor] of [
    ['reporte-titulo', DATOS.titulo],
    ['reporte-descripcion', DATOS.descripcion],
    ['reporte-categoria', DATOS.categoriaId],
    ['reporte-comuna', DESCRIPCION_UBICACION.comuna],
    ['reporte-direccion', DESCRIPCION_UBICACION.direccionReferencia],
    ['reporte-sector', DESCRIPCION_UBICACION.sector],
  ]) {
    await cambiarCampo(id, valor)
  }
}

async function seleccionarPunto({ latitud, longitud }: CoordenadasReporte) {
  const click = eventosMapa.click
  if (!click) throw new Error('El mapa no registró un controlador click')
  await act(async () => click({ latlng: { lat: latitud, lng: longitud } }))
}

function esperarPuntoManual({ latitud, longitud }: CoordenadasReporte) {
  expect(elemento('.ubicacion-manual-mapa [role="status"]').textContent)
    .toBe(`Latitud: ${latitud.toFixed(6)} · Longitud: ${longitud.toFixed(6)}`)
  const marcador = elemento('[data-testid="marcador-manual"]')
  expect(Number(marcador.getAttribute('data-lat'))).toBeCloseTo(latitud, 6)
  expect(Number(marcador.getAttribute('data-lng'))).toBeCloseTo(longitud, 6)
}

async function responderGps(indice: number) {
  const responder = solicitudesGps[indice]
  if (!responder) throw new Error(`No se registró la solicitud GPS ${indice}`)
  const coordenadas = {
    latitude: GPS.latitud,
    longitude: GPS.longitud,
    accuracy: 10,
    altitude: null,
    altitudeAccuracy: null,
    heading: null,
    speed: null,
  }
  await act(async () => responder({
    coords: { ...coordenadas, toJSON: () => coordenadas },
    timestamp: 0,
    toJSON: () => ({ coords: coordenadas, timestamp: 0 }),
  }))
}

async function enviarYComprobar(coordenadas: CoordenadasReporte) {
  const boton = elemento<HTMLButtonElement>('button[type="submit"]')
  expect(boton.matches(':disabled')).toBe(false)
  expect(envios).toEqual([])
  await act(async () => boton.click())
  expect(envios).toEqual([{
    ...DATOS,
    ubicacion: { ...DESCRIPCION_UBICACION, ...coordenadas },
  }])
  expect(elemento('.nuevo-reporte-exito').textContent).toContain('Reporte creado correctamente')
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
  vi.stubGlobal('ResizeObserver', class {
    observe() {}
    disconnect() {}
  })
  Object.defineProperty(navigator, 'geolocation', {
    configurable: true,
    value: {
      getCurrentPosition: (exito: PositionCallback) => solicitudesGps.push(exito),
    },
  })

  apiClient.defaults.adapter = async (config) => {
    const peticion = `${config.method} ${config.url}`
    let data: unknown
    switch (peticion) {
      case 'get /usuarios/me':
        data = USUARIO
        break
      case 'get /categorias':
        data = [{ id: DATOS.categoriaId, nombre: 'Aseo y basura' }]
        break
      case 'post /incidentes':
        envios.push(JSON.parse(config.data))
        data = { id: 'incidente-creado-1', titulo: DATOS.titulo }
        break
      default:
        solicitudesInesperadas.push(peticion)
        throw new Error(`Petición no simulada: ${peticion}`)
    }
    return { config, data, headers: {}, status: 200, statusText: 'OK' }
  }
  startNewSession('sesion-simulada')
})

afterEach(async () => {
  await act(async () => raiz.unmount())
  contenedor.remove()
  localStorage.clear()
  resetApiAuthStateForTests()
  apiClient.defaults.adapter = adaptadorOriginal
  if (geolocalizacionOriginal) {
    Object.defineProperty(navigator, 'geolocation', geolocalizacionOriginal)
  } else {
    Reflect.deleteProperty(navigator, 'geolocation')
  }
  vi.unstubAllGlobals()
  expect(eventosMapa.click).toBeUndefined()
  expect(solicitudesInesperadas).toEqual([])
})

describe('Ubicación de NuevoIncidentePage (#341)', () => {
  it('muestra solo los controles del modo activo y conserva los campos descriptivos en GPS', async () => {
    await montar()
    expect(solicitudesGps).toHaveLength(0)
    await cambiarModo('gps')
    expect(solicitudesGps).toHaveLength(1)
    expect(elemento<HTMLInputElement>('input[value="gps"]').checked).toBe(true)
    expect(contenedor.querySelector('#reporte-ciudad')).toBeNull()
    expect(contenedor.querySelector('.ubicacion-manual-mapa')).toBeNull()

    expect(elemento('#reporte-comuna').matches(':disabled')).toBe(false)
    for (const id of ['reporte-direccion', 'reporte-sector']) {
      const campo = elemento<HTMLInputElement>(`#${id}`)
      expect(campo.matches(':disabled')).toBe(false)
      expect(campo.readOnly).toBe(false)
    }
    expect(elemento<HTMLInputElement>('#reporte-region').readOnly).toBe(true)

    await cambiarModo('manual')
    expect(elemento<HTMLInputElement>('input[value="manual"]').checked).toBe(true)
    expect(elemento('#reporte-ciudad').matches(':disabled')).toBe(false)
    expect(elemento('.ubicacion-manual-mapa')).toBeTruthy()
    expect(elemento('#reporte-comuna').matches(':disabled')).toBe(true)
    await cambiarCampo('reporte-ciudad', 'Lautaro')
    expect(elemento('#reporte-comuna').matches(':disabled')).toBe(false)
    expect(elemento<HTMLInputElement>('#reporte-region').readOnly).toBe(true)
  })

  it('reemplaza el punto A por el punto B y envía solamente el punto B', async () => {
    await montar()
    await completarReporte('manual')
    expect(elemento('button[type="submit"]').matches(':disabled')).toBe(true)
    await seleccionarPunto(PUNTO_A)
    esperarPuntoManual(PUNTO_A)
    await seleccionarPunto(PUNTO_B)
    esperarPuntoManual(PUNTO_B)
    await enviarYComprobar(PUNTO_B)
  })

  it('recupera el punto manual al alternar y envía solo las coordenadas GPS en ese modo', async () => {
    await montar()
    await completarReporte('manual')
    await seleccionarPunto(PUNTO_A)
    await cambiarModo('gps')
    await responderGps(0)
    expect(elemento('.nuevo-reporte-coordenadas').textContent).toContain(`Latitud: ${GPS.latitud}`)
    expect(elemento('.nuevo-reporte-coordenadas').textContent).toContain(`Longitud: ${GPS.longitud}`)
    expect(contenedor.querySelector('.ubicacion-manual-mapa')).toBeNull()

    await cambiarModo('manual')
    esperarPuntoManual(PUNTO_A)
    expect(elemento<HTMLSelectElement>('#reporte-ciudad').value).toBe('Lautaro')
    expect(contenedor.querySelector('.nuevo-reporte-coordenadas')).toBeNull()

    await cambiarModo('gps')
    expect(solicitudesGps).toHaveLength(2)
    expect(elemento('button[type="submit"]').matches(':disabled')).toBe(true)
    await responderGps(1)
    await enviarYComprobar(GPS)
  })

  it('ignora una respuesta GPS tardía y envía el punto elegido en modo manual', async () => {
    await montar()
    await cambiarModo('gps')
    expect(solicitudesGps).toHaveLength(1)
    await cambiarModo('manual')
    await completarReporte('manual')
    await seleccionarPunto(PUNTO_A)
    await responderGps(0)
    esperarPuntoManual(PUNTO_A)
    expect(contenedor.querySelector('.nuevo-reporte-coordenadas')).toBeNull()
    await enviarYComprobar(PUNTO_A)
  })
})
