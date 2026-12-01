
import assert from 'node:assert/strict'
import { after, afterEach, before, describe, it, mock } from 'node:test'
import { createElement } from 'react'
import { usuariosService } from '../services/usuarios.service'
import type { User } from '../types'
import { ignorarCss } from './helpers/ignorarCss'
import {
  instalarEntorno,
  restaurarEntorno,
  montar,
  desmontarTodos,
  escribir,
  enviarFormulario,
} from './helpers/entornoPruebas'

let PerfilPage: typeof import('../pages/perfil/PerfilPage').PerfilPage

const perfilBase = {
  id: 'usuario-a',
  nombre: 'Ana Pérez',
  email: 'a@ejemplo.cl',
  telefono: '+56 9 1234 5678',
  roles: ['CIUDADANO'],
} as User

describe('PerfilPage - Issue #335', () => {
  before(async () => {
    instalarEntorno()
    ignorarCss()
    ;({ PerfilPage } = await import('../pages/perfil/PerfilPage'))
  })

  after(restaurarEntorno)

  afterEach(async () => {
    mock.restoreAll()
    await desmontarTodos()
  })

  it('muestra el nombre y teléfono actualizados al guardar y conserva el rol', async () => {
    mock.method(
      usuariosService,
      'obtenerMiPerfil',
      async () => perfilBase,
    )

    const actualizar = mock.method(
      usuariosService,
      'actualizarMiPerfil',
      async () => ({
        ...perfilBase,
        nombre: 'Ana Nueva',
        telefono: '+56 9 1111 2222',
      }),
    )

    const contenedor = await montar(createElement(PerfilPage))

    await escribir(contenedor, 'perfil-nombre', 'Ana Nueva')
    await escribir(contenedor, 'perfil-telefono', '+56 9 1111 2222')
    await enviarFormulario(contenedor, 0)

    assert.deepEqual(actualizar.mock.calls[0].arguments[0], {
      nombre: 'Ana Nueva',
      telefono: '+56 9 1111 2222',
    })

    assert.equal(
      contenedor.querySelector<HTMLInputElement>('#perfil-nombre')?.value,
      'Ana Nueva',
    )
    assert.equal(
      contenedor.querySelector<HTMLInputElement>('#perfil-telefono')?.value,
      '+56 9 1111 2222',
    )
    assert.equal(
      contenedor.querySelector<HTMLInputElement>('#perfil-rol')?.value,
      'Ciudadano',
    )
  })

  it('cambia la contraseña con éxito y limpia los campos', async () => {
    mock.method(
      usuariosService,
      'obtenerMiPerfil',
      async () => perfilBase,
    )

    const cambiar = mock.method(
      usuariosService,
      'cambiarMiPassword',
      async () => ({
        message: 'Tu contraseña se cambió correctamente.',
      }),
    )

    const contenedor = await montar(createElement(PerfilPage))

    await escribir(contenedor, 'password-actual', 'ClaveActual1')
    await escribir(contenedor, 'password-nueva', 'ClaveNueva1')
    await escribir(contenedor, 'password-confirmar', 'ClaveNueva1')
    await enviarFormulario(contenedor, 1)

    assert.deepEqual(cambiar.mock.calls[0].arguments[0], {
      passwordActual: 'ClaveActual1',
      nuevaPassword: 'ClaveNueva1',
    })

    assert.equal(
      contenedor.querySelector<HTMLInputElement>('#password-actual')?.value,
      '',
    )
    assert.equal(
      contenedor.querySelector<HTMLInputElement>('#password-nueva')?.value,
      '',
    )
    assert.equal(
      contenedor.querySelector<HTMLInputElement>('#password-confirmar')?.value,
      '',
    )
    assert.equal(
      contenedor.querySelector('[role="alert"]'),
      null,
    )
  })

  it('muestra el mensaje de error si la clave actual es incorrecta', async () => {
    mock.method(
      usuariosService,
      'obtenerMiPerfil',
      async () => perfilBase,
    )

    mock.method(
      usuariosService,
      'cambiarMiPassword',
      async () => {
        throw {
          statusCode: 401,
          message: 'La contraseña actual es incorrecta.',
        }
      },
    )

    const contenedor = await montar(createElement(PerfilPage))

    await escribir(contenedor, 'password-actual', 'ClaveErronea1')
    await escribir(contenedor, 'password-nueva', 'ClaveNueva1')
    await escribir(contenedor, 'password-confirmar', 'ClaveNueva1')
    await enviarFormulario(contenedor, 1)

    assert.ok(
      Array.from(contenedor.querySelectorAll('[role="alert"]'))
        .some((alerta) =>
          alerta.textContent?.includes(
            'La contraseña actual es incorrecta.',
          ),
        ),
    )
  })
})
