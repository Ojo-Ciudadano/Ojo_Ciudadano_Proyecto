import { useCallback, useEffect, useRef, useState } from 'react'
import {
  mensajeErrorFotografia,
  subirFotografiaReporte,
} from '../services/fotografiasReporte.service'
import {
  validarFotografia,
  type FotografiaReporte,
} from '../types/fotografiaReporte'

const MAX_CARGAS_SIMULTANEAS = 3

export function useFotografiasReporte() {
  const [fotografias, setFotografias] = useState<FotografiaReporte[]>([])
  const [erroresSeleccion, setErroresSeleccion] = useState<string[]>([])
  const [subiendo, setSubiendo] = useState(false)

  const fotografiasRef = useRef<FotografiaReporte[]>([])
  const seleccionBloqueada = useRef(false)
  const loteActivo = useRef<symbol | null>(null)
  const incidenteAsociado = useRef<string | null>(null)
  const montado = useRef(true)

  const descartarSeleccion = useCallback(() => {
    loteActivo.current = null
    const descartadas = fotografiasRef.current
    fotografiasRef.current = []

    for (const fotografia of descartadas) {
      URL.revokeObjectURL(fotografia.urlPrevisualizacion)
    }
  }, [])

  useEffect(() => {
    montado.current = true

    return () => {
      montado.current = false
      descartarSeleccion()
    }
  }, [descartarSeleccion])

  function actualizarFotografias(nuevas: FotografiaReporte[]) {
    fotografiasRef.current = nuevas

    if (montado.current) {
      setFotografias(nuevas)
    }
  }

  function bloquearSeleccion() {
    seleccionBloqueada.current = true
  }

  function desbloquearSeleccion() {
    if (!incidenteAsociado.current && !loteActivo.current) {
      seleccionBloqueada.current = false
    }
  }

  function agregarFotografias(archivos: FileList | File[]) {
    if (!montado.current || seleccionBloqueada.current || loteActivo.current) return

    const nuevas: FotografiaReporte[] = []
    const errores: string[] = []

    for (const archivo of Array.from(archivos)) {
      const errorValidacion = validarFotografia(archivo)

      if (errorValidacion) {
        errores.push(`${archivo.name}: ${errorValidacion}`)
        continue
      }

      try {
        const fotografia: FotografiaReporte = {
          id: crypto.randomUUID(),
          archivo,
          urlPrevisualizacion: URL.createObjectURL(archivo),
          estado: 'pendiente',
          error: null,
        }

        nuevas.push(fotografia)
      } catch {
        errores.push(
          `${archivo.name}: no se pudo preparar la previsualización.`,
        )
      }
    }

    setErroresSeleccion(errores)

    actualizarFotografias([
      ...fotografiasRef.current,
      ...nuevas,
    ])
  }

  function quitarFotografia(id: string) {
    if (!montado.current || seleccionBloqueada.current || loteActivo.current) return

    const fotografia = fotografiasRef.current.find(
      (actual) => actual.id === id,
    )

    if (!fotografia) return

    URL.revokeObjectURL(fotografia.urlPrevisualizacion)

    actualizarFotografias(
      fotografiasRef.current.filter((actual) => actual.id !== id),
    )
  }

  function actualizarEstado(
    id: string,
    cambios: Partial<Pick<FotografiaReporte, 'estado' | 'error'>>,
  ) {
    actualizarFotografias(
      fotografiasRef.current.map((fotografia) =>
        fotografia.id === id
          ? { ...fotografia, ...cambios }
          : fotografia,
      ),
    )
  }

  async function subirPendientes(incidenteId: string) {
    const identificador = incidenteId.trim()

    if (!identificador) {
      throw new Error('Falta el identificador del incidente creado.')
    }

    if (!montado.current || loteActivo.current) return null

    if (
      incidenteAsociado.current &&
      incidenteAsociado.current !== identificador
    ) {
      throw new Error(
        'Las fotografías ya están asociadas a otro incidente.',
      )
    }

    incidenteAsociado.current = identificador
    seleccionBloqueada.current = true
    const lote = Symbol('subida de fotografías')
    loteActivo.current = lote
    setSubiendo(true)

    // Las fotografías confirmadas quedan fuera de los reintentos.
    const pendientes = fotografiasRef.current.filter(
      (fotografia) =>
        fotografia.estado === 'pendiente' ||
        fotografia.estado === 'fallida',
    )

    const sigueVigente = () => montado.current && loteActivo.current === lote
    let siguiente = 0

    async function procesarCola() {
      while (sigueVigente() && siguiente < pendientes.length) {
        const fotografia = pendientes[siguiente]
        siguiente += 1

        actualizarEstado(fotografia.id, {
          estado: 'subiendo',
          error: null,
        })

        try {
          await subirFotografiaReporte(
            identificador,
            fotografia.archivo,
          )

          if (!sigueVigente()) return

          actualizarEstado(fotografia.id, {
            estado: 'confirmada',
            error: null,
          })
        } catch (error: unknown) {
          if (!sigueVigente()) return

          actualizarEstado(fotografia.id, {
            estado: 'fallida',
            error: mensajeErrorFotografia(error),
          })
        }
      }
    }

    try {
      const cupos = Math.min(MAX_CARGAS_SIMULTANEAS, pendientes.length)
      await Promise.all(Array.from({ length: cupos }, procesarCola))
      if (!sigueVigente()) return null

      const actuales = fotografiasRef.current

      return {
        total: actuales.length,
        confirmadas: actuales.filter(
          (fotografia) => fotografia.estado === 'confirmada',
        ).length,
        fallidas: actuales.filter(
          (fotografia) => fotografia.estado === 'fallida',
        ).length,
      }
    } finally {
      if (sigueVigente()) {
        loteActivo.current = null
        setSubiendo(false)
      }
    }
  }

  function limpiarFotografias() {
    if (!montado.current) return

    descartarSeleccion()
    setFotografias(fotografiasRef.current)
    setErroresSeleccion([])
    setSubiendo(false)

    // Si ya existe un incidente, la selección permanece cerrada.
    seleccionBloqueada.current = incidenteAsociado.current !== null
  }

  return {
    fotografias,
    erroresSeleccion,
    subiendo,
    agregarFotografias,
    quitarFotografia,
    bloquearSeleccion,
    desbloquearSeleccion,
    subirPendientes,
    limpiarFotografias,
  }
}
