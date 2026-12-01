import assert from 'node:assert/strict'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { GaleriaEvidencias } from '../components/incidentes/GaleriaEvidencias'
import { AuthProvider } from '../contexts/AuthContext'
import { apiClient, resetApiAuthStateForTests, startNewSession } from '../services/api'
import { prepararFotografiasGaleria } from '../services/evidenciasIncidente.service'
import type { EvidenciaIncidente } from '../types/evidenciaIncidente'

function evidencia(id: string): EvidenciaIncidente {
  return {
    id,
    incidenteId: 'incidente-a',
    tipoMime: 'image/jpeg',
    tamanoArchivo: 100,
    fechaCreacion: '2026-11-05T12:00:00.000Z',
    url: `/evidencias/${id}/archivo`,
  }
}

const FOTOS = ['foto-a', 'foto-b', 'foto-c'].map(evidencia)
const adaptadorOriginal = apiClient.defaults.adapter
let contenedor: HTMLDivElement
let raiz: Root
let restaurarNavegador: (() => void)[]
let solicitudesInesperadas: string[]

function sustituirMetodo(objeto: object, nombre: string, value: unknown) {
  const original = Object.getOwnPropertyDescriptor(objeto, nombre)
  Object.defineProperty(objeto, nombre, { configurable: true, value })
  restaurarNavegador.push(() => {
    if (original) Object.defineProperty(objeto, nombre, original)
    else Reflect.deleteProperty(objeto, nombre)
  })
}

async function montar(evidencias: unknown, conSesion = false) {
  if (conSesion) startNewSession('sesion-simulada')
  await act(async () => {
    raiz.render(
      <AuthProvider>
        <GaleriaEvidencias incidenteId="incidente-a" evidencias={evidencias} />
      </AuthProvider>,
    )
  })
}

beforeEach(() => {
  localStorage.clear()
  resetApiAuthStateForTests()
  solicitudesInesperadas = []
  restaurarNavegador = []
  contenedor = document.createElement('div')
  document.body.appendChild(contenedor)
  raiz = createRoot(contenedor)
  const identificadores = new WeakMap<Blob, string>()

  // jsdom no abre diálogos modales ni implementa el desplazamiento del visor.
  sustituirMetodo(HTMLDialogElement.prototype, 'showModal', function (this: HTMLDialogElement) {
    this.open = true
  })
  sustituirMetodo(HTMLDialogElement.prototype, 'close', function (this: HTMLDialogElement) {
    this.open = false
  })
  sustituirMetodo(HTMLElement.prototype, 'scrollTo', () => {})
  sustituirMetodo(URL, 'createObjectURL', (archivo: Blob) => {
    const id = identificadores.get(archivo)
    if (!id) throw new Error('No existe una fotografía simulada para este archivo')
    return `blob:http://localhost/${id}`
  })
  sustituirMetodo(URL, 'revokeObjectURL', () => {})

  apiClient.defaults.adapter = async (config) => {
    const foto = FOTOS.find((item) => item.url === config.url)
    let data: unknown
    if (config.method === 'get' && config.url === '/usuarios/me') {
      data = { id: 'ciudadano-1', nombre: 'Ciudadano', roles: ['CIUDADANO'] }
    } else if (config.method === 'get' && foto && config.responseType === 'blob') {
      const archivo = new Blob([foto.id], { type: foto.tipoMime })
      identificadores.set(archivo, foto.id)
      data = archivo
    } else {
      const peticion = `${config.method} ${config.url}`
      solicitudesInesperadas.push(peticion)
      throw new Error(`Petición no simulada: ${peticion}`)
    }
    return { config, data, headers: {}, status: 200, statusText: 'OK' }
  }
})

afterEach(async () => {
  await act(async () => raiz.unmount())
  contenedor.remove()
  for (const restaurar of restaurarNavegador.reverse()) restaurar()
  localStorage.clear()
  resetApiAuthStateForTests()
  apiClient.defaults.adapter = adaptadorOriginal
  expect(solicitudesInesperadas).toEqual([])
})

function visor() {
  const dialogo = contenedor.querySelector<HTMLDialogElement>('dialog[open]')
  if (!dialogo) throw new Error('El visor de fotografías no está abierto')
  return dialogo
}

async function abrirFoto(numero: number) {
  const miniatura = contenedor.querySelector<HTMLButtonElement>(
    `button[aria-label="Ampliar fotografía ${numero} del incidente"]`,
  )
  if (!miniatura) throw new Error(`No se encontró la miniatura ${numero}`)
  await act(async () => miniatura.click())
}

async function pulsarEnVisor(nombre: string) {
  const boton = Array.from(visor().querySelectorAll('button')).find(
    (elemento) => (elemento.getAttribute('aria-label') ?? elemento.textContent?.trim()) === nombre,
  )
  if (!boton) throw new Error(`No se encontró el control «${nombre}»`)
  expect(boton.getAttribute('aria-disabled')).not.toBe('true')
  await act(async () => boton.click())
}

function imagenActiva() {
  const imagen = visor().querySelector('img')
  if (!imagen) throw new Error('El visor no muestra una imagen')
  return imagen
}

function esperarFoto(posicion: number) {
  expect(visor().textContent).toContain(`Fotografía ${posicion} de ${FOTOS.length}`)
  const imagen = imagenActiva()
  expect(imagen.alt).toBe(`Fotografía ${posicion} del incidente`)
  expect(imagen.getAttribute('src')).toBe(`blob:http://localhost/${FOTOS[posicion - 1].id}`)
}

function esperarZoom(nivel: number) {
  expect(visor().textContent).toContain(`Zoom: ${nivel} %`)
  expect(imagenActiva().style.inlineSize).toBe(`${nivel}%`)
  expect(imagenActiva().style.blockSize).toBe(`${nivel}%`)
}

describe('Galería de evidencias (#138)', () => {
  for (const [nombre, valor] of [
    ['null', null],
    ['undefined', undefined],
    ['arreglo vacío', []],
  ] as const) {
    it(`muestra el estado vacío con ${nombre}`, async () => {
      assert.deepEqual(
        prepararFotografiasGaleria(valor, 'incidente-a'),
        [],
      )

      await montar(valor)

      assert.match(
        contenedor.textContent ?? '',
        /Este incidente no tiene fotografías asociadas/,
      )
      assert.equal(
        contenedor.querySelectorAll('[role="alert"]').length,
        0,
      )
    })
  }

  it('conserva dos fotografías válidas alrededor de una inválida', async () => {
    const primera = evidencia('foto-a')
    const tercera = evidencia('foto-c')
    const coleccion = [
      primera,
      {
        ...evidencia('foto-b'),
        tipoMime: 'application/pdf',
      },
      tercera,
    ]

    const preparadas = prepararFotografiasGaleria(
      coleccion,
      'incidente-a',
    )

    assert.equal(preparadas.length, 3)
    assert.deepEqual(preparadas[0].evidencia, primera)
    assert.equal(preparadas[1].evidencia, null)
    assert.equal(
      preparadas[1].error,
      'Fotografía 2 no disponible.',
    )
    assert.deepEqual(preparadas[2].evidencia, tercera)

    await montar(coleccion)
    assert.equal(contenedor.querySelectorAll('li').length, 3)

    const avisos = contenedor.querySelectorAll('[role="alert"]')
    assert.equal(avisos.length, 1)
    assert.equal(avisos[0].textContent, 'Fotografía 2 no disponible.')

    const pies = Array.from(contenedor.querySelectorAll('figcaption'), (pie) => pie.textContent)
    assert.deepEqual(pies, [
      'Fotografía 1',
      'Fotografía 3',
    ])
  })

  it('aísla duplicados, referencias externas y evidencias de otro incidente', () => {
    const primera = evidencia('foto-a')
    const ultima = evidencia('foto-e')

    const resultado = prepararFotografiasGaleria(
      [
        primera,
        primera,
        {
          ...evidencia('foto-c'),
          url: 'https://externo.example/foto.jpg',
        },
        {
          ...evidencia('foto-d'),
          incidenteId: 'otro-incidente',
        },
        ultima,
      ],
      'incidente-a',
    )

    assert.deepEqual(
      resultado.map((foto) => foto.evidencia?.id ?? null),
      ['foto-a', null, null, null, 'foto-e'],
    )
  })

  it('distingue una colección malformada de un incidente sin fotografías', async () => {
    assert.throws(() => {
      prepararFotografiasGaleria({}, 'incidente-a')
    })

    await montar({})
    const contenido = contenedor.textContent ?? ''

    assert.match(
      contenido,
      /No se pudo interpretar la información/,
    )
    assert.doesNotMatch(
      contenido,
      /Este incidente no tiene fotografías asociadas/,
    )
  })
})

describe('Carrusel y zoom del visor de evidencias (#341)', () => {
  it('abre la segunda fotografía y permite avanzar y retroceder por el carrusel', async () => {
    await montar(FOTOS, true)
    expect(contenedor.querySelector('dialog')).toBeNull()
    await abrirFoto(2)
    esperarFoto(2)

    await pulsarEnVisor('Siguiente')
    esperarFoto(3)
    await pulsarEnVisor('Anterior')
    esperarFoto(2)
  })

  it('aumenta, reduce y restablece el zoom, y vuelve al 100 % al cambiar de fotografía', async () => {
    await montar(FOTOS, true)
    await abrirFoto(2)
    esperarZoom(100)

    await pulsarEnVisor('Aumentar zoom')
    esperarZoom(125)
    await pulsarEnVisor('Aumentar zoom')
    esperarZoom(150)
    await pulsarEnVisor('Reducir zoom')
    esperarZoom(125)
    await pulsarEnVisor('Restablecer zoom')
    esperarZoom(100)

    await pulsarEnVisor('Aumentar zoom')
    esperarZoom(125)
    await pulsarEnVisor('Siguiente')
    esperarFoto(3)
    esperarZoom(100)
  })

  it('conserva el paneo con flechas cuando el zoom está activo y navega en 100 %', async () => {
    await montar(FOTOS, true)
    await abrirFoto(2)
    const ventana = visor().querySelector<HTMLDivElement>('.galeria-visor-ventana')!

    // En 100 % las flechas cambian de fotografía normalmente.
    await act(async () => {
      ventana.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }))
    })
    esperarFoto(3)

    // Con zoom > 100 % y foco en la ventana desplazable, ArrowLeft no cambia de foto ni reinicia zoom.
    await pulsarEnVisor('Aumentar zoom')
    esperarZoom(125)
    ventana.focus()
    const eventoZoom = new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true, cancelable: true })
    await act(async () => {
      ventana.dispatchEvent(eventoZoom)
    })
    expect(eventoZoom.defaultPrevented).toBe(false)
    esperarFoto(3)
    esperarZoom(125)
  })

  it('oculta navegación con una sola fotografía y devuelve el foco al cerrar', async () => {
    await montar([FOTOS[0]], true)
    const miniatura = contenedor.querySelector<HTMLButtonElement>(
      'button[aria-label="Ampliar fotografía 1 del incidente"]',
    )!
    await act(async () => miniatura.click())

    expect(visor().querySelector('[aria-label="Navegación de fotografías"]')).toBeNull()
    await pulsarEnVisor('Cerrar')
    expect(contenedor.querySelector('dialog[open]')).toBeNull()
    expect(document.activeElement).toBe(miniatura)
  })
})
