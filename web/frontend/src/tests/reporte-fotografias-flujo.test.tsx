
import assert from 'node:assert/strict'
import {
  afterEach,
  beforeEach,
  describe,
  it,
  mock,
} from 'node:test'
import { registerHooks } from 'node:module'
import { createElement } from 'react'
import TestRenderer, { act } from 'react-test-renderer'
import { MemoryRouter } from 'react-router-dom'
import { AuthProvider } from '../contexts/AuthContext'
import { apiClient, startNewSession } from '../services/api'
import type { CoordenadasReporte, NuevoIncidente } from '../types/nuevoIncidente'

// El formulario se prueba sin DOM; el mapa Leaflet real se verifica en Chromium.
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
let creaciones: number
let subidas: string[]
let liberadas: string[]
let numeroUrl: number
let segundaFalla: boolean
let falloCreacion: string | null
let intentosCreacion: NuevoIncidente[]
let coordenadasEsperadas: CoordenadasReporte

const GPS = { latitud: -38.53, longitud: -72.43 }
const PUNTO_A = { latitud: -38.7, longitud: -72.5 }
const PUNTO_B = { latitud: -38.71, longitud: -72.51 }

const originales = new Map<
  string,
  PropertyDescriptor | undefined
>()

function instalarGlobal(nombre: string, valor: unknown) {
  originales.set(
    nombre,
    Object.getOwnPropertyDescriptor(globalThis, nombre),
  )

  Object.defineProperty(globalThis, nombre, {
    configurable: true,
    value: valor,
  })
}

function raiz() {
  assert.ok(renderer)
  return renderer.root
}

function textoPantalla() {
  assert.ok(renderer)
  return JSON.stringify(renderer.toJSON())
}

async function montarFormulario(activarGps = true) {
  await act(async () => {
    renderer = TestRenderer.create(
      createElement(
        AuthProvider,
        null,
        createElement(
          MemoryRouter,
          null,
          createElement(NuevoIncidentePage),
        ),
      ),
    )
  })

  if (!activarGps) return
  await cambiarModo('gps')
  completarCampos()
}

function completarCampos() {
  // Completa únicamente los campos editables.
  act(() => {
    for (const [id, value] of [
      ['reporte-titulo', 'Reporte de prueba'],
      ['reporte-descripcion', 'Descripción de prueba'],
      ['reporte-categoria', 'categoria-1'],
      ['reporte-comuna', 'Lautaro'],
      ['reporte-direccion', 'Referencia de prueba'],
      ['reporte-sector', 'Centro'],
    ]) {
      raiz().findByProps({ id }).props.onChange({
        target: { value },
      })
    }
  })
}

function cambiarCiudad(value: string) {
  act(() => raiz().findByProps({ id: 'reporte-ciudad' }).props.onChange({ target: { value } }))
}

function mapaManual() {
  return raiz().findByType('form').findAll((nodo) =>
    typeof nodo.props.alSeleccionar === 'function' && 'coordenadas' in nodo.props,
  )
}

function seleccionarPunto(punto: CoordenadasReporte) {
  act(() => mapaManual()[0].props.alSeleccionar(punto))
}

function envioDeshabilitado() {
  return raiz().findAllByType('button').find((nodo) => nodo.props.type === 'submit')?.props.disabled
}

function seleccionarFotos() {
  act(() => {
    raiz()
      .findByProps({ id: 'reporte-fotos-archivos' })
      .props.onChange({
        currentTarget: {
          files: [
            new File(['primera'], 'primera.jpg', {
              type: 'image/jpeg',
            }),
            new File(['segunda'], 'segunda.jpg', {
              type: 'image/jpeg',
            }),
          ],
          value: '',
        },
      })
  })
}

async function enviarFormulario() {
  await act(async () => {
    await raiz().findByType('form').props.onSubmit({
      preventDefault() {},
    })
  })
}

async function pulsarBoton(nombre: string) {
  const boton = raiz()
    .findAllByType('button')
    .find((elemento) => elemento.children.includes(nombre))

  assert.ok(boton, `No se encontró el botón: ${nombre}`)

  await act(async () => {
    await boton.props.onClick()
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

  instalarGlobal('window', { isSecureContext: true })

  instalarGlobal('navigator', {
    geolocation: {
      getCurrentPosition(
        exito: (posicion: {
          coords: {
            latitude: number
            longitude: number
          }
        }) => void,
      ) {
        exito({
          coords: {
            latitude: GPS.latitud,
            longitude: GPS.longitud,
          },
        })
      },
    },
  })

  mock.method(URL, 'createObjectURL', () => {
    numeroUrl += 1
    return `blob:flujo-${numeroUrl}`
  })

  mock.method(URL, 'revokeObjectURL', (url: string) => {
    liberadas.push(url)
  })

  mock.method(apiClient, 'get', async (ruta: string) => {
    if (ruta === '/usuarios/me') {
      return {
        data: {
          id: 'ciudadano-1',
          nombre: 'Ciudadano',
          email: 'prueba@example.com',
          roles: ['CIUDADANO'],
        },
      }
    }

    if (ruta === '/categorias') {
      return {
        data: [{
          id: 'categoria-1',
          nombre: 'Aseo y basura',
        }],
      }
    }

    throw new Error(`Consulta inesperada: ${ruta}`)
  })

  mock.method(
    apiClient,
    'post',
    async (ruta: string, cuerpo: unknown) => {
      if (ruta === '/incidentes') {
        const reporte = cuerpo as NuevoIncidente
        intentosCreacion.push(reporte)
        assert.deepEqual(reporte.ubicacion, {
          ...coordenadasEsperadas,
          region: 'La Araucanía',
          comuna: 'Lautaro',
          direccionReferencia: 'Referencia de prueba',
          sector: 'Centro',
        })
        if (falloCreacion) throw { statusCode: 400, message: falloCreacion }

        creaciones += 1
        return { data: { id: 'incidente-creado-1' } }
      }

      assert.equal(
        ruta,
        '/incidentes/incidente-creado-1/evidencias',
      )

      // El incidente debe existir antes de cualquier subida.
      assert.equal(creaciones, 1)
      assert.ok(cuerpo instanceof FormData)

      const foto = cuerpo.get('archivo')
      assert.ok(foto instanceof File)

      subidas.push(foto.name)

      if (foto.name === 'segunda.jpg' && segundaFalla) {
        throw { statusCode: 502 }
      }

      return {
        data: {
          id: `evidencia-${foto.name}`,
          incidenteId: 'incidente-creado-1',
        },
      }
    },
  )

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
    if (descriptor) {
      Object.defineProperty(globalThis, nombre, descriptor)
    } else {
      Reflect.deleteProperty(globalThis, nombre)
    }
  }

  originales.clear()
})

describe('Flujo del formulario con fotografías (#137)', () => {
  it('crea una sola vez y reintenta únicamente la foto fallida', async () => {
    await montarFormulario()
    seleccionarFotos()
    await enviarFormulario()

    assert.equal(creaciones, 1)
    assert.deepEqual(subidas, [
      'primera.jpg',
      'segunda.jpg',
    ])

    assert.match(textoPantalla(), /Subida no confirmada/)

    segundaFalla = false

    await pulsarBoton('Reintentar fotografías fallidas')

    assert.equal(creaciones, 1)
    assert.deepEqual(subidas, [
      'primera.jpg',
      'segunda.jpg',
      'segunda.jpg',
    ])

    assert.match(
      textoPantalla(),
      /Se confirmó la subida de 2 fotografías/,
    )

    assert.deepEqual(liberadas, [
      'blob:flujo-1',
      'blob:flujo-2',
    ])
  })

  it('permite finalizar sin reenviar las fotos fallidas', async () => {
    await montarFormulario()
    seleccionarFotos()
    await enviarFormulario()

    await pulsarBoton(
      'Continuar sin las fotografías fallidas',
    )

    assert.equal(creaciones, 1)
    assert.deepEqual(subidas, [
      'primera.jpg',
      'segunda.jpg',
    ])

    assert.match(
      textoPantalla(),
      /Se confirmó la subida de 1 fotografía/,
    )

    assert.match(
      textoPantalla(),
      /1 fotografía no confirmada/,
    )

    assert.doesNotMatch(
      textoPantalla(),
      /Reintentar fotografías fallidas/,
    )

    assert.deepEqual(liberadas, [
      'blob:flujo-1',
      'blob:flujo-2',
    ])
  })

  it('crea el reporte sin fotografías y no solicita subidas', async () => {
    await montarFormulario()
    await enviarFormulario()

    assert.equal(creaciones, 1)
    assert.deepEqual(subidas, [])

    assert.match(
      textoPantalla(),
      /El reporte se creó sin fotografías/,
    )
  })
})

async function cambiarModo(modo: 'gps' | 'manual') {
  await act(async () => {
    raiz().findAllByType('input').find(n => n.props.name === 'modoUbicacion' && n.props.value === modo)!.props.onChange()
  })
}

function verificarModo(modo: 'gps' | 'manual') {
  const activos = raiz().findAllByType('input').filter(n => n.props.name === 'modoUbicacion' && n.props.checked)
  assert.equal(activos.length, 1)
  assert.equal(activos[0].props.value, modo)
}

describe('Selector GPS/manual (#337)', () => {
  it('permite pasar a manual tras permiso denegado', async () => {
    const solicitarGps = mock.method(
      navigator.geolocation,
      'getCurrentPosition',
      (_exito: PositionCallback, fallo?: PositionErrorCallback | null) => {
        fallo?.({
          code: 1,
          message: 'Permiso denegado',
          PERMISSION_DENIED: 1,
          POSITION_UNAVAILABLE: 2,
          TIMEOUT: 3,
        })
      },
    )
    await montarFormulario(false)
    verificarModo('manual')
    assert.equal(solicitarGps.mock.callCount(), 0)

    await cambiarModo('gps')
    assert.equal(solicitarGps.mock.callCount(), 1)
    assert.match(textoPantalla(), /No permitiste el acceso/)
    assert.equal(raiz().findAllByProps({role: 'alert'}).filter(n => n.children.some(c => typeof c === 'string' && c.includes('No permitiste'))).length, 1)
    await cambiarModo('manual')
    verificarModo('manual')
    assert.doesNotMatch(textoPantalla(), /No permitiste el acceso|Obtener mi ubicación|Reintentar ubicación/)
  })
  it('ignora una respuesta GPS tardía sin sobrescribir la selección manual', async () => {
    let responder: PositionCallback | undefined
    mock.method(navigator.geolocation, 'getCurrentPosition', (ok: PositionCallback) => { responder = ok })
    await montarFormulario(false)
    await cambiarModo('gps')
    await cambiarModo('manual')
    seleccionarPunto(PUNTO_A)
    act(() => raiz().findByProps({id: 'reporte-comuna'}).props.onChange({target: {value: 'Lautaro'}}))
    assert.ok(responder)
    await act(async () => responder!({coords: {latitude: -38.53, longitude: -72.43}} as GeolocationPosition))
    verificarModo('manual')
    assert.equal(raiz().findByProps({id: 'reporte-comuna'}).props.value, 'Lautaro')
    assert.doesNotMatch(textoPantalla(), /Latitud:|Longitud:/)
    assert.deepEqual(mapaManual()[0].props.coordenadas, PUNTO_A)
  })

  it('conserva comuna, dirección y sector al alternar, actualizar y reintentar', async () => {
    await montarFormulario()

    function verificarCamposDescriptivos() {
      for (const [id, valor] of [
        ['reporte-comuna', 'Lautaro'],
        ['reporte-direccion', 'Referencia de prueba'],
        ['reporte-sector', 'Centro'],
      ]) {
        assert.equal(raiz().findByProps({ id }).props.value, valor, id)
      }
    }

    await cambiarModo('manual')
    verificarCamposDescriptivos()
    await cambiarModo('gps')
    verificarCamposDescriptivos()

    const solicitarGps = mock.method(
      navigator.geolocation,
      'getCurrentPosition',
      navigator.geolocation.getCurrentPosition.bind(navigator.geolocation),
    )
    solicitarGps.mock.mockImplementationOnce((_exito, fallo) => {
      fallo?.({
        code: 3,
        message: 'Tiempo agotado',
        PERMISSION_DENIED: 1,
        POSITION_UNAVAILABLE: 2,
        TIMEOUT: 3,
      })
    })

    await pulsarBoton('Actualizar mi ubicación')
    assert.match(textoPantalla(), /Se agotó el tiempo para obtener tu ubicación/)
    verificarCamposDescriptivos()

    await pulsarBoton('Reintentar ubicación')
    assert.equal(solicitarGps.mock.callCount(), 2)
    assert.match(textoPantalla(), /Latitud:/)
    assert.doesNotMatch(textoPantalla(), /Se agotó el tiempo para obtener tu ubicación/)
    verificarCamposDescriptivos()
  })

  it('ignora la respuesta GPS anterior mientras la solicitud nueva sigue pendiente', async () => {
    const solicitudes: PositionCallback[] = []
    mock.method(navigator.geolocation, 'getCurrentPosition', (exito: PositionCallback) => {
      solicitudes.push(exito)
    })

    await montarFormulario(false)
    await cambiarModo('gps')
    assert.equal(solicitudes.length, 1)
    await cambiarModo('manual')
    await cambiarModo('gps')
    assert.equal(solicitudes.length, 2)

    const [responderAnterior, responderActual] = solicitudes
    assert.ok(responderAnterior)
    assert.ok(responderActual)

    await act(async () => {
      responderAnterior({
        coords: { latitude: -38.53, longitude: -72.43 },
      } as GeolocationPosition)
    })
    assert.match(textoPantalla(), /Obteniendo ubicación/)
    assert.doesNotMatch(textoPantalla(), /Latitud:|Longitud:/)

    await act(async () => {
      responderActual({
        coords: { latitude: -38.7359, longitude: -72.5904 },
      } as GeolocationPosition)
    })
    const parrafos = raiz()
      .findByProps({ className: 'nuevo-reporte-coordenadas' })
      .findAllByType('p')
    assert.deepEqual(
      parrafos.slice(0, 2).map((parrafo) => parrafo.children.join('')),
      ['Latitud: -38.7359', 'Longitud: -72.5904'],
    )
    assert.doesNotMatch(textoPantalla(), /Obteniendo ubicación/)
  })

  it('al alternar elimina coordenadas GPS y bloquea el envío manual sin punto', async () => {
    await montarFormulario()
    verificarModo('gps')
    assert.match(textoPantalla(), /Latitud:/)
    await cambiarModo('manual')
    cambiarCiudad('Lautaro')
    verificarModo('manual')
    assert.doesNotMatch(textoPantalla(), /Latitud:|Actualizar mi ubicación/)
    assert.equal(raiz().findAllByType('button').find(n => n.props.type === 'submit')?.props.disabled, true)
    await enviarFormulario()
    assert.equal(intentosCreacion.length, 0)
    assert.match(textoPantalla(), /Selecciona un punto válido en el mapa antes de enviar/)
    await cambiarModo('gps')
    verificarModo('gps')
    assert.match(textoPantalla(), /Latitud:/)
  })
})

describe('Ubicación en el mapa (#338)', () => {
  it('conserva una comuna incompatible y bloquea el envío hasta corregir la ciudad', async () => {
    await montarFormulario()
    await cambiarModo('manual')
    cambiarCiudad('Temuco')
    seleccionarPunto(PUNTO_A)
    const comuna = raiz().findByProps({ id: 'reporte-comuna' })
    assert.equal(comuna.props.value, 'Lautaro')
    assert.equal(comuna.props['aria-invalid'], true)
    assert.match(textoPantalla(), /La comuna conservada no corresponde/)
    assert.equal(envioDeshabilitado(), true)
    await enviarFormulario()
    assert.equal(intentosCreacion.length, 0)
    cambiarCiudad('Lautaro')
    assert.equal(comuna.props.value, 'Lautaro')
    assert.equal(comuna.props['aria-invalid'], undefined)
    assert.equal(envioDeshabilitado(), false)
  })

  it('conserva el último punto válido ante un error y envía solo el punto B', async () => {
    await montarFormulario(false)
    cambiarCiudad('Lautaro')
    completarCampos()
    seleccionarPunto(PUNTO_A)
    seleccionarPunto({ latitud: -33, longitud: -72 })
    assert.deepEqual(mapaManual()[0].props.coordenadas, PUNTO_A)
    assert.match(mapaManual()[0].props.errorSeleccion, /fuera de los límites/)

    seleccionarPunto(PUNTO_B)
    assert.deepEqual(mapaManual()[0].props.coordenadas, PUNTO_B)
    assert.equal(mapaManual()[0].props.errorSeleccion, null)
    coordenadasEsperadas = PUNTO_B
    await enviarFormulario()
    assert.equal(creaciones, 1)
  })

  it('recupera el punto manual y excluye sus coordenadas al enviar en GPS', async () => {
    await montarFormulario(false)
    cambiarCiudad('Lautaro')
    completarCampos()
    seleccionarPunto(PUNTO_A)
    await cambiarModo('gps')
    assert.equal(mapaManual().length, 0)
    assert.equal(raiz().findAllByProps({ id: 'reporte-ciudad' }).length, 0)
    await cambiarModo('manual')
    assert.deepEqual(mapaManual()[0].props.coordenadas, PUNTO_A)
    assert.equal(raiz().findByProps({ id: 'reporte-ciudad' }).props.value, 'Lautaro')
    await cambiarModo('gps')
    await enviarFormulario()
    assert.equal(creaciones, 1)
  })

  it('muestra el HTTP 400 y reintenta con el punto corregido, campos y fotos intactos', async () => {
    await montarFormulario(false)
    cambiarCiudad('Lautaro')
    completarCampos()
    seleccionarFotos()
    seleccionarPunto(PUNTO_A)
    coordenadasEsperadas = PUNTO_A
    falloCreacion = 'Las coordenadas están fuera de los límites de La Araucanía.'
    await enviarFormulario()
    assert.match(textoPantalla(), /Las coordenadas están fuera de los límites de La Araucanía/)
    assert.deepEqual(subidas, [])
    assert.equal(envioDeshabilitado(), false)
    assert.deepEqual(mapaManual()[0].props.coordenadas, PUNTO_A)
    assert.match(textoPantalla(), /primera\.jpg/)
    assert.match(textoPantalla(), /segunda\.jpg/)

    seleccionarPunto(PUNTO_B)
    coordenadasEsperadas = PUNTO_B
    falloCreacion = null
    segundaFalla = false
    await enviarFormulario()
    assert.equal(creaciones, 1)
    assert.equal(intentosCreacion.length, 2)
    const [primero, segundo] = intentosCreacion
    assert.deepEqual(segundo, { ...primero, ubicacion: { ...primero.ubicacion, ...PUNTO_B } })
    assert.deepEqual(subidas, ['primera.jpg', 'segunda.jpg'])
  })
})
