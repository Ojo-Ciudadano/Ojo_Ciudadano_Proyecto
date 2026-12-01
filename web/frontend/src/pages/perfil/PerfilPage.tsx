
import { useEffect, useState, type FormEvent } from 'react'
import { EstadoVistaMensaje } from '../../components/ui/EstadoVistaMensaje'
import { useNotification } from '../../components/notifications/NotificationProvider'
import { useAuth } from '../../contexts/AuthContext'
import type { ApiError, User } from '../../types'
import {
  usuariosService,
} from '../../services/usuarios.service'
import './PerfilPage.css'

const TELEFONO_REGEX = /^(?=(?:.*\d){7,15})\+?[0-9\s\-()]{7,20}$/

function obtenerMensajeError(
  error: unknown,
  mensajePredeterminado: string,
): string {
  const apiError = error as Partial<ApiError>
  const mensaje = apiError?.message

  if (Array.isArray(mensaje)) {
    return mensaje.filter(Boolean).join(', ') || mensajePredeterminado
  }

  if (typeof mensaje === 'string' && mensaje.trim()) {
    return mensaje
  }

  return mensajePredeterminado
}

function obtenerNombreRol(roles: string[]): string {
  if (roles.includes('ADMIN')) return 'Administrador'
  if (roles.includes('CIUDADANO')) return 'Ciudadano'
  return 'Sin rol asignado'
}

export function PerfilPage() {
  const { syncUserProfile } = useAuth()
  const { showNotification } = useNotification()

  const [perfil, setPerfil] = useState<User | null>(null)
  const [nombre, setNombre] = useState('')
  const [telefono, setTelefono] = useState('')
  const [intentoCarga, setIntentoCarga] = useState(0)
  const [cargandoPerfil, setCargandoPerfil] = useState(true)
  const [guardandoPerfil, setGuardandoPerfil] = useState(false)
  const [errorPerfil, setErrorPerfil] = useState<string | null>(null)

  const [passwordActual, setPasswordActual] = useState('')
  const [nuevaPassword, setNuevaPassword] = useState('')
  const [confirmarPassword, setConfirmarPassword] = useState('')
  const [guardandoPassword, setGuardandoPassword] = useState(false)
  const [errorPassword, setErrorPassword] = useState<string | null>(null)

  useEffect(() => {
    let activo = true

    const cargarPerfil = async () => {
      setCargandoPerfil(true)
      setErrorPerfil(null)

      try {
        const datos = await usuariosService.obtenerMiPerfil()

        if (!activo) return

        setPerfil(datos)
        setNombre(datos.nombre ?? '')
        setTelefono(datos.telefono ?? '')
      } catch (error) {
        if (!activo) return

        setErrorPerfil(
          obtenerMensajeError(
            error,
            'No se pudo cargar la información de tu perfil.',
          ),
        )
      } finally {
        if (activo) {
          setCargandoPerfil(false)
        }
      }
    }

    void cargarPerfil()

    return () => {
      activo = false
    }
  }, [intentoCarga])

  const validarPerfil = (): string | null => {
    if (!nombre.trim()) {
      return 'El nombre es obligatorio.'
    }

    if (nombre.trim().length > 120) {
      return 'El nombre no puede superar los 120 caracteres.'
    }

    const telefonoLimpio = telefono.trim()

    if (telefonoLimpio && !TELEFONO_REGEX.test(telefonoLimpio)) {
      return 'Ingresa un teléfono válido con entre 7 y 15 dígitos.'
    }

    return null
  }

  const guardarPerfil = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setErrorPerfil(null)

    const errorValidacion = validarPerfil()

    if (errorValidacion) {
      setErrorPerfil(errorValidacion)
      return
    }

    setGuardandoPerfil(true)

    try {
      const perfilActualizado = await usuariosService.actualizarMiPerfil({
        nombre: nombre.trim(),
        telefono: telefono.trim() || null,
      })

      setPerfil(perfilActualizado)
      setNombre(perfilActualizado.nombre ?? '')
      setTelefono(perfilActualizado.telefono ?? '')

      // Sincroniza los datos actualizados en AuthContext sin desmontar la app ni cerrar sesión.
      syncUserProfile(perfilActualizado)

      showNotification('Tu perfil se actualizó correctamente.', 'success')
    } catch (error) {
      const mensaje = obtenerMensajeError(
        error,
        'No se pudo actualizar tu perfil.',
      )

      setErrorPerfil(mensaje)
      showNotification(mensaje, 'error')
    } finally {
      setGuardandoPerfil(false)
    }
  }

  const cambiarPassword = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setErrorPassword(null)

    if (!passwordActual) {
      setErrorPassword('Ingresa tu contraseña actual.')
      return
    }

    if (nuevaPassword.length < 6 || nuevaPassword.length > 128) {
      setErrorPassword(
        'La nueva contraseña debe tener entre 6 y 128 caracteres.',
      )
      return
    }

    if (nuevaPassword === passwordActual) {
      setErrorPassword('La nueva contraseña debe ser distinta a la actual.')
      return
    }

    if (nuevaPassword !== confirmarPassword) {
      setErrorPassword('La nueva contraseña y su confirmación no coinciden.')
      return
    }

    setGuardandoPassword(true)

    try {
      const respuesta = await usuariosService.cambiarMiPassword({
        passwordActual,
        nuevaPassword,
      })

      setPasswordActual('')
      setNuevaPassword('')
      setConfirmarPassword('')

      showNotification(
        respuesta.message || 'Tu contraseña se cambió correctamente.',
        'success',
      )
    } catch (error) {
      const mensaje = obtenerMensajeError(
        error,
        'No se pudo cambiar la contraseña.',
      )

      setErrorPassword(mensaje)
      showNotification(mensaje, 'error')
    } finally {
      setGuardandoPassword(false)
    }
  }

  if (cargandoPerfil) {
    return (
      <section className="perfil-pagina">
        <EstadoVistaMensaje
          tipo="loading"
          mensaje="Cargando tu perfil..."
        />
      </section>
    )
  }

  if (errorPerfil && !perfil) {
    return (
      <section className="perfil-pagina">
        <EstadoVistaMensaje
          tipo="error"
          titulo="No se pudo cargar tu perfil"
          mensaje={errorPerfil}
        >
          <button
            type="button"
            className="perfil-boton perfil-boton--secundario"
            onClick={() => setIntentoCarga((actual) => actual + 1)}
          >
            Reintentar
          </button>
        </EstadoVistaMensaje>
      </section>
    )
  }

  if (!perfil) return null

  return (
    <main className="perfil-pagina" aria-labelledby="perfil-titulo">
      <header className="perfil-encabezado">
        <div className="perfil-encabezado-icono" aria-hidden="true">
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <circle cx="12" cy="8" r="4" />
            <path d="M4 21a8 8 0 0 1 16 0" />
          </svg>
        </div>

        <div>
          <h1 id="perfil-titulo">Mi perfil</h1>
          <p>Consulta y administra la información de tu cuenta.</p>
        </div>
      </header>

      <div className="perfil-contenido">
        <section
          className="perfil-tarjeta"
          aria-labelledby="perfil-datos-titulo"
        >
          <div className="perfil-tarjeta-encabezado">
            <div>
              <h2 id="perfil-datos-titulo">Información personal</h2>
              <p>Actualiza tu nombre y número de teléfono.</p>
            </div>
          </div>

          <form onSubmit={guardarPerfil} noValidate>
            <div className="perfil-campo">
              <label htmlFor="perfil-nombre">Nombre</label>
              <input
                id="perfil-nombre"
                type="text"
                value={nombre}
                onChange={(event) => {
                  setNombre(event.target.value)
                  if (errorPerfil) setErrorPerfil(null)
                }}
                maxLength={120}
                autoComplete="name"
                required
              />
            </div>

            <div className="perfil-campo">
              <label htmlFor="perfil-email">Correo electrónico</label>
              <input
                id="perfil-email"
                type="email"
                value={perfil.email}
                readOnly
                disabled
              />
              <span className="perfil-ayuda">
                El correo electrónico no se puede modificar desde esta sección.
              </span>
            </div>

            <div className="perfil-campo">
              <label htmlFor="perfil-telefono">Teléfono</label>
              <input
                id="perfil-telefono"
                type="tel"
                value={telefono}
                onChange={(event) => {
                  setTelefono(event.target.value)
                  if (errorPerfil) setErrorPerfil(null)
                }}
                autoComplete="tel"
                placeholder="Ej. +56 9 1234 5678"
              />
              <span className="perfil-ayuda">
                Campo opcional. Déjalo vacío si deseas quitar tu teléfono.
              </span>
            </div>

            <div className="perfil-campo">
              <label htmlFor="perfil-rol">Rol de la cuenta</label>
              <input
                id="perfil-rol"
                type="text"
                value={obtenerNombreRol(perfil.roles ?? [])}
                readOnly
                disabled
              />
              <span className="perfil-ayuda">
                El rol es asignado por el sistema y no se puede modificar aquí.
              </span>
            </div>

            {errorPerfil && (
              <div className="perfil-mensaje perfil-mensaje--error" role="alert">
                {errorPerfil}
              </div>
            )}

            <div className="perfil-acciones">
              <button
                type="submit"
                className="perfil-boton perfil-boton--primario"
                disabled={guardandoPerfil}
              >
                {guardandoPerfil ? 'Guardando...' : 'Guardar cambios'}
              </button>
            </div>
          </form>
        </section>

        <section
          className="perfil-tarjeta"
          aria-labelledby="perfil-password-titulo"
        >
          <div className="perfil-tarjeta-encabezado">
            <div>
              <h2 id="perfil-password-titulo">Cambiar contraseña</h2>
              <p>
                Para proteger tu cuenta, confirma tu contraseña actual antes
                de establecer una nueva.
              </p>
            </div>
          </div>

          <form onSubmit={cambiarPassword} noValidate>
            <div className="perfil-campo">
              <label htmlFor="password-actual">Contraseña actual</label>
              <input
                id="password-actual"
                type="password"
                value={passwordActual}
                onChange={(event) => {
                  setPasswordActual(event.target.value)
                  if (errorPassword) setErrorPassword(null)
                }}
                autoComplete="current-password"
                required
              />
            </div>

            <div className="perfil-campo">
              <label htmlFor="password-nueva">Nueva contraseña</label>
              <input
                id="password-nueva"
                type="password"
                value={nuevaPassword}
                onChange={(event) => {
                  setNuevaPassword(event.target.value)
                  if (errorPassword) setErrorPassword(null)
                }}
                autoComplete="new-password"
                minLength={6}
                maxLength={128}
                required
              />
              <span className="perfil-ayuda">
                Debe tener entre 6 y 128 caracteres.
              </span>
            </div>

            <div className="perfil-campo">
              <label htmlFor="password-confirmar">
                Confirmar nueva contraseña
              </label>
              <input
                id="password-confirmar"
                type="password"
                value={confirmarPassword}
                onChange={(event) => {
                  setConfirmarPassword(event.target.value)
                  if (errorPassword) setErrorPassword(null)
                }}
                autoComplete="new-password"
                required
              />
            </div>

            {errorPassword && (
              <div
                className="perfil-mensaje perfil-mensaje--error"
                role="alert"
              >
                {errorPassword}
              </div>
            )}

            <div className="perfil-acciones">
              <button
                type="submit"
                className="perfil-boton perfil-boton--primario"
                disabled={guardandoPassword}
              >
                {guardandoPassword
                  ? 'Actualizando...'
                  : 'Cambiar contraseña'}
              </button>
            </div>
          </form>
        </section>
      </div>
    </main>
  )
}
