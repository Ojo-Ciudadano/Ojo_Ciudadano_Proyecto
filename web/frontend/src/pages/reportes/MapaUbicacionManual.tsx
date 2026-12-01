import { useCallback, useEffect, useId, useRef, useState } from 'react'
import type { LatLng, Map as LeafletMap } from 'leaflet'
import { CircleMarker, MapContainer, TileLayer, useMapEvents } from 'react-leaflet'
import {
  ARAUCANIA_BOUNDS, ARAUCANIA_CENTER, DEFAULT_ZOOM, MIN_ZOOM, MAX_ZOOM,
  OSM_TILE_URL, OSM_ATTRIBUTION, TILE_ERROR_MESSAGE,
} from '../../components/map/mapConfig'
import type { CoordenadasReporte } from '../../types/nuevoIncidente'
import 'leaflet/dist/leaflet.css'
import './MapaUbicacionManual.css'

interface Props {
  coordenadas: CoordenadasReporte | null
  alSeleccionar: (punto: CoordenadasReporte) => void
  errorSeleccion: string | null
  disabled: boolean
}

function SeleccionMapa({ seleccionar }: { seleccionar: (punto: LatLng) => void }) {
  const mapa = useMapEvents({ click: ({ latlng }) => seleccionar(latlng) })

  useEffect(() => {
    const observador = new ResizeObserver(() => {
      mapa.invalidateSize({ debounceMoveend: true })
    })
    observador.observe(mapa.getContainer())
    return () => observador.disconnect()
  }, [mapa])

  return null
}

export function MapaUbicacionManual({ coordenadas, alSeleccionar, errorSeleccion, disabled }: Props) {
  const tituloId = useId()
  const instruccionesId = useId()
  const mapa = useRef<LeafletMap | null>(null)
  const [errorTiles, setErrorTiles] = useState(false)
  const [intentoTiles, setIntentoTiles] = useState(0)

  const conectarMapa = useCallback((instancia: LeafletMap | null) => {
    mapa.current = instancia
    if (!instancia) return

    const contenedor = instancia.getContainer()
    contenedor.setAttribute('role', 'group')
    contenedor.setAttribute('aria-labelledby', tituloId)
    contenedor.setAttribute('aria-describedby', instruccionesId)
  }, [tituloId, instruccionesId])

  function seleccionar({ lat, lng }: LatLng) {
    if (!disabled) alSeleccionar({ latitud: lat, longitud: lng })
  }

  return (
    <section className="ubicacion-manual-mapa" aria-labelledby={tituloId}>
      <p id={tituloId}>Elige un punto en el mapa</p>
      <p id={instruccionesId}>
        Haz clic para seleccionar o cambiar el punto. Con el teclado, enfoca el
        mapa, muévelo con las flechas y usa «Seleccionar el centro del mapa».
      </p>
      <div className="ubicacion-manual-visor">
        <MapContainer
          ref={conectarMapa}
          center={coordenadas ? [coordenadas.latitud, coordenadas.longitud] : ARAUCANIA_CENTER}
          zoom={DEFAULT_ZOOM}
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
          <SeleccionMapa seleccionar={seleccionar} />
          {coordenadas && (
            <CircleMarker
              center={[coordenadas.latitud, coordenadas.longitud]}
              radius={9}
              interactive={false}
            />
          )}
        </MapContainer>
        <span className="ubicacion-manual-mira" aria-hidden="true">+</span>
      </div>
      {errorTiles && (
        <div className="ubicacion-manual-teselas">
          <p role="alert">{TILE_ERROR_MESSAGE}</p>
          <button type="button" disabled={disabled} onClick={() => {
            setErrorTiles(false)
            setIntentoTiles((intento) => intento + 1)
          }}>
            Reintentar cartografía
          </button>
        </div>
      )}
      <button type="button" disabled={disabled} onClick={() => {
        if (mapa.current) seleccionar(mapa.current.getCenter())
      }}>
        Seleccionar el centro del mapa
      </button>
      {errorSeleccion && <p className="ubicacion-manual-error" role="alert">{errorSeleccion}</p>}
      <p role="status">
        {coordenadas
          ? `Latitud: ${coordenadas.latitud.toFixed(6)} · Longitud: ${coordenadas.longitud.toFixed(6)}`
          : 'Falta seleccionar un punto en el mapa.'}
      </p>
    </section>
  )
}
