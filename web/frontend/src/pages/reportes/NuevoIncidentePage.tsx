import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { REGIONES_COMUNAS } from '../../config/regionesComunas'
import { useAuth } from '../../contexts/AuthContext'
import { useCategoriasReporte } from '../../hooks/useCategoriasReporte'
import { useFotografiasReporte } from '../../hooks/useFotografiasReporte'
import { useUbicacionReporte } from '../../hooks/useUbicacionReporte'
import { crearIncidente } from '../../services/nuevoIncidente.service'
import {
  geocodificarDireccion,
  geocodificarInversa,
  resolverComunaAraucania,
} from '../../services/geocodificacion.service'
import {
  sonCoordenadasValidas,
  type CoordenadasReporte,
  type IncidenteCreado,
} from '../../types/nuevoIncidente'
import { FotografiasReporte } from './FotografiasReporte'
import { MapaUbicacionManual } from './MapaUbicacionManual'
import { esPuntoManualValido } from './ubicacionManual'
import './NuevoIncidentePage.css'

type ModoUbicacion = 'gps' | 'manual'

const REGION_REPORTE = 'La Araucanía'

const COMUNAS_DISPONIBLES =
  REGIONES_COMUNAS.find((region) => region.nombre === REGION_REPORTE)?.comunas ?? []

const TIEMPO_ESPERA_GEOCODIFICACION_MS = 1000

function mensajeErrorEnvio(error: unknown): string {
  const codigo =
    typeof error === 'object' && error !== null && 'statusCode' in error
      ? Number(error.statusCode)
      : undefined

  switch (codigo) {
    case 400: {
      const detalle =
        typeof error === 'object' &&
        error !== null &&
        'message' in error &&
        typeof error.message === 'string'
          ? error.message.trim()
          : ''
      if (
        detalle &&
        detalle.length <= 500 &&
        !/[\r\n]|^(?:\w*Error\s*:|Error interno|Ocurrió un error inesperado)/i.test(detalle)
      ) {
        return detalle
      }
      return 'El servidor rechazó los datos. Revisa los campos obligatorios, la categoría y la ubicación.'
    }
    case 401:
      return 'Tu sesión no es válida. Inicia sesión nuevamente.'
    case 403:
      return 'No tienes permisos para crear este reporte.'
    case 404:
      return 'La categoría seleccionada ya no está disponible. Vuelve a consultar las categorías.'
    default:
      return 'No se pudo confirmar la creación del reporte. Conservamos los datos ingresados. Antes de reintentar, comprueba si el reporte ya se creó para evitar duplicarlo.'
  }
}

function mensajeErrorGeocodificacion(error: unknown): string {
  if (error instanceof Error && error.message.trim()) {
    return error.message
  }
  return 'No se pudo obtener la ubicación de la dirección ingresada. Inténtalo nuevamente.'
}

export function NuevoIncidentePage() {
  const { user } = useAuth()

  const {
    categorias,
    cargando: cargandoCategorias,
    error: errorCategorias,
    reintentar: reintentarCategorias,
  } = useCategoriasReporte()

  const {
    coordenadas: coordenadasGps,
    obteniendo: obteniendoUbicacion,
    error: errorUbicacion,
    solicitarUbicacion,
    cancelarUbicacion,
  } = useUbicacionReporte()

  const {
    fotografias,
    erroresSeleccion,
    subiendo,
    agregarFotografias,
    quitarFotografia,
    bloquearSeleccion,
    desbloquearSeleccion,
    subirPendientes,
    limpiarFotografias,
  } = useFotografiasReporte()

  const [titulo, setTitulo] = useState('')
  const [descripcion, setDescripcion] = useState('')
  const [categoriaId, setCategoriaId] = useState('')

  const [modoUbicacion, setModoUbicacion] = useState<ModoUbicacion>('manual')
  const esManual = modoUbicacion === 'manual'

  const [coordenadasManuales, setCoordenadasManuales] = useState<CoordenadasReporte | null>(null)
  const [origenCoordenadasManuales, setOrigenCoordenadasManuales] = useState<'geocodificacion' | 'mapa' | null>(null)
  const esSeleccionMapa = origenCoordenadasManuales === 'mapa'
  const [geocodificandoDireccion, setGeocodificandoDireccion] = useState(false)
  const [errorGeocodificacion, setErrorGeocodificacion] = useState<string | null>(null)
  const [ultimaDireccionGeocodificada, setUltimaDireccionGeocodificada] = useState('')

  const [geocodificandoInversa, setGeocodificandoInversa] = useState(false)
  const [errorGeocodificacionInversa, setErrorGeocodificacionInversa] = useState<string | null>(null)
  const coordenadasGpsProcesadas = useRef<string | null>(null)

  const [ubicacionDescriptiva, setUbicacionDescriptiva] = useState({
    direccionReferencia: '',
    comuna: '',
    sector: '',
  })

  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [creado, setCreado] = useState<IncidenteCreado | null>(null)

  // null indica que el flujo de fotografías sigue pendiente.
  const [totalFotografiasConfirmadas, setTotalFotografiasConfirmadas] = useState<number | null>(null)
  const [totalSinConfirmar, setTotalSinConfirmar] = useState(0)

  const bloqueoEnvio = useRef(false)

  const categoriaValida = categorias.some((categoria) => categoria.id === categoriaId)
  const comunaSeleccionada = ubicacionDescriptiva.comuna
  const comunaValida = COMUNAS_DISPONIBLES.includes(comunaSeleccionada)

  const coordenadas = esManual ? coordenadasManuales : coordenadasGps
  const gpsPendiente = !esManual && (obteniendoUbicacion || geocodificandoInversa)
  const manualPendiente = esManual && geocodificandoDireccion
  const permiteComunaManualGps =
    !esManual &&
    Boolean(coordenadasGps) &&
    !geocodificandoInversa &&
    Boolean(errorGeocodificacionInversa)

  const ubicacionValida = esManual
    ? comunaValida &&
      esPuntoManualValido(coordenadasManuales) &&
      !geocodificandoDireccion &&
      !errorGeocodificacion
    : comunaValida && sonCoordenadasValidas(coordenadasGps) && !geocodificandoInversa

  const formularioCompleto =
    Boolean(titulo.trim()) &&
    Boolean(descripcion.trim()) &&
    Boolean(user?.id) &&
    categoriaValida &&
    comunaValida &&
    Boolean(ubicacionDescriptiva.direccionReferencia.trim()) &&
    Boolean(ubicacionDescriptiva.sector.trim()) &&
    ubicacionValida

  const ocupado = enviando || subiendo

  const hayFallidas = fotografias.some((fotografia) => fotografia.estado === 'fallida')
  const hayPendientes = fotografias.some(
    (fotografia) => fotografia.estado === 'pendiente' || fotografia.estado === 'subiendo',
  )

  function limpiarUbicacionManual() {
    setCoordenadasManuales(null)
    setOrigenCoordenadasManuales(null)
    setErrorGeocodificacion(null)
    setUltimaDireccionGeocodificada('')
    setGeocodificandoDireccion(false)
  }

  function manejarSeleccionMapa(punto: CoordenadasReporte) {
    if (!esManual || ocupado) return
    setCoordenadasManuales(punto)
    setOrigenCoordenadasManuales('mapa')
    setErrorGeocodificacion(null)
    setGeocodificandoDireccion(false)
    setUltimaDireccionGeocodificada(
      `${ubicacionDescriptiva.comuna.trim()}|${ubicacionDescriptiva.direccionReferencia.trim()}`,
    )
  }

  function limpiarUbicacionGps() {
    cancelarUbicacion()
    setErrorGeocodificacionInversa(null)
    setGeocodificandoInversa(false)
    coordenadasGpsProcesadas.current = null
  }

  function cambiarModoUbicacion(nuevoModo: ModoUbicacion) {
    if (ocupado || creado || nuevoModo === modoUbicacion) return

    setModoUbicacion(nuevoModo)
    setError(null)

    if (nuevoModo === 'gps') {
      limpiarUbicacionManual()
      setUbicacionDescriptiva((actual) => ({
        ...actual,
        comuna: '',
      }))
      solicitarUbicacion()
      return
    }

    limpiarUbicacionGps()
    setUbicacionDescriptiva((actual) => ({
      ...actual,
      comuna: '',
    }))
  }

  useEffect(() => {
    if (!esManual) return
    if (esSeleccionMapa) return

    const direccion = ubicacionDescriptiva.direccionReferencia.trim()
    const comuna = ubicacionDescriptiva.comuna.trim()

    if (!direccion || !comuna || !COMUNAS_DISPONIBLES.includes(comuna)) {
      setCoordenadasManuales(null)
      setOrigenCoordenadasManuales(null)
      setErrorGeocodificacion(null)
      setUltimaDireccionGeocodificada('')
      setGeocodificandoDireccion(false)
      return
    }

    const clave = `${comuna}|${direccion}`
    if (clave === ultimaDireccionGeocodificada) return

    const controller = new AbortController()
    const temporizador = window.setTimeout(async () => {
      setGeocodificandoDireccion(true)
      setErrorGeocodificacion(null)

      try {
        const resultado = await geocodificarDireccion(direccion, comuna, controller.signal)
        if (controller.signal.aborted) return

        if (!esPuntoManualValido(resultado.coordenadas)) {
          setGeocodificandoDireccion(false)
          setCoordenadasManuales(null)
          setOrigenCoordenadasManuales(null)
          setErrorGeocodificacion(
            'La dirección se encontró fuera de los límites admitidos para La Araucanía. Revisa la dirección o selecciona el punto en el mapa.',
          )
          return
        }

        setGeocodificandoDireccion(false)
        setCoordenadasManuales(resultado.coordenadas)
        setOrigenCoordenadasManuales('geocodificacion')
        setUltimaDireccionGeocodificada(clave)
      } catch (fallo: unknown) {
        if (controller.signal.aborted) return
        setGeocodificandoDireccion(false)
        setCoordenadasManuales(null)
        setOrigenCoordenadasManuales(null)
        setErrorGeocodificacion(mensajeErrorGeocodificacion(fallo))
      }
    }, TIEMPO_ESPERA_GEOCODIFICACION_MS)

    return () => {
      controller.abort()
      window.clearTimeout(temporizador)
    }
  }, [
    esManual,
    esSeleccionMapa,
    ubicacionDescriptiva.direccionReferencia,
    ubicacionDescriptiva.comuna,
    ultimaDireccionGeocodificada,
  ])

  useEffect(() => {
    if (esManual || !coordenadasGps || !sonCoordenadasValidas(coordenadasGps)) return

    const coordenadasGpsActuales = coordenadasGps
    const clave = `${coordenadasGpsActuales.latitud},${coordenadasGpsActuales.longitud}`
    if (coordenadasGpsProcesadas.current === clave) return

    const controller = new AbortController()

    async function resolverGps() {
      setGeocodificandoInversa(true)
      setErrorGeocodificacionInversa(null)

      try {
        const resultado = await geocodificarInversa(coordenadasGpsActuales, controller.signal)
        if (controller.signal.aborted) return

        const comuna = resolverComunaAraucania(resultado.comuna)
        if (!comuna) {
          setErrorGeocodificacionInversa(
            'No se pudo identificar una comuna válida de La Araucanía para tu ubicación actual. Reintenta obtener la ubicación o usa el modo manual.',
          )
          return
        }

        coordenadasGpsProcesadas.current = clave
        setUbicacionDescriptiva((actual) => ({
          ...actual,
          comuna,
        }))
      } catch (fallo: unknown) {
        if (controller.signal.aborted) return
        setErrorGeocodificacionInversa(mensajeErrorGeocodificacion(fallo))
      } finally {
        if (!controller.signal.aborted) {
          setGeocodificandoInversa(false)
        }
      }
    }

    void resolverGps()

    return () => controller.abort()
  }, [esManual, coordenadasGps])

  const puedeEnviar =
    formularioCompleto &&
    !ocupado &&
    !gpsPendiente &&
    !manualPendiente &&
    !cargandoCategorias &&
    !errorCategorias &&
    creado === null

  async function completarFotografias(incidenteId: string) {
    try {
      const resultado = await subirPendientes(incidenteId)
      if (!resultado) return

      if (resultado.fallidas === 0 && resultado.confirmadas === resultado.total) {
        setTotalFotografiasConfirmadas(resultado.confirmadas)
        setTotalSinConfirmar(0)
        limpiarFotografias()
      }
    } catch {
      setError(
        'El incidente ya está creado, pero no se pudo completar la subida de fotografías. Conservamos los archivos pendientes.',
      )
    }
  }

  async function manejarEnvio(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (bloqueoEnvio.current || creado) return

    setError(null)

    if (!user?.id || !user.roles.includes('CIUDADANO')) {
      setError('Se requiere una sesión de Ciudadano válida para crear el reporte.')
      return
    }

    if (esManual) {
      if (!COMUNAS_DISPONIBLES.includes(comunaSeleccionada)) {
        setError('Selecciona una comuna válida de La Araucanía.')
        return
      }
      if (geocodificandoDireccion) {
        setError('Espera a que se obtenga la ubicación de la dirección ingresada.')
        return
      }
      if (errorGeocodificacion) {
        setError(errorGeocodificacion)
        return
      }
      if (!esPuntoManualValido(coordenadasManuales)) {
        setError('Ingresa una dirección válida para obtener las coordenadas del reporte.')
        return
      }
    } else {
      if (geocodificandoInversa || obteniendoUbicacion) {
        setError('Espera a que se obtenga tu ubicación actual.')
        return
      }
      if (!COMUNAS_DISPONIBLES.includes(comunaSeleccionada)) {
        setError(
          errorGeocodificacionInversa ||
            'No se pudo determinar una comuna válida para tu ubicación actual. Selecciónala manualmente o cambia al modo manual.',
        )
        return
      }
      if (!sonCoordenadasValidas(coordenadasGps)) {
        setError('Obtén una ubicación GPS válida antes de enviar.')
        return
      }
    }

    if (
      !formularioCompleto ||
      !coordenadas ||
      cargandoCategorias ||
      errorCategorias
    ) {
      setError('Completa todos los campos obligatorios y verifica la ubicación antes de enviar.')
      return
    }

    bloqueoEnvio.current = true
    bloquearSeleccion()
    setEnviando(true)

    try {
      let incidente: IncidenteCreado
      try {
        incidente = await crearIncidente({
          titulo,
          descripcion,
          categoriaId,
          usuarioReportaId: user.id,
          ubicacion: {
            ...ubicacionDescriptiva,
            comuna: comunaSeleccionada,
            region: REGION_REPORTE,
            latitud: coordenadas.latitud,
            longitud: coordenadas.longitud,
          },
        })
      } catch (fallo: unknown) {
        setError(mensajeErrorEnvio(fallo))
        desbloquearSeleccion()
        return
      }

      setCreado(incidente)
      await completarFotografias(incidente.id)
    } finally {
      bloqueoEnvio.current = false
      setEnviando(false)
    }
  }

  async function reintentarFotografias() {
    if (bloqueoEnvio.current || ocupado || !creado || totalFotografiasConfirmadas !== null) return

    bloqueoEnvio.current = true
    setEnviando(true)
    setError(null)

    try {
      await completarFotografias(creado.id)
    } finally {
      bloqueoEnvio.current = false
      setEnviando(false)
    }
  }

  function continuarSinFotografiasFallidas() {
    if (
      bloqueoEnvio.current ||
      ocupado ||
      !creado ||
      totalFotografiasConfirmadas !== null ||
      !hayFallidas ||
      hayPendientes
    ) {
      return
    }

    const confirmadas = fotografias.filter((fotografia) => fotografia.estado === 'confirmada').length
    const sinConfirmar = fotografias.filter((fotografia) => fotografia.estado === 'fallida').length

    setTotalFotografiasConfirmadas(confirmadas)
    setTotalSinConfirmar(sinConfirmar)
    setError(null)
    limpiarFotografias()
  }

  const coordenadasMapa = esManual ? coordenadasManuales : coordenadasGps

  return (
    <section className="nuevo-reporte-pagina" aria-labelledby="nuevo-reporte-titulo">
      {!ocupado && (
        <Link className="nuevo-reporte-volver" to="/">
          ← Volver al inicio
        </Link>
      )}

      <header className="nuevo-reporte-encabezado">
        <h1 id="nuevo-reporte-titulo">Nuevo reporte</h1>
        <p>
          Reporta un incidente de la Región de La Araucanía. Los datos del incidente y su
          ubicación son obligatorios. Las fotografías son opcionales.
        </p>
      </header>

      {creado ? (
        <div className="nuevo-reporte-formulario" aria-busy={ocupado}>
          <div className="nuevo-reporte-exito" role="status" data-incidente-creado-id={creado.id}>
            <h2>Reporte creado correctamente</h2>
            <p>{titulo.trim()}</p>
            <p>
              Identificador: <strong>{creado.id}</strong>
            </p>

            {totalFotografiasConfirmadas !== null ? (
              <>
                <p>
                  {totalFotografiasConfirmadas > 0
                    ? `Se confirmó la subida de ${totalFotografiasConfirmadas} ${
                        totalFotografiasConfirmadas === 1 ? 'fotografía' : 'fotografías'
                      }.`
                    : totalSinConfirmar > 0
                      ? 'El reporte se conserva. No se confirmó ninguna fotografía.'
                      : 'El reporte se creó sin fotografías.'}
                </p>

                {totalSinConfirmar > 0 && (
                  <p>
                    Finalizaste sin reenviar{' '}
                    {totalSinConfirmar === 1
                      ? '1 fotografía no confirmada'
                      : `${totalSinConfirmar} fotografías no confirmadas`}
                    . Los archivos locales se liberaron. Las evidencias que ya estuvieran guardadas se conservan.
                  </p>
                )}
              </>
            ) : (
              <p>
                {ocupado
                  ? 'El incidente está guardado. Estamos gestionando sus fotografías.'
                  : 'El incidente está guardado. Quedan fotografías sin confirmar.'}
              </p>
            )}
          </div>

          {error && (
            <p className="nuevo-reporte-error" role="alert">
              {error}
            </p>
          )}

          {totalFotografiasConfirmadas === null && (
            <FotografiasReporte
              fotografias={fotografias}
              erroresSeleccion={erroresSeleccion}
              bloqueado={ocupado}
              incidenteCreado
              subiendo={subiendo}
              alSeleccionar={agregarFotografias}
              alQuitar={quitarFotografia}
              alReintentar={() => {
                void reintentarFotografias()
              }}
            />
          )}

          {!ocupado && (
            <>
              {totalFotografiasConfirmadas === null && (
                <>
                  {hayFallidas && !hayPendientes && (
                    <div>
                      <p>
                        Puedes finalizar sin reenviar las fotografías no confirmadas. El incidente y
                        las evidencias guardadas se conservarán. Los archivos locales se liberarán y
                        ya no podrás reintentarlos desde este formulario.
                      </p>

                      <button type="button" onClick={continuarSinFotografiasFallidas}>
                        Continuar sin las fotografías fallidas
                      </button>
                    </div>
                  )}

                  <p>
                    Si sales de esta página o la recargas, los archivos pendientes dejarán de estar
                    disponibles para reintentar. El incidente creado se conservará.
                  </p>
                </>
              )}

              <Link to="/">Volver al inicio</Link>
            </>
          )}
        </div>
      ) : (
        <form className="nuevo-reporte-formulario" onSubmit={manejarEnvio} aria-busy={ocupado}>
          {error && (
            <p className="nuevo-reporte-error" role="alert">
              {error}
            </p>
          )}

          <fieldset disabled={ocupado}>
            <legend>Datos del incidente</legend>

            <div className="nuevo-reporte-campo">
              <label htmlFor="reporte-titulo">Título</label>
              <input
                id="reporte-titulo"
                value={titulo}
                onChange={(event) => setTitulo(event.target.value)}
                required
              />
            </div>

            <div className="nuevo-reporte-campo">
              <label htmlFor="reporte-categoria">Categoría</label>

              {cargandoCategorias && <p role="status">Cargando categorías…</p>}

              {errorCategorias && (
                <p className="nuevo-reporte-error" role="alert">
                  {errorCategorias}
                </p>
              )}

              <select
                id="reporte-categoria"
                value={categoriaValida ? categoriaId : ''}
                onChange={(event) => setCategoriaId(event.target.value)}
                disabled={cargandoCategorias || Boolean(errorCategorias) || categorias.length === 0}
                required
              >
                <option value="">Selecciona una categoría</option>
                {categorias.map((categoria) => (
                  <option key={categoria.id} value={categoria.id}>
                    {categoria.nombre}
                  </option>
                ))}
              </select>

              {!cargandoCategorias && !errorCategorias && categorias.length === 0 && (
                <p role="status">No hay categorías disponibles para crear reportes.</p>
              )}

              {(errorCategorias || (!cargandoCategorias && categorias.length === 0)) && (
                <button type="button" onClick={reintentarCategorias} disabled={cargandoCategorias}>
                  Volver a consultar categorías
                </button>
              )}
            </div>

            <div className="nuevo-reporte-campo">
              <label htmlFor="reporte-descripcion">Descripción</label>
              <textarea
                id="reporte-descripcion"
                rows={5}
                value={descripcion}
                onChange={(event) => setDescripcion(event.target.value)}
                required
              />
            </div>
          </fieldset>

          <fieldset disabled={ocupado}>
            <legend>Ubicación del incidente</legend>

            <div className="nuevo-reporte-modos" role="radiogroup" aria-label="Modo de ubicación">
              <label>
                <input
                  type="radio"
                  name="modoUbicacion"
                  value="manual"
                  checked={modoUbicacion === 'manual'}
                  onChange={() => cambiarModoUbicacion('manual')}
                />
                Ingresar manualmente
              </label>
              <label>
                <input
                  type="radio"
                  name="modoUbicacion"
                  value="gps"
                  checked={modoUbicacion === 'gps'}
                  onChange={() => cambiarModoUbicacion('gps')}
                />
                Usar mi ubicación actual
              </label>
            </div>

            {modoUbicacion === 'gps' ? (
              <>
                {obteniendoUbicacion && <p role="status">Obteniendo ubicación…</p>}
                {geocodificandoInversa && <p role="status">Identificando comuna y referencia…</p>}

                <button
                  type="button"
                  onClick={() => {
                    setError(null)
                    setErrorGeocodificacionInversa(null)
                    coordenadasGpsProcesadas.current = null
                    solicitarUbicacion()
                  }}
                  disabled={obteniendoUbicacion || geocodificandoInversa}
                >
                  {coordenadasGps
                    ? 'Actualizar mi ubicación'
                    : errorUbicacion || errorGeocodificacionInversa
                      ? 'Reintentar ubicación'
                      : 'Obtener mi ubicación'}
                </button>

                {errorUbicacion && (
                  <p className="nuevo-reporte-error" role="alert">
                    {errorUbicacion}
                  </p>
                )}

                {errorGeocodificacionInversa && (
                  <p className="nuevo-reporte-error" role="alert">
                    {errorGeocodificacionInversa}
                  </p>
                )}

                {coordenadasGps && (
                  <div className="nuevo-reporte-coordenadas" role="status">
                    <p>Latitud: {coordenadasGps.latitud}</p>
                    <p>Longitud: {coordenadasGps.longitud}</p>
                    <p>
                      La región y comuna se completan automáticamente desde tu ubicación GPS. Verifica
                      la dirección o punto de referencia y el sector.
                    </p>
                  </div>
                )}
              </>
            ) : (
              <>
                {geocodificandoDireccion && <p role="status">Buscando la dirección en el mapa…</p>}
                {errorGeocodificacion && (
                  <p className="nuevo-reporte-error" role="alert">
                    {errorGeocodificacion}
                  </p>
                )}
              </>
            )}

            <div className="nuevo-reporte-ubicacion">
              <div className="nuevo-reporte-campo">
                <label htmlFor="reporte-region">Región</label>
                <input id="reporte-region" value={REGION_REPORTE} readOnly disabled={!esManual} />
              </div>

              <div className="nuevo-reporte-campo">
                <label htmlFor="reporte-comuna">Comuna</label>
                <select
                  id="reporte-comuna"
                  value={comunaSeleccionada}
                  disabled={!esManual && !permiteComunaManualGps}
                  onChange={(event) => {
                    const comuna = event.target.value
                    setUbicacionDescriptiva((actual) => ({ ...actual, comuna }))
                    if (esManual && origenCoordenadasManuales !== 'mapa') {
                      setCoordenadasManuales(null)
                      setOrigenCoordenadasManuales(null)
                      setErrorGeocodificacion(null)
                      setUltimaDireccionGeocodificada('')
                    } else if (!esManual && COMUNAS_DISPONIBLES.includes(comuna)) {
                      setErrorGeocodificacionInversa(null)
                    }
                  }}
                  required
                >
                  <option value="">Selecciona una comuna</option>
                  {COMUNAS_DISPONIBLES.map((comuna) => (
                    <option key={comuna} value={comuna}>
                      {comuna}
                    </option>
                  ))}
                </select>
                {!esManual && (
                  <p>
                    {permiteComunaManualGps
                      ? 'No se pudo detectar tu comuna automáticamente. Selecciónala manualmente para continuar.'
                      : 'La comuna se completa automáticamente cuando usas tu ubicación actual.'}
                  </p>
                )}
              </div>

              <div className="nuevo-reporte-campo">
                <label htmlFor="reporte-direccion">Dirección o punto de referencia</label>
                <input
                  id="reporte-direccion"
                  value={ubicacionDescriptiva.direccionReferencia}
                  onChange={(event) => {
                    const direccionReferencia = event.target.value
                    setUbicacionDescriptiva((actual) => ({ ...actual, direccionReferencia }))
                    if (esManual && origenCoordenadasManuales !== 'mapa') {
                      setCoordenadasManuales(null)
                      setOrigenCoordenadasManuales(null)
                      setErrorGeocodificacion(null)
                      setUltimaDireccionGeocodificada('')
                    }
                  }}
                  required
                />
              </div>

              <div className="nuevo-reporte-campo">
                <label htmlFor="reporte-sector">Sector o barrio</label>
                <input
                  id="reporte-sector"
                  value={ubicacionDescriptiva.sector}
                  onChange={(event) => {
                    const sector = event.target.value
                    setUbicacionDescriptiva((actual) => ({ ...actual, sector }))
                  }}
                  required
                />
              </div>
            </div>

            <MapaUbicacionManual
              coordenadas={coordenadasMapa}
              alSeleccionar={esManual ? manejarSeleccionMapa : undefined}
              disabled={ocupado}
              titulo={esManual ? 'Ubicación en el mapa' : 'Ubicación actual'}
              descripcion={
                esManual
                  ? 'Escribe la dirección para ubicarla automáticamente o haz clic en el mapa para fijar el punto exacto.'
                  : 'El mapa muestra tu ubicación GPS actual como referencia visual.'
              }
            />
          </fieldset>

          <FotografiasReporte
            fotografias={fotografias}
            erroresSeleccion={erroresSeleccion}
            bloqueado={ocupado}
            incidenteCreado={false}
            subiendo={subiendo}
            alSeleccionar={agregarFotografias}
            alQuitar={quitarFotografia}
            alReintentar={() => {
              void reintentarFotografias()
            }}
          />

          <button type="submit" disabled={!puedeEnviar}>
            {ocupado ? 'Creando reporte…' : 'Crear reporte'}
          </button>
        </form>
      )}
    </section>
  )
}
