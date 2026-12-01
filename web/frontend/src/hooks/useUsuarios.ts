import { useEffect, useRef, useState } from 'react'
import axios from 'axios'
import {
  obtenerUsuarios,
  actualizarRolUsuario,
} from '../services/usuarios.service'
import type {
  UsuarioListado,
  UsuariosPaginationMeta,
  RolUsuario,
} from '../types/usuario'

const LIMITE_USUARIOS = 10

interface UseUsuariosResult {
  usuarios: UsuarioListado[]
  meta: UsuariosPaginationMeta | null
  pagina: number
  cargando: boolean
  error: string | null
  actualizandoRolId: string | null
  mensajeRol: string | null
  errorRol: string | null
  busqueda: string
  filtroRol: RolUsuario | ''
  setBusqueda: (valor: string) => void
  setFiltroRol: (valor: RolUsuario | '') => void
  cambiarRol: (
    usuarioId: string,
    nuevoRol: RolUsuario,
  ) => Promise<boolean>
  siguientePagina: () => void
  paginaAnterior: () => void
  reintentar: () => void
}

export function useUsuarios(): UseUsuariosResult {
  const [usuariosTotales, setUsuariosTotales] =
    useState<UsuarioListado[]>([])

  const [usuarios, setUsuarios] = useState<UsuarioListado[]>([])
  const [meta, setMeta] = useState<UsuariosPaginationMeta | null>(null)

  const [pagina, setPagina] = useState(1)
  const [busqueda, setBusquedaEstado] = useState('')
  const [filtroRol, setFiltroRolEstado] = useState<RolUsuario | ''>('')

  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [intento, setIntento] = useState(0)

  const [actualizandoRolId, setActualizandoRolId] =
    useState<string | null>(null)
  const [mensajeRol, setMensajeRol] = useState<string | null>(null)
  const [errorRol, setErrorRol] = useState<string | null>(null)

  const actualizandoRef = useRef<string | null>(null)

  // Cargar todos los usuarios, respetando la paginación del backend.
  useEffect(() => {
    const controller = new AbortController()
    let vigente = true

    async function cargarUsuarios() {
      setCargando(true)
      setError(null)

      try {
        const primeraPagina = await obtenerUsuarios(
          1,
          LIMITE_USUARIOS,
          controller.signal,
        )

        let todos = [...primeraPagina.data]

        // Recuperar el resto de las páginas del backend.
        for (
          let paginaBackend = 2;
          paginaBackend <= primeraPagina.meta.totalPages;
          paginaBackend++
        ) {
          const resultado = await obtenerUsuarios(
            paginaBackend,
            LIMITE_USUARIOS,
            controller.signal,
          )

          todos = [...todos, ...resultado.data]
        }

        if (!vigente || controller.signal.aborted) return

        setUsuariosTotales(todos)
      } catch (err: unknown) {
        if (
          !vigente ||
          controller.signal.aborted ||
          axios.isCancel(err)
        ) {
          return
        }

        setUsuariosTotales([])
        setUsuarios([])
        setMeta(null)

        let mensaje = 'No fue posible cargar los usuarios.'

        if (err instanceof Error && err.message) {
          mensaje = err.message
        } else if (
          typeof err === 'object' &&
          err !== null &&
          'message' in err &&
          typeof err.message === 'string'
        ) {
          mensaje = err.message
        }

        setError(mensaje)
      } finally {
        if (vigente && !controller.signal.aborted) {
          setCargando(false)
        }
      }
    }

    void cargarUsuarios()

    return () => {
      vigente = false
      controller.abort()
    }
  }, [intento])

  // Aplicar búsqueda y filtro de rol localmente.
  useEffect(() => {
    const texto = busqueda.trim().toLowerCase()

    const filtrados = usuariosTotales.filter((usuario) => {
      const coincideBusqueda =
        !texto ||
        usuario.nombre.toLowerCase().includes(texto) ||
        usuario.email.toLowerCase().includes(texto)

      const coincideRol =
        !filtroRol || usuario.roles.includes(filtroRol)

      return coincideBusqueda && coincideRol
    })

    const total = filtrados.length
    const totalPages = Math.ceil(total / LIMITE_USUARIOS)

    // Evitar quedar en una página que ya no existe.
    const paginaValida =
      totalPages === 0 ? 1 : Math.min(pagina, totalPages)

    if (paginaValida !== pagina) {
      setPagina(paginaValida)
      return
    }

    const inicio = (pagina - 1) * LIMITE_USUARIOS
    const paginados = filtrados.slice(
      inicio,
      inicio + LIMITE_USUARIOS,
    )

    setUsuarios(paginados)

    setMeta({
      page: pagina,
      limit: LIMITE_USUARIOS,
      total,
      totalPages,
    })
  }, [usuariosTotales, busqueda, filtroRol, pagina])

  function setBusqueda(valor: string) {
    setBusquedaEstado(valor)
    setPagina(1)
    setMensajeRol(null)
    setErrorRol(null)
  }

  function setFiltroRol(valor: RolUsuario | '') {
    setFiltroRolEstado(valor)
    setPagina(1)
    setMensajeRol(null)
    setErrorRol(null)
  }

  async function cambiarRol(
    usuarioId: string,
    nuevoRol: RolUsuario,
  ): Promise<boolean> {
    if (actualizandoRef.current !== null || cargando) {
      return false
    }

    const usuario = usuarios.find(
      (item) => item.id === usuarioId,
    )

    if (!usuario) return false

    if (
      usuario.roles.length === 1 &&
      usuario.roles[0] === nuevoRol
    ) {
      return false
    }

    actualizandoRef.current = usuarioId
    setActualizandoRolId(usuarioId)
    setMensajeRol(null)
    setErrorRol(null)

    try {
      const resultado = await actualizarRolUsuario(
        usuarioId,
        nuevoRol,
      )

      // Actualizar el listado completo tras la confirmación.
      setUsuariosTotales((actuales) =>
        actuales.map((item) =>
          item.id === resultado.id
            ? { ...item, roles: resultado.roles }
            : item,
        ),
      )

      setMensajeRol(
        `El rol de ${usuario.nombre} se actualizó correctamente.`,
      )

      return true
    } catch (err: unknown) {
      let mensaje = 'No fue posible actualizar el rol del usuario.'
      let statusCode: number | undefined

      if (axios.isAxiosError(err)) {
        statusCode = err.response?.status
      } else if (
        typeof err === 'object' &&
        err !== null &&
        'statusCode' in err &&
        typeof err.statusCode === 'number'
      ) {
        statusCode = err.statusCode
      }

      if (statusCode === 403) {
        mensaje = 'No tienes permisos para cambiar este rol.'
      } else if (statusCode === 404) {
        mensaje = 'El usuario ya no existe.'
      } else if (statusCode === 400) {
        mensaje = 'El rol solicitado no es válido.'
      } else if (
        typeof err === 'object' &&
        err !== null &&
        'message' in err &&
        typeof err.message === 'string' &&
        err.message.trim()
      ) {
        mensaje = err.message
      }

      setErrorRol(mensaje)
      return false
    } finally {
      actualizandoRef.current = null
      setActualizandoRolId(null)
    }
  }

  function siguientePagina() {
    if (
      cargando ||
      actualizandoRef.current !== null ||
      !meta ||
      pagina >= meta.totalPages
    ) {
      return
    }

    setMensajeRol(null)
    setErrorRol(null)
    setPagina((actual) => actual + 1)
  }

  function paginaAnterior() {
    if (
      cargando ||
      actualizandoRef.current !== null ||
      pagina <= 1
    ) {
      return
    }

    setMensajeRol(null)
    setErrorRol(null)
    setPagina((actual) => actual - 1)
  }

  function reintentar() {
    if (actualizandoRef.current !== null) return

    setIntento((actual) => actual + 1)
  }

  return {
    usuarios,
    meta,
    pagina,
    cargando,
    error,
    actualizandoRolId,
    mensajeRol,
    errorRol,
    busqueda,
    filtroRol,
    setBusqueda,
    setFiltroRol,
    cambiarRol,
    siguientePagina,
    paginaAnterior,
    reintentar,
  }
}