import { useCallback, useEffect, useId, useRef, useState } from 'react'
import type { Map as LeafletMap } from 'leaflet'
import {
  CircleMarker,
  MapContainer,
  TileLayer,
  useMap,
  useMapEvents,
} from 'react-leaflet'
import {
  ARAUCANIA_BOUNDS,
  ARAUCANIA_CENTER,
  DEFAULT_ZOOM,
  MAX_ZOOM,
  MIN_ZOOM,
  OSM_ATTRIBUTION,
  OSM_TILE_URL,
  TILE_ERROR_MESSAGE,
} from '../../components/map/mapConfig'
import type { CoordenadasReporte } from '../../types/nuevoIncidente'
import { esPuntoManualValido } from './ubicacionManual'
import 'leaflet/dist/leaflet.css'
import './MapaUbicacionManual.css'

interface Props {
  coordenadas: CoordenadasReporte | null
  titulo?: string
  descripcion?: string
  alSeleccionar?: (punto: CoordenadasReporte) => void
  disabled?: boolean
}

function AjustarVista({ coordenadas }: { coordenadas: CoordenadasReporte | null }) {
  const mapa = useMap()

  useEffect(() => {
    const observador = new ResizeObserver(() => {
      mapa.invalidateSize({ debounceMoveend: true })
    })
    observador.observe(mapa.getContainer())
    return () => observador.disconnect()
  }, [mapa])

  useEffect(() => {
    if (!coordenadas) return
    mapa.setView([coordenadas.latitud, coordenadas.longitud], Math.max(mapa.getZoom(), 15), {
      animate: true,
    })
  }, [coordenadas, mapa])

  return null
}

function SelectorMapa({
  habilitado,
  alIntentarSeleccion,
}: {
  habilitado: boolean
  alIntentarSeleccion: (punto: CoordenadasReporte) => void
}) {
  useMapEvents({
    click(evento) {
      if (!habilitado) return
      alIntentarSeleccion({
        latitud: evento.latlng.lat,
        longitud: evento.latlng.lng,
      })
    },
  })

  return null
}

export function MapaUbicacionManual({
  coordenadas,
  titulo = 'Ubicación en el mapa',
  descripcion = 'El mapa muestra la ubicación obtenida para el reporte como referencia visual.',
  alSeleccionar,
  disabled = false,
}: Props) {
  const tituloId = useId()
  const descripcionId = useId()
  const mapa = useRef<LeafletMap | null>(null)
  const [errorTiles, setErrorTiles] = useState(false)
  const [intentoTiles, setIntentoTiles] = useState(0)
  const [errorSeleccion, setErrorSeleccion] = useState<string | null>(null)

  const permiteSeleccion = Boolean(alSeleccionar) && !disabled

  const conectarMapa = useCallback((instancia: LeafletMap | null) => {
    mapa.current = instancia
    if (!instancia) return

    const contenedor = instancia.getContainer()
    contenedor.setAttribute('role', 'group')
    contenedor.setAttribute('aria-labelledby', tituloId)
    contenedor.setAttribute('aria-describedby', descripcionId)
  }, [tituloId, descripcionId])

  const manejarIntentoSeleccion = useCallback(
    (punto: CoordenadasReporte) => {
      if (!alSeleccionar || disabled) return

      if (!esPuntoManualValido(punto)) {
        setErrorSeleccion(
          'El punto elegido está fuera de los límites admitidos para La Araucanía. Selecciona una ubicación dentro de la región.',
        )
        return
      }

      setErrorSeleccion(null)
      alSeleccionar(punto)
    },
    [alSeleccionar, disabled],
  )

  const seleccionarCentroMapa = () => {
    if (!mapa.current || !permiteSeleccion) return
    const centro = mapa.current.getCenter()
    manejarIntentoSeleccion({
      latitud: centro.lat,
      longitud: centro.lng,
    })
  }

  return (
    <section className="ubicacion-manual-mapa" aria-labelledby={tituloId}>
      <p id={tituloId}>{titulo}</p>
      <p id={descripcionId}>{descripcion}</p>
      <div className="ubicacion-manual-visor">
        <MapContainer
          ref={conectarMapa}
          center={coordenadas ? [coordenadas.latitud, coordenadas.longitud] : ARAUCANIA_CENTER}
          zoom={coordenadas ? 15 : DEFAULT_ZOOM}
          minZoom={MIN_ZOOM}
          maxZoom={MAX_ZOOM}
          maxBounds={ARAUCANIA_BOUNDS}
          maxBoundsViscosity={1}
          scrollWheelZoom={false}
        >
          <TileLayer
            key={intentoTiles}
            url={OSM_TILE_URL}
            attribution={OSM_ATTRIBUTION}
            eventHandlers={{ tileerror: () => setErrorTiles(true) }}
          />
          <AjustarVista coordenadas={coordenadas} />
          {alSeleccionar && (
            <SelectorMapa
              habilitado={permiteSeleccion}
              alIntentarSeleccion={manejarIntentoSeleccion}
            />
          )}
          {coordenadas && (
            <CircleMarker
              center={[coordenadas.latitud, coordenadas.longitud]}
              radius={9}
              interactive={false}
            />
          )}
        </MapContainer>
        {permiteSeleccion && <span className="ubicacion-manual-mira" aria-hidden="true" />}
      </div>
      {alSeleccionar && (
        <button
          type="button"
          onClick={seleccionarCentroMapa}
          disabled={!permiteSeleccion}
        >
          Seleccionar el centro del mapa
        </button>
      )}
      {errorSeleccion && (
        <p className="ubicacion-manual-error" role="alert">
          {errorSeleccion}
        </p>
      )}
      {errorTiles && (
        <div className="ubicacion-manual-teselas">
          <p role="alert">{TILE_ERROR_MESSAGE}</p>
          <button
            type="button"
            onClick={() => {
              setErrorTiles(false)
              setIntentoTiles((intento) => intento + 1)
            }}
          >
            Reintentar cartografía
          </button>
        </div>
      )}
      <p role="status">
        {coordenadas
          ? `Latitud: ${coordenadas.latitud.toFixed(6)} · Longitud: ${coordenadas.longitud.toFixed(6)}`
          : 'La ubicación aparecerá en el mapa cuando se obtengan coordenadas válidas.'}
      </p>
    </section>
  )
}
