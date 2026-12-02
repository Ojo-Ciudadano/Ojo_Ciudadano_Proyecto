import { useCallback, useEffect, useId, useRef, useState } from 'react'
import type { Map as LeafletMap } from 'leaflet'
import { CircleMarker, MapContainer, TileLayer, useMap } from 'react-leaflet'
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
import 'leaflet/dist/leaflet.css'
import './MapaUbicacionManual.css'

interface Props {
  coordenadas: CoordenadasReporte | null
  titulo?: string
  descripcion?: string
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

export function MapaUbicacionManual({
  coordenadas,
  titulo = 'Ubicación en el mapa',
  descripcion = 'El mapa muestra la ubicación obtenida para el reporte como referencia visual.',
}: Props) {
  const tituloId = useId()
  const descripcionId = useId()
  const mapa = useRef<LeafletMap | null>(null)
  const [errorTiles, setErrorTiles] = useState(false)
  const [intentoTiles, setIntentoTiles] = useState(0)

  const conectarMapa = useCallback((instancia: LeafletMap | null) => {
    mapa.current = instancia
    if (!instancia) return

    const contenedor = instancia.getContainer()
    contenedor.setAttribute('role', 'group')
    contenedor.setAttribute('aria-labelledby', tituloId)
    contenedor.setAttribute('aria-describedby', descripcionId)
  }, [tituloId, descripcionId])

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
          {coordenadas && (
            <CircleMarker
              center={[coordenadas.latitud, coordenadas.longitud]}
              radius={9}
              interactive={false}
            />
          )}
        </MapContainer>
      </div>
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
