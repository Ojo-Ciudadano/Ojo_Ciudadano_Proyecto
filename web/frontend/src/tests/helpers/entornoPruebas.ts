import { act, createElement, type ReactElement } from 'react'
import { Simulate } from 'react-dom/test-utils'
import { createRoot, type Root } from 'react-dom/client'
import { JSDOM } from 'jsdom'
import { MemoryRouter } from 'react-router-dom'
import { AuthProvider } from '../../contexts/AuthContext'
import { NotificationProvider } from '../../components/notifications/NotificationProvider'

type GlobalConDom = typeof globalThis & {
  window: Window
  document: Document
  navigator: Navigator
  HTMLElement: typeof HTMLElement
  HTMLInputElement: typeof HTMLInputElement
  Event: typeof Event
  IS_REACT_ACT_ENVIRONMENT?: boolean
}

const entorno = globalThis as GlobalConDom

let dom: JSDOM | undefined
let entornoInstalado = false
let descriptoresOriginales = new Map<string, PropertyDescriptor | undefined>()

const propiedades = [
  'window',
  'document',
  'navigator',
  'HTMLElement',
  'HTMLInputElement',
  'Event',
  'MouseEvent',
  'Node',
  'getComputedStyle',
  'localStorage',
  'sessionStorage',
] as const

const raices: Array<{ root: Root; contenedor: HTMLDivElement }> = []

export function instalarEntorno() {
  if (entornoInstalado) return

  descriptoresOriginales = new Map(
    propiedades.map((propiedad) => [
      propiedad,
      Object.getOwnPropertyDescriptor(globalThis, propiedad),
    ]),
  )

  const valorActAnterior = entorno.IS_REACT_ACT_ENVIRONMENT

  dom = new JSDOM('<!doctype html><html><body></body></html>', {
    url: 'http://localhost/',
    pretendToBeVisual: true,
  })

  const ventana = dom.window

  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: ventana,
  })

  Object.defineProperty(globalThis, 'document', {
    configurable: true,
    value: ventana.document,
  })

  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: ventana.navigator,
  })

  for (const propiedad of [
    'HTMLElement',
    'HTMLInputElement',
    'Event',
    'MouseEvent',
    'Node',
  ] as const) {
    Object.defineProperty(globalThis, propiedad, {
      configurable: true,
      value: ventana[propiedad],
    })
  }

  Object.defineProperty(globalThis, 'getComputedStyle', {
    configurable: true,
    value: ventana.getComputedStyle.bind(ventana),
  })

  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: ventana.localStorage,
  })

  Object.defineProperty(globalThis, 'sessionStorage', {
    configurable: true,
    value: ventana.sessionStorage,
  })

  entorno.IS_REACT_ACT_ENVIRONMENT = true
  entornoInstalado = true

  descriptoresOriginales.set(
    'IS_REACT_ACT_ENVIRONMENT',
    valorActAnterior === undefined
      ? undefined
      : {
          configurable: true,
          writable: true,
          value: valorActAnterior,
        },
  )
}

export function restaurarEntorno() {
  if (!entornoInstalado) return

  for (const [propiedad, descriptor] of descriptoresOriginales) {
    if (descriptor) {
      Object.defineProperty(globalThis, propiedad, descriptor)
    } else {
      Reflect.deleteProperty(globalThis, propiedad)
    }
  }

  dom?.window.close()
  dom = undefined
  entornoInstalado = false
}

export function texto(nodo: Element): string {
  return nodo.textContent ?? ''
}

export async function montar(elemento: ReactElement) {
  const contenedor = document.createElement('div')
  document.body.appendChild(contenedor)

  const root = createRoot(contenedor)

  const contenido = createElement(
    AuthProvider,
    { children: elemento },
  )

  const notificaciones = createElement(
    NotificationProvider,
    {
      disableSnackbar: true,
      children: contenido,
    },
  )

  const aplicacion = createElement(
    MemoryRouter,
    { children: notificaciones },
  )

  await act(async () => {
    root.render(aplicacion)
  })

  raices.push({ root, contenedor })
  return contenedor
}

export async function desmontarTodos() {
  while (raices.length > 0) {
    const instancia = raices.pop()!

    await act(async () => {
      instancia.root.unmount()
    })

    instancia.contenedor.remove()
  }
}

export async function escribir(
  contenedor: HTMLElement,
  id: string,
  valor: string,
) {
  const campo = contenedor.querySelector<HTMLInputElement>(`#${id}`)

  if (!campo) {
    throw new Error(`No se encontró el campo #${id}`)
  }

  const setter = Object.getOwnPropertyDescriptor(
    window.HTMLInputElement.prototype,
    'value',
  )?.set

  await act(async () => {
    setter?.call(campo, valor)

    Simulate.change(campo, {
      target: {
        name: campo.name,
        value: valor,
      },
    })
  })
}

export async function enviarFormulario(
  contenedor: HTMLElement,
  indice = 0,
) {
  const formularios = contenedor.querySelectorAll('form')
  const formulario = formularios[indice]

  if (!formulario) {
    throw new Error(`No se encontró el formulario ${indice}`)
  }

  await act(async () => {
    formulario.dispatchEvent(
      new window.Event('submit', {
        bubbles: true,
        cancelable: true,
      }),
    )
  })
}