import {
  MAX_ZOOM,
  MIN_ZOOM,
  esCoordenadaValida,
  normalizarMarcadores,
  obtenerLimitesEncuadreMapa,
  resolverPrioridadMapa,
  type IncidentMapMarker,
  type SolicitudEncuadreMapa,
} from './mapConfig'
import { normalizarFiltrosMapa } from '../../services/incidentes.service'
import type {
  FiltrosMapaIncidentes,
  Incidente,
  OpcionCatalogoMapa,
} from '../../types/incidente'

export interface ErrorMapa {
  mensaje: string
  permiteReintentar: boolean
}

export const FILTROS_MAPA_INICIALES: FiltrosMapaIncidentes = {
  ciudad: '',
  comuna: '',
  estadoId: '',
  categoriaId: '',
}

export interface ConsultaMapaActiva {
  readonly id: number
  readonly signal: AbortSignal
  esVigente: () => boolean
  cancelar: () => void
}

/** Subconjunto de `Document` requerido para dibujar el icono del marcador. */
export interface DocumentoIconoMapa {
  createElement(tagName: string): HTMLElement
}

/**
 * Construye la representación visual del marcador con APIs seguras del DOM.
 *
 * Color y símbolo provienen exclusivamente de la configuración interna de
 * `mapConfig`; ningún dato del incidente se interpola en HTML. El valor
 * numérico original se mantiene solo en el texto accesible para distinguir
 * los niveles 1 y 2, que comparten la categoría visual «Baja».
 */
export function crearElementoPrioridadMarcador(
  marcador: IncidentMapMarker,
  documento: DocumentoIconoMapa,
): HTMLElement {
  const { configuracion, nivelOriginal } = resolverPrioridadMapa(
    marcador.prioridad,
  )

  const circulo = documento.createElement('span')
  circulo.className = 'incident-map__marker-circulo'
  circulo.style.backgroundColor = configuracion.color
  circulo.textContent = configuracion.simbolo
  circulo.setAttribute('data-prioridad', configuracion.categoria)
  circulo.setAttribute('role', 'img')
  circulo.setAttribute(
    'aria-label',
    nivelOriginal === null
      ? configuracion.etiqueta
      : `Prioridad ${configuracion.etiqueta}, nivel ${nivelOriginal}`,
  )

  return circulo
}

function textoOpcional(valor: unknown): string | undefined {
  if (typeof valor !== 'string') {
    return undefined
  }

  const texto = valor.trim()
  return texto === '' ? undefined : texto
}

function numeroOpcional(valor: unknown): number | undefined {
  if (typeof valor === 'number') {
    return Number.isFinite(valor) ? valor : undefined
  }

  if (typeof valor === 'string' && valor.trim() !== '') {
    const numero = Number(valor)
    return Number.isFinite(numero) ? numero : undefined
  }

  return undefined
}

/**
 * Convierte un incidente de la API en un marcador del mapa.
 *
 * Devuelve `null` cuando el incidente no tiene `id` o cuando sus coordenadas
 * son ausentes, no numéricas o están fuera de rango. Un incidente inválido no
 * interrumpe el resto del listado.
 */
export function mapearIncidenteAMarcador(
  incidente: Incidente | null | undefined,
): IncidentMapMarker | null {
  if (!incidente || typeof incidente.id !== 'string' || incidente.id.trim() === '') {
    return null
  }

  const ubicacion = incidente.ubicacion
  if (!ubicacion) {
    return null
  }

  const latitud = numeroOpcional(ubicacion.latitud)
  const longitud = numeroOpcional(ubicacion.longitud)

  if (!esCoordenadaValida(latitud, longitud)) {
    return null
  }

  const titulo =
    textoOpcional(incidente.titulo) ??
    textoOpcional(ubicacion.direccionReferencia) ??
    `Incidente ${incidente.id}`

  const descripcion =
    textoOpcional(incidente.descripcion) ??
    textoOpcional(ubicacion.direccionReferencia) ??
    null

  return {
    id: incidente.id,
    latitud: latitud as number,
    longitud: longitud as number,
    titulo,
    descripcion,
    prioridad:
      typeof incidente.nivelPrioridad === 'number'
        ? incidente.nivelPrioridad
        : null,
    categoria: textoOpcional(incidente.categoria?.nombre),
    estado: textoOpcional(incidente.estado?.nombre),
    fechaCreacion: textoOpcional(incidente.fechaCreacion),
  }
}

/**
 * Normaliza un listado completo de incidentes en marcadores listos para
 * `IncidentMap`. Descarta inválidos y duplicados por `id`, conservando el
 * orden entregado por la API.
 */
export function mapearIncidentesAMarcadores(
  incidentes?: readonly Incidente[] | null,
): IncidentMapMarker[] {
  if (!Array.isArray(incidentes)) {
    return []
  }

  const marcadores: IncidentMapMarker[] = []

  for (const incidente of incidentes) {
    const marcador = mapearIncidenteAMarcador(incidente)
    if (marcador) {
      marcadores.push(marcador)
    }
  }

  return normalizarMarcadores(marcadores)
}

/**
 * Extrae las opciones únicas y válidas de un catálogo (`estado` o `categoria`)
 * a partir de los incidentes cargados (#143).
 */
export function obtenerOpcionesFiltroMapa(
  incidentes: readonly Incidente[] | null | undefined,
  campo: 'estado' | 'categoria',
): OpcionCatalogoMapa[] {
  if (!Array.isArray(incidentes)) {
    return []
  }

  const opciones = new Map<string, string>()

  for (const incidente of incidentes) {
    if (!incidente) {
      continue
    }

    const relacion = incidente[campo]
    const idCrudo =
      relacion?.id ??
      (campo === 'estado' ? incidente.estadoId : incidente.categoriaId)

    const id = textoOpcional(idCrudo)
    const nombre = textoOpcional(relacion?.nombre)

    if (id && nombre) {
      opciones.set(id, nombre)
    }
  }

  return Array.from(opciones, ([id, nombre]) => ({ id, nombre })).sort((a, b) =>
    a.nombre.localeCompare(b.nombre, 'es'),
  )
}

/**
 * Conserva la colección de referencia para los selectores de estado y categoría
 * aunque una consulta filtrada devuelva un subconjunto o cero resultados (#143).
 */
export function actualizarColeccionCatalogoMapa(
  catalogoActual: readonly Incidente[],
  nuevosIncidentes: readonly Incidente[],
  sinFiltrosActivos: boolean,
): Incidente[] {
  if (sinFiltrosActivos) {
    return [...nuevosIncidentes]
  }

  if (catalogoActual.length === 0) {
    return [...nuevosIncidentes]
  }

  const idsExistentes = new Set(catalogoActual.map((item) => item.id))
  const combinados = [...catalogoActual]

  for (const incidente of nuevosIncidentes) {
    if (incidente?.id && !idsExistentes.has(incidente.id)) {
      idsExistentes.add(incidente.id)
      combinados.push(incidente)
    }
  }

  return combinados
}

/** Indica si existe al menos uno de los cuatro filtros del mapa activo. */
export function tieneFiltrosMapaActivos(
  filtros?: Partial<FiltrosMapaIncidentes> | null,
): boolean {
  const normalizados = normalizarFiltrosMapa(filtros)
  return Object.values(normalizados).some(Boolean)
}

/** Devuelve una copia limpia de los filtros iniciales del mapa. */
export function restablecerFiltrosMapa(): FiltrosMapaIncidentes {
  return { ...FILTROS_MAPA_INICIALES }
}

/**
 * Conserva el identificador del incidente con popup abierto únicamente si su
 * marcador continúa presente tras actualizar los resultados filtrados (#143).
 */
export function sincronizarIncidenteSeleccionado(
  incidenteSeleccionadoId: string | null | undefined,
  marcadores: readonly IncidentMapMarker[] | null | undefined,
): string | null {
  const id = textoOpcional(incidenteSeleccionadoId)
  if (!id) {
    return null
  }

  const visibles = normalizarMarcadores(marcadores)
  const sigueVisible = visibles.some((marcador) => marcador.id === id)

  return sigueVisible ? id : null
}

/**
 * Determina si debe cerrarse el popup actual porque su incidente dejó de estar
 * representado en los marcadores visibles (#143).
 */
export function debeCerrarPopupMapa(
  incidenteSeleccionadoId: string | null | undefined,
  marcadores: readonly IncidentMapMarker[] | null | undefined,
): boolean {
  const id = textoOpcional(incidenteSeleccionadoId)
  if (!id) {
    return false
  }

  return sincronizarIncidenteSeleccionado(id, marcadores) === null
}

/**
 * Coordina solicitudes concurrentes de filtrado en el mapa para cancelar
 * consultas previas e impedir que respuestas tardías sobrescriban una selección
 * más reciente (#143).
 */
export function crearCoordinadorConsultasMapa() {
  let secuencia = 0
  let controladorActual: AbortController | null = null

  return {
    iniciarConsulta(): ConsultaMapaActiva {
      controladorActual?.abort()

      secuencia += 1
      const id = secuencia
      const controller = new AbortController()
      controladorActual = controller

      return {
        id,
        signal: controller.signal,
        esVigente: () => !controller.signal.aborted && secuencia === id,
        cancelar: () => {
          controller.abort()
        },
      }
    },
    cancelarActual(): void {
      controladorActual?.abort()
      controladorActual = null
    },
  }
}

function extraerStatus(error: unknown): number | undefined {
  if (typeof error !== 'object' || error === null) {
    return undefined
  }

  const candidato = error as {
    statusCode?: unknown
    status?: unknown
    response?: { status?: unknown } | null
  }

  for (const valor of [
    candidato.statusCode,
    candidato.response?.status,
    candidato.status,
  ]) {
    const numero = Number(valor)
    if (Number.isFinite(numero)) {
      return numero
    }
  }

  return undefined
}

/** Traduce errores de la consulta de incidentes a un mensaje para la pantalla. */
export function interpretarErrorMapa(error: unknown): ErrorMapa {
  const statusCode = extraerStatus(error)

  if (statusCode === 401) {
    return {
      mensaje:
        'Tu sesión no es válida. Inicia sesión nuevamente para ver el mapa.',
      permiteReintentar: false,
    }
  }

  if (statusCode === 403) {
    return {
      mensaje: 'No tienes permisos para consultar los incidentes del mapa.',
      permiteReintentar: false,
    }
  }

  return {
    mensaje:
      'No se pudieron cargar los incidentes georreferenciados. Inténtalo nuevamente.',
    permiteReintentar: true,
  }
}

/**
 * Clave estable para detectar cambios de ciudad o comuna (#321).
 *
 * Se normalizan acentos, mayúsculas y espacios para que un mismo filtro escrito
 * de otra forma no dispare un encuadre innecesario.
 */
function claveTextoUbicacion(valor: string): string {
  return valor
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ')
}

export function claveFiltrosUbicacionMapa(
  filtros?: Partial<FiltrosMapaIncidentes> | null,
): string {
  const { ciudad, comuna } = normalizarFiltrosMapa(filtros)
  return `${claveTextoUbicacion(ciudad)}|${claveTextoUbicacion(comuna)}`
}

/** Memoria mínima de la página para no repetir un encuadre ya solicitado. */
export interface EstadoEncuadreMapa {
  /** Clave de ubicación procesada; `null` significa que aún no hay ninguna. */
  claveAplicada: string | null
  /** Identificador monotónico de la última solicitud emitida. */
  ultimoId: number
}

export interface ContextoEncuadreMapa {
  claveUbicacion: string
  cargando: boolean
  error: unknown
  marcadores: readonly IncidentMapMarker[]
}

/** Viewport real capturado antes de reconstruir el mapa por un error de tiles. */
export interface ViewportMapa {
  centro: [number, number]
  zoom: number
}

/**
 * Captura un viewport de Leaflet válido para poder restaurarlo tras remontar
 * `MapContainer`; devuelve `null` si la instancia no tiene un estado utilizable.
 */
export function capturarViewportMapa(
  mapa: { getCenter: () => { lat: number; lng: number }; getZoom: () => number } | null | undefined,
): ViewportMapa | null {
  if (!mapa) {
    return null
  }

  try {
    const centro = mapa.getCenter()
    const zoom = mapa.getZoom()

    if (
      !centro ||
      !esCoordenadaValida(centro.lat, centro.lng) ||
      !Number.isFinite(zoom) ||
      zoom < MIN_ZOOM ||
      zoom > MAX_ZOOM
    ) {
      return null
    }

    return { centro: [centro.lat, centro.lng], zoom }
  } catch {
    return null
  }
}

/**
 * Decide si corresponde un `fitBounds` por un cambio de ciudad/comuna (#321).
 *
 * La consulta debe estar terminada y sin error; además, la clave de ubicación
 * debe diferir de la ya aplicada. Cuando no hay coordenadas válidas se marca la
 * clave como procesada y se conserva el viewport anterior. Todo es puro para
 * que la regla pueda verificarse sin montar Leaflet.
 */
export function resolverSolicitudEncuadreMapa(
  estado: EstadoEncuadreMapa,
  contexto: ContextoEncuadreMapa,
): { estado: EstadoEncuadreMapa; solicitud: SolicitudEncuadreMapa | null } {
  const { claveUbicacion, cargando, error, marcadores } = contexto

  if (cargando || error || estado.claveAplicada === claveUbicacion) {
    return { estado, solicitud: null }
  }

  const marcada: EstadoEncuadreMapa = {
    ...estado,
    claveAplicada: claveUbicacion,
  }
  const limites = obtenerLimitesEncuadreMapa(marcadores)

  if (!limites) {
    return { estado: marcada, solicitud: null }
  }

  const ultimoId = estado.ultimoId + 1

  return {
    estado: { ...marcada, ultimoId },
    solicitud: { id: ultimoId, limites },
  }
}
