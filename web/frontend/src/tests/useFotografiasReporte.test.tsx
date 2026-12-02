import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { afterEach, beforeEach, describe, it, mock } from 'node:test'
import { act as actDom, createElement, StrictMode, useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import TestRenderer, { act } from 'react-test-renderer'
import { useFotografiasReporte } from '../hooks/useFotografiasReporte'
import { apiClient } from '../services/api'
import { MAX_FOTOGRAFIA_BYTES } from '../types/fotografiaReporte'

let fotografias: ReturnType<typeof useFotografiasReporte>
let renderer: TestRenderer.ReactTestRenderer | null = null
let urlsLiberadas: string[]
let siguienteUrl: number

function Observador() {
  fotografias = useFotografiasReporte()
  return null
}

function archivo(
  nombre: string,
  type = 'image/jpeg',
  contenido: BlobPart[] = ['imagen de prueba'],
): File {
  return new File(contenido, nombre, { type })
}

async function montar() {
  await act(async () => {
    renderer = TestRenderer.create(createElement(Observador))
  })
}

function confirmar(incidenteId: string, foto: File) {
  return {
    data: {
      id: `evidencia-${foto.name}`,
      incidenteId,
      tipoMime: foto.type,
      tamanoArchivo: foto.size,
      fechaCreacion: '2026-11-05T05:00:00.000Z',
      url: '/evidencias/prueba/archivo',
    },
  }
}

function simularSubidasPendientes(incidenteId: string) {
  const solicitudes = new Map<
    string,
    { confirmar: () => void; fallar: (error: unknown) => void }
  >()
  let activas = 0
  let maximo = 0

  mock.method(apiClient, 'post', async (ruta: string, formulario: FormData) => {
    assert.equal(ruta, `/incidentes/${incidenteId}/evidencias`)
    const foto = formulario.get('archivo')
    assert.ok(foto instanceof File)
    assert.ok(!solicitudes.has(foto.name), `Solicitud duplicada: ${foto.name}`)

    activas += 1
    maximo = Math.max(maximo, activas)

    try {
      return await new Promise<ReturnType<typeof confirmar>>((resolve, reject) => {
        solicitudes.set(foto.name, {
          confirmar: () => resolve(confirmar(incidenteId, foto)),
          fallar: reject,
        })
      })
    } finally {
      activas -= 1
    }
  })

  return {
    solicitudes,
    get activas() { return activas },
    get maximo() { return maximo },
  }
}

beforeEach(() => {
  urlsLiberadas = []
  siguienteUrl = 0

  mock.method(URL, 'createObjectURL', () => {
    siguienteUrl += 1
    return `blob:prueba-${siguienteUrl}`
  })

  mock.method(URL, 'revokeObjectURL', (url: string) => {
    urlsLiberadas.push(url)
  })
})

afterEach(async () => {
  if (renderer) {
    await act(async () => {
      renderer?.unmount()
    })
    renderer = null
  }

  mock.restoreAll()
})

describe('Selección y subida de fotografías (#137)', () => {
  it('quitar y reemplazar una fotografía conserva la URL de la que sigue visible', async () => {
    await montar()

    act(() => {
      fotografias.agregarFotografias([
        archivo('primera.jpg'),
        archivo('segunda.jpg'),
      ])
    })

    const primera = fotografias.fotografias[0]
    const segunda = fotografias.fotografias[1]

    act(() => {
      fotografias.quitarFotografia(primera.id)
      fotografias.agregarFotografias([archivo('reemplazo.jpg')])
    })

    assert.deepEqual(
      fotografias.fotografias.map((foto) => foto.archivo.name),
      ['segunda.jpg', 'reemplazo.jpg'],
    )
    assert.equal(fotografias.fotografias[0], segunda)
    assert.notEqual(fotografias.fotografias[1].urlPrevisualizacion, primera.urlPrevisualizacion)
    assert.deepEqual(urlsLiberadas, [primera.urlPrevisualizacion])
  })

  it('previsualiza JPEG, PNG y WebP y rechaza cada inválido con su motivo', async () => {
    await montar()
    const limite = archivo('limite.jpg', 'image/jpeg', [new Uint8Array(MAX_FOTOGRAFIA_BYTES)])
    const grande = archivo('grande.jpg', 'image/jpeg', [new Uint8Array(MAX_FOTOGRAFIA_BYTES + 1)])
    const validas = [
      limite,
      archivo('foto.png', 'image/png'),
      archivo('foto.webp', 'image/webp'),
    ]

    act(() => {
      fotografias.agregarFotografias([
        ...validas,
        archivo('falso.jpg', 'application/pdf'),
        archivo('sin-tipo.png', ''),
        archivo('vacio.webp', 'image/webp', []),
        grande,
      ])
    })

    assert.deepEqual(fotografias.fotografias.map((foto) => foto.archivo), validas)
    assert.deepEqual(fotografias.erroresSeleccion, [
      'falso.jpg: Formato no permitido. Selecciona una fotografía JPEG, PNG o WebP.',
      'sin-tipo.png: Formato no permitido. Selecciona una fotografía JPEG, PNG o WebP.',
      'vacio.webp: El archivo está vacío. Selecciona otra fotografía.',
      'grande.jpg: La fotografía supera el máximo permitido de 10 MB.',
    ])
    assert.equal(siguienteUrl, 3)
  })

  it('aplica resultados fuera de orden a cada foto y conserva las URLs durante la carga', async () => {
    await montar()
    const incidente = 'incidente-prueba'
    const primera = archivo('primera.jpg')
    const segunda = archivo('segunda.jpg')
    const peticiones = simularSubidasPendientes(incidente)

    act(() => {
      fotografias.agregarFotografias([primera, segunda])
    })
    const urls = fotografias.fotografias.map((foto) => foto.urlPrevisualizacion)
    let subida!: ReturnType<typeof fotografias.subirPendientes>
    act(() => {
      subida = fotografias.subirPendientes(incidente)
    })

    assert.equal(peticiones.activas, 2)
    assert.equal(fotografias.subiendo, true)
    assert.deepEqual(fotografias.fotografias.map((foto) => foto.estado), ['subiendo', 'subiendo'])

    act(() => {
      fotografias.quitarFotografia(fotografias.fotografias[0].id)
      fotografias.agregarFotografias([archivo('reemplazo.jpg')])
    })
    assert.deepEqual(fotografias.fotografias.map((foto) => foto.archivo), [primera, segunda])
    assert.deepEqual(urlsLiberadas, [])

    const anterior = peticiones.solicitudes.get(primera.name)
    const posterior = peticiones.solicitudes.get(segunda.name)
    assert.ok(anterior)
    assert.ok(posterior)
    await act(async () => posterior.confirmar())

    assert.equal(fotografias.subiendo, true)
    assert.deepEqual(fotografias.fotografias.map((foto) => foto.estado), ['subiendo', 'confirmada'])

    await act(async () => {
      anterior.fallar({ statusCode: 502 })
      assert.deepEqual(await subida, { total: 2, confirmadas: 1, fallidas: 1 })
    })

    assert.equal(fotografias.subiendo, false)
    assert.deepEqual(fotografias.fotografias.map((foto) => foto.estado), ['fallida', 'confirmada'])
    assert.match(fotografias.fotografias[0].error ?? '', /no pudo confirmar/)
    assert.equal(fotografias.fotografias[1].error, null)
    assert.deepEqual(fotografias.fotografias.map((foto) => foto.urlPrevisualizacion), urls)
    assert.deepEqual(urlsLiberadas, [])
  })

  it('mantiene como máximo tres peticiones activas y repone cada cupo al terminar', async () => {
    await montar()
    const incidente = 'incidente-prueba'
    const fotos = Array.from({ length: 5 }, (_, i) => archivo(`foto-${i + 1}.jpg`))
    const peticiones = simularSubidasPendientes(incidente)

    act(() => fotografias.agregarFotografias(fotos))
    let subida!: ReturnType<typeof fotografias.subirPendientes>
    act(() => { subida = fotografias.subirPendientes(incidente) })

    assert.deepEqual([...peticiones.solicitudes.keys()], fotos.slice(0, 3).map((foto) => foto.name))
    assert.equal(peticiones.activas, 3)

    for (const [terminada, siguiente] of [[fotos[1], fotos[3]], [fotos[2], fotos[4]]]) {
      const solicitud = peticiones.solicitudes.get(terminada.name)
      assert.ok(solicitud)
      await act(async () => solicitud.confirmar())
      assert.ok(peticiones.solicitudes.has(siguiente.name))
      assert.equal(peticiones.activas, 3)
    }

    await act(async () => {
      for (const foto of [fotos[0], fotos[3], fotos[4]]) {
        const solicitud = peticiones.solicitudes.get(foto.name)
        assert.ok(solicitud)
        solicitud.confirmar()
      }

      assert.deepEqual(await subida, { total: 5, confirmadas: 5, fallidas: 0 })
    })
    assert.equal(peticiones.maximo, 3)
    assert.equal(peticiones.activas, 0)
  })

  it('limpiar invalida el lote, libera sus URLs una vez y no inicia fotos en cola', async () => {
    await montar()
    const incidente = 'incidente-prueba'
    const peticiones = simularSubidasPendientes(incidente)
    const fotos = Array.from({ length: 4 }, (_, i) => archivo(`foto-${i + 1}.jpg`))

    act(() => fotografias.agregarFotografias(fotos))
    const urls = fotografias.fotografias.map((foto) => foto.urlPrevisualizacion)
    let anterior!: ReturnType<typeof fotografias.subirPendientes>
    act(() => { anterior = fotografias.subirPendientes(incidente) })
    assert.equal(peticiones.activas, 3)

    act(() => fotografias.limpiarFotografias())
    assert.equal(fotografias.subiendo, false)
    assert.deepEqual(fotografias.fotografias, [])
    assert.deepEqual(urlsLiberadas, urls)

    await act(async () => {
      assert.deepEqual(await fotografias.subirPendientes(incidente), {
        total: 0, confirmadas: 0, fallidas: 0,
      })
      for (const [nombre, solicitud] of peticiones.solicitudes) {
        if (nombre === fotos[0].name) solicitud.fallar(new Error('Respuesta tardía'))
        else solicitud.confirmar()
      }
      assert.equal(await anterior, null)
    })

    assert.equal(peticiones.solicitudes.size, 3)
    assert.equal(fotografias.subiendo, false)
    assert.deepEqual(fotografias.fotografias, [])
    act(() => fotografias.limpiarFotografias())
    assert.deepEqual(urlsLiberadas, urls)
  })

  it('reintenta solo la fotografía fallida usando el mismo incidente', async () => {
    await montar()

    const primera = archivo('primera.jpg')
    const segunda = archivo('segunda.jpg')
    const incidenteId = 'incidente-real-de-prueba'
    const solicitudes: string[] = []

    mock.method(apiClient, 'post', async (
      ruta: string,
      formulario: FormData,
    ) => {
      const foto = formulario.get('archivo')

      assert.ok(foto instanceof File)
      assert.equal(
        ruta,
        `/incidentes/${incidenteId}/evidencias`,
      )

      solicitudes.push(foto.name)

      if (
        foto.name === segunda.name &&
        solicitudes.filter((nombre) => nombre === segunda.name).length === 1
      ) {
        throw new Error('Fallo temporal de almacenamiento')
      }

      return confirmar(incidenteId, foto)
    })

    act(() => {
      fotografias.agregarFotografias([primera, segunda])
    })

    await act(async () => {
      const resultado = await fotografias.subirPendientes(incidenteId)

      assert.deepEqual(resultado, {
        total: 2,
        confirmadas: 1,
        fallidas: 1,
      })
    })

    assert.deepEqual(
      fotografias.fotografias.map((foto) => foto.estado),
      ['confirmada', 'fallida'],
    )

    await act(async () => {
      const resultado = await fotografias.subirPendientes(incidenteId)

      assert.deepEqual(resultado, {
        total: 2,
        confirmadas: 2,
        fallidas: 0,
      })
    })

    assert.deepEqual(solicitudes, [
      'primera.jpg',
      'segunda.jpg',
      'segunda.jpg',
    ])

    act(() => {
      fotografias.limpiarFotografias()
    })

    assert.equal(fotografias.fotografias.length, 0)
    assert.deepEqual(urlsLiberadas, [
      'blob:prueba-1',
      'blob:prueba-2',
    ])
  })

  it('impide iniciar dos lotes simultáneos', async () => {
    await montar()

    const foto = archivo('unica.jpg')
    let finalizar!: () => void
    let llamadas = 0

    const espera = new Promise<void>((resolve) => {
      finalizar = resolve
    })

    mock.method(apiClient, 'post', async () => {
      llamadas += 1
      await espera
      return confirmar('incidente-prueba', foto)
    })

    act(() => {
      fotografias.agregarFotografias([foto])
    })

    await act(async () => {
      const primeraSubida = fotografias.subirPendientes('incidente-prueba')
      const segundaSubida = await fotografias.subirPendientes(
        'incidente-prueba',
      )

      assert.equal(segundaSubida, null)

      finalizar()
      await primeraSubida
    })

    assert.equal(llamadas, 1)
    assert.equal(fotografias.fotografias[0].estado, 'confirmada')
  })

  it('libera las previsualizaciones al desmontar el formulario', async () => {
    await montar()

    act(() => {
      fotografias.agregarFotografias([
        archivo('primera.jpg'),
        archivo('segunda.jpg'),
      ])
    })

    await act(async () => {
      renderer?.unmount()
    })
    renderer = null

    assert.deepEqual(urlsLiberadas, [
      'blob:prueba-1',
      'blob:prueba-2',
    ])
  })

  it('en StrictMode puede cargar tras repetir efectos y descarta respuestas posteriores al desmontaje', async () => {
    // Usar el DOM real de React para ejercer la repetición de efectos de StrictMode.
    const { JSDOM } = createRequire(import.meta.url)('jsdom') as {
      JSDOM: new () => { window: Window }
    }
    const { window } = new JSDOM()
    const entorno = {
      window,
      document: window.document,
      IS_REACT_ACT_ENVIRONMENT: true,
    }
    const originales = Object.keys(entorno).map((nombre) =>
      [nombre, Object.getOwnPropertyDescriptor(globalThis, nombre)] as const,
    )
    for (const [nombre, value] of Object.entries(entorno)) {
      Object.defineProperty(globalThis, nombre, { configurable: true, value })
    }

    const efectos: string[] = []
    function ObservadorEstricto() {
      useEffect(() => {
        efectos.push('montaje')
        return () => { efectos.push('limpieza') }
      }, [])

      return createElement(Observador)
    }

    let raiz: ReturnType<typeof createRoot> | undefined
    try {
      const contenedor = window.document.createElement('div')
      window.document.body.append(contenedor)
      raiz = createRoot(contenedor)
      await actDom(async () => {
        raiz?.render(createElement(StrictMode, null, createElement(ObservadorEstricto)))
      })
      assert.deepEqual(efectos, ['montaje', 'limpieza', 'montaje'])

      const incidente = 'incidente-estricto'
      const peticiones = simularSubidasPendientes(incidente)
      actDom(() => fotografias.agregarFotografias([archivo('pendiente.jpg')]))
      const url = fotografias.fotografias[0].urlPrevisualizacion
      let subida!: ReturnType<typeof fotografias.subirPendientes>
      actDom(() => { subida = fotografias.subirPendientes(incidente) })
      assert.equal(fotografias.fotografias[0].estado, 'subiendo')
      assert.deepEqual(urlsLiberadas, [])

      actDom(() => raiz?.unmount())
      raiz = undefined
      assert.deepEqual(efectos, ['montaje', 'limpieza', 'montaje', 'limpieza'])
      assert.deepEqual(urlsLiberadas, [url])

      const solicitud = peticiones.solicitudes.get('pendiente.jpg')
      assert.ok(solicitud)
      await actDom(async () => {
        solicitud.confirmar()
        assert.equal(await subida, null)
      })
      assert.equal(peticiones.activas, 0)
      assert.deepEqual(urlsLiberadas, [url])
    } finally {
      if (raiz) actDom(() => raiz?.unmount())
      window.close()
      for (const [nombre, descriptor] of originales) {
        if (descriptor) Object.defineProperty(globalThis, nombre, descriptor)
        else Reflect.deleteProperty(globalThis, nombre)
      }
    }
  })
})
