import assert from 'node:assert/strict'
import { afterEach, beforeEach, describe, it, mock } from 'node:test'
import { registerHooks } from 'node:module'
import { createElement } from 'react'
import TestRenderer, { act } from 'react-test-renderer'
import { MemoryRouter } from 'react-router-dom'
import { AuthProvider } from '../contexts/AuthContext'
import { apiClient, startNewSession } from '../services/api'
import type { CoordenadasReporte, NuevoIncidente } from '../types/nuevoIncidente'

// El formulario se prueba sin DOM; el mapa Leaflet real se verifica aparte.
const registro = registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === './MapaUbicacionManual') {
      return {
        url: 'data:text/javascript,export function MapaUbicacionManual() { return null }',
        shortCircuit: true,
      }
    }
    return nextResolve(specifier, context)
  },
  load(url, context, nextLoad) {
    if (url.endsWith('.css')) {
      return { format: 'module', source: 'export default {}', shortCircuit: true }
    }
    return nextLoad(url, context)
  },
})
const { NuevoIncidentePage } = await import('../pages/reportes/NuevoIncidentePage')
registro.deregister()

let renderer: TestRenderer.ReactTestRenderer | null = null
let creaciones = 0
let subidas: string[] = []
let liberadas: string[] = []
let numeroUrl = 0
let segundaFalla = true
let falloCreacion: string | null = null
let intentosCreacion: NuevoIncidente[] = []
let coordenadasEsperadas: CoordenadasReporte = { latitud: -38.53, longitud: -72.43 }

const GPS = { latitud: -38.53, longitud: -72.43 }
const DIRECCION_MANUAL = { latitud: -38.7397, longitud: -72.5984 }
const originales = new Map<string, PropertyDescriptor | undefined>()

function instalarGlobal(nombre: string, valor: unknown) {
  originales.set(nombre, Object.getOwnPropertyDescriptor(globalThis, nombre))
  Object.defineProperty(globalThis, nombre, { configurable: true, value: valor })
}

function raiz() {
  assert.ok(renderer)
  return renderer.root
}

function textoPantalla() {
  assert.ok(renderer)
  return JSON.stringify(renderer.toJSON())
}

async function esperar(ms = 0) {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, ms))
  })
}

async function esperarTexto(texto: string, intentos = 20) {
  for (let i = 0; i < intentos; i += 1) {
    if (textoPantalla().includes(texto)) return
    await esperar(25)
  }
  assert.match(textoPantalla(), new RegExp(texto))
}

function instalarFetchGeocoding() {
  mock.method(globalThis, 'fetch', async (input: string | URL) => {
    const url = String(input)
    if (url.includes('/reverse')) {
      return new Response(
        JSON.stringify({
          address: {
            road: 'Av. Alemania',
            house_number: '0123',
            city: 'Temuco',
            neighbourhood: 'Centro',
          },
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      )
    }
    if (url.includes('/search')) {
      return new Response(
        JSON.stringify([
          {
            lat: String(DIRECCION_MANUAL.latitud),
            lon: String(DIRECCION_MANUAL.longitud),
            address: { city: 'Temuco' },
          },
        ]),
        { status: 200, headers: { 'content-type': 'application/json' } },
      )
    }
    return new Response('not found', { status: 404 })
  })
}

async function montarFormulario() {
  await act(async () => {
    renderer = TestRenderer.create(
      createElement(
        AuthProvider,
        null,
        createElement(MemoryRouter, null, createElement(NuevoIncidentePage)),
      ),
    )
  })
  await esperar(20)
}

function completarCamposBase() {
  act(() => {
    for (const [id, value] of [
      ['reporte-titulo', 'Reporte de prueba'],
      ['reporte-descripcion', 'Descripción de prueba'],
      ['reporte-categoria', 'categoria-1'],
      ['reporte-direccion', 'Referencia de prueba'],
      ['reporte-sector', 'Centro'],
    ]) {
      raiz().findByProps({ id }).props.onChange({ target: { value } })
    }
  })
}

async function cambiarModo(modo: 'gps' | 'manual') {
  await act(async () => {
    raiz()
      .findAllByType('input')
      .find((n) => n.props.name === 'modoUbicacion' && n.props.value === modo)!
      .props.onChange()
  })
  await esperar(20)
}

function seleccionarFotos() {
  act(() => {
    raiz().findByProps({ id: 'reporte-fotos-archivos' }).props.onChange({
      currentTarget: {
        files: [
          new File(['primera'], 'primera.jpg', { type: 'image/jpeg' }),
          new File(['segunda'], 'segunda.jpg', { type: 'image/jpeg' }),
        ],
        value: '',
      },
    })
  })
}

async function enviarFormulario() {
  await act(async () => {
    await raiz().findByType('form').props.onSubmit({ preventDefault() {} })
  })
  await esperar(20)
}

async function pulsarBoton(nombre: string) {
  const boton = raiz().findAllByType('button').find((elemento) => elemento.children.includes(nombre))
  assert.ok(boton, `No se encontró el botón: ${nombre}`)
  await act(async () => {
    await boton.props.onClick()
  })
  await esperar(20)
}

function setearValor(id: string, value: string) {
  act(() => {
    raiz().findByProps({ id }).props.onChange({ target: { value } })
  })
}

beforeEach(() => {
  creaciones = 0
  subidas = []
  liberadas = []
  numeroUrl = 0
  segundaFalla = true
  falloCreacion = null
  intentosCreacion = []
  coordenadasEsperadas = GPS

  const almacenamiento = new Map<string, string>()
  instalarGlobal('localStorage', {
    getItem: (key: string) => almacenamiento.get(key) ?? null,
    setItem: (key: string, value: string) => {
      almacenamiento.set(key, String(value))
    },
    removeItem: (key: string) => {
      almacenamiento.delete(key)
    },
    clear: () => almacenamiento.clear(),
  })
  instalarGlobal('window', {
    isSecureContext: true,
    setTimeout,
    clearTimeout,
  })
  instalarGlobal('navigator', {
    geolocation: {
      getCurrentPosition(exito: (posicion: { coords: { latitude: number; longitude: number } }) => void) {
        exito({ coords: { latitude: GPS.latitud, longitude: GPS.longitud } })
      },
    },
  })

  instalarFetchGeocoding()
  mock.method(URL, 'createObjectURL', () => {
    numeroUrl += 1
    return `blob:flujo-${numeroUrl}`
  })
  mock.method(URL, 'revokeObjectURL', (url: string) => {
    liberadas.push(url)
  })

  mock.method(apiClient, 'get', async (ruta: string) => {
    if (ruta === '/usuarios/me') {
      return { data: { id: 'ciudadano-1', nombre: 'Ciudadano', email: 'prueba@example.com', roles: ['CIUDADANO'] } }
    }
    if (ruta === '/categorias') {
      return { data: [{ id: 'categoria-1', nombre: 'Aseo y basura' }] }
    }
    throw new Error(`Consulta inesperada: ${ruta}`)
  })

  mock.method(apiClient, 'post', async (ruta: string, cuerpo: unknown) => {
    if (ruta === '/incidentes') {
      const reporte = cuerpo as NuevoIncidente
      intentosCreacion.push(reporte)
      assert.deepEqual(reporte.ubicacion, {
        latitud: coordenadasEsperadas.latitud,
        longitud: coordenadasEsperadas.longitud,
        region: 'La Araucanía',
        comuna: reporte.ubicacion.comuna,
        direccionReferencia: reporte.ubicacion.direccionReferencia,
        sector: reporte.ubicacion.sector,
      })
      if (falloCreacion) throw { statusCode: 400, message: falloCreacion }
      creaciones += 1
      return { data: { id: 'incidente-creado-1' } }
    }
    assert.equal(ruta, '/incidentes/incidente-creado-1/evidencias')
    assert.equal(creaciones, 1)
    assert.ok(cuerpo instanceof FormData)
    const foto = cuerpo.get('archivo')
    assert.ok(foto instanceof File)
    subidas.push(foto.name)
    if (foto.name === 'segunda.jpg' && segundaFalla) throw { statusCode: 502 }
    return { data: { id: `evidencia-${foto.name}`, incidenteId: 'incidente-creado-1' } }
  })

  startNewSession('token-de-prueba')
})

afterEach(async () => {
  if (renderer) {
    await act(async () => {
      renderer?.unmount()
    })
    renderer = null
  }
  mock.restoreAll()
  for (const [nombre, descriptor] of originales) {
    if (descriptor) Object.defineProperty(globalThis, nombre, descriptor)
    else Reflect.deleteProperty(globalThis, nombre)
  }
  originales.clear()
})

describe('Flujo del formulario con fotografías (#137)', () => {
  it('crea una sola vez y reintenta únicamente la foto fallida', async () => {
    await montarFormulario()
    await cambiarModo('gps')
    completarCamposBase()
    await esperarTexto('Latitud:')
    seleccionarFotos()
    await enviarFormulario()

    assert.equal(creaciones, 1)
    assert.deepEqual(subidas, ['primera.jpg', 'segunda.jpg'])
    assert.match(textoPantalla(), /Subida no confirmada/)

    segundaFalla = false
    await pulsarBoton('Reintentar fotografías fallidas')

    assert.equal(creaciones, 1)
    assert.deepEqual(subidas, ['primera.jpg', 'segunda.jpg', 'segunda.jpg'])
    assert.match(textoPantalla(), /Se confirmó la subida de 2 fotografías/)
    assert.deepEqual(liberadas, ['blob:flujo-1', 'blob:flujo-2'])
  })

  it('permite finalizar sin reenviar las fotos fallidas', async () => {
    await montarFormulario()
    await cambiarModo('gps')
    completarCamposBase()
    await esperarTexto('Latitud:')
    seleccionarFotos()
    await enviarFormulario()

    await pulsarBoton('Continuar sin las fotografías fallidas')

    assert.equal(creaciones, 1)
    assert.deepEqual(subidas, ['primera.jpg', 'segunda.jpg'])
    assert.match(textoPantalla(), /Se confirmó la subida de 1 fotografía/)
    assert.match(textoPantalla(), /1 fotografía no confirmada/)
    assert.doesNotMatch(textoPantalla(), /Reintentar fotografías fallidas/)
    assert.deepEqual(liberadas, ['blob:flujo-1', 'blob:flujo-2'])
  })

  it('crea el reporte sin fotografías y no solicita subidas', async () => {
    await montarFormulario()
    await cambiarModo('gps')
    completarCamposBase()
    await esperarTexto('Latitud:')
    await enviarFormulario()

    assert.equal(creaciones, 1)
    assert.deepEqual(subidas, [])
    assert.match(textoPantalla(), /El reporte se creó sin fotografías/)
  })
})

describe('Selector GPS/manual', () => {
  it('en GPS autocompleta comuna, la deshabilita y conserva dirección/sector editables', async () => {
    await montarFormulario()
    await cambiarModo('gps')
    await esperarTexto('Latitud:')
    const comuna = raiz().findByProps({ id: 'reporte-comuna' })
    assert.equal(comuna.props.disabled, true)
    assert.equal(comuna.props.value, 'Temuco')
    const direccion = raiz().findByProps({ id: 'reporte-direccion' })
    const sector = raiz().findByProps({ id: 'reporte-sector' })
    assert.equal(direccion.props.disabled, undefined)
    assert.equal(sector.props.disabled, undefined)
  })

  it('al alternar modos limpia coordenadas y no deja datos inconsistentes', async () => {
    await montarFormulario()
    await cambiarModo('gps')
    await esperarTexto('Latitud:')
    await cambiarModo('manual')
    const comuna = raiz().findByProps({ id: 'reporte-comuna' })
    assert.equal(comuna.props.value, '')
    assert.equal(comuna.props.disabled, false)
    assert.doesNotMatch(textoPantalla(), /Latitud: -38.53/)
  })
})

describe('Ubicación manual por dirección (#338)', () => {
  it('geocodifica la dirección ingresada y permite enviar el reporte', async () => {
    await montarFormulario()
    completarCamposBase()
    setearValor('reporte-comuna', 'Temuco')
    setearValor('reporte-direccion', 'Av. Alemania 0123')
    await esperar(1150)

    coordenadasEsperadas = DIRECCION_MANUAL
    await enviarFormulario()

    assert.equal(creaciones, 1)
    assert.equal(intentosCreacion[0].ubicacion.comuna, 'Temuco')
    assert.equal(intentosCreacion[0].ubicacion.direccionReferencia, 'Av. Alemania 0123')
  })

  it('muestra error claro cuando no se encuentra la dirección', async () => {
    mock.method(globalThis, 'fetch', async (input: string | URL) => {
      const url = String(input)
      if (url.includes('/search')) {
        return new Response(JSON.stringify([]), { status: 200, headers: { 'content-type': 'application/json' } })
      }
      if (url.includes('/reverse')) {
        return new Response(JSON.stringify({ address: { city: 'Temuco' } }), { status: 200, headers: { 'content-type': 'application/json' } })
      }
      return new Response('not found', { status: 404 })
    })

    await montarFormulario()
    completarCamposBase()
    setearValor('reporte-comuna', 'Temuco')
    setearValor('reporte-direccion', 'Dirección inexistente 99999')
    await esperar(1150)
    await esperarTexto('No se encontró la dirección ingresada')

    await enviarFormulario()
    assert.equal(creaciones, 0)
  })
})
