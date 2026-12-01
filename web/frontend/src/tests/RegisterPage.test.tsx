import assert from 'node:assert/strict'
import { after, afterEach, before, describe, it, mock } from 'node:test'
import { createElement } from 'react'
import { authService } from '../services/auth.service'
import { ignorarCss } from './helpers/ignorarCss'
import {
  instalarEntorno,
  restaurarEntorno,
  montar,
  desmontarTodos,
  escribir,
  enviarFormulario,
} from './helpers/entornoPruebas'

let RegisterPage: typeof import('../pages/auth/RegisterPage').RegisterPage

describe('RegisterPage - Issue #335', () => {
  before(async () => {
    instalarEntorno()
    ignorarCss()
    ;({ RegisterPage } = await import('../pages/auth/RegisterPage'))
  })

  after(restaurarEntorno)

  afterEach(async () => {
    mock.restoreAll()
    await desmontarTodos()
  })

  it('rechaza un correo inválido y no llama a la API', async () => {
    const registro = mock.method(
      authService,
      'register',
      async () => ({}) as never,
    )

    const contenedor = await montar(createElement(RegisterPage))

    await escribir(contenedor, 'register-email', 'no-es-un-correo')
    await enviarFormulario(contenedor)

    assert.ok(contenedor.querySelector('#register-email-error'))
    assert.equal(registro.mock.callCount(), 0)
  })

  it('rechaza contraseñas distintas', async () => {
    const registro = mock.method(
      authService,
      'register',
      async () => ({}) as never,
    )

    const contenedor = await montar(createElement(RegisterPage))

    await escribir(contenedor, 'register-password', '123456')
    await escribir(contenedor, 'register-confirm-password', '654321')
    await enviarFormulario(contenedor)

    assert.ok(
      contenedor.querySelector('#register-confirm-password-error'),
    )
    assert.equal(registro.mock.callCount(), 0)
  })

  it('acepta dejar el teléfono vacío y no lo envía', async () => {
    const registro = mock.method(
      authService,
      'register',
      async () => {
        throw new Error('Error simulado para detener el flujo de registro')
      },
    )

    const contenedor = await montar(createElement(RegisterPage))

    await escribir(contenedor, 'register-nombre', 'Ana')
    await escribir(contenedor, 'register-email', 'ana@example.com')
    await escribir(contenedor, 'register-password', '123456')
    await escribir(contenedor, 'register-confirm-password', '123456')

    await enviarFormulario(contenedor)

    const errores = Array.from(
      contenedor.querySelectorAll('[id$="-error"]'),
    )
      .map((elemento) => `${elemento.id}: ${elemento.textContent}`)
      .join(' | ')

    assert.equal(
      registro.mock.callCount(),
      1,
      `La API no fue llamada. Errores encontrados: ${errores || 'No se encontraron mensajes de error en el DOM'}`,
    )

    assert.deepEqual(registro.mock.calls[0].arguments[0], {
      nombre: 'Ana',
      email: 'ana@example.com',
      password: '123456',
    })

    assert.equal(
      contenedor.querySelector('#register-telefono-error'),
      null,
      'El teléfono vacío debe ser válido',
    )
  })
})