import { useEffect, useRef, useState } from 'react'
import { Cable, Crosshair, Layers3, Minus, Plus, RotateCw, Route } from 'lucide-react'
import maplibregl, { type FilterSpecification, type GeoJSONSource, type Map as MapInstance, type StyleSpecification } from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import type { Piste, ResortData, MapView, MapMode } from './resort'
import { collection, dataUrl, demoRoute, mapViews, pisteFeatures } from './resort'

interface Props {
  data: ResortData
  pistes: Piste[]
  selected: Piste | undefined
  onSelect: (id: string) => void
  view: MapView
  onViewChange: (view: MapView) => void
  mode: MapMode
  onModeChange: (mode: MapMode) => void
  dark: boolean
  demo: boolean
}

function mapStyle(data: ResortData): StyleSpecification {
  return {
    version: 8,
    sources: {
      terrain: { type: 'image', url: `${dataUrl}terrain.webp`, coordinates: data.terrainCorners },
      water: { type: 'geojson', data: collection(data.water) },
      roads: { type: 'geojson', data: collection(data.roads) },
      town: { type: 'geojson', data: `${dataUrl}val-disere-town.geojson` },
      lifts: { type: 'geojson', data: collection(data.lifts) },
      pistes: { type: 'geojson', data: collection([]) },
      routes: { type: 'geojson', data: collection([]) },
    },
    layers: [
      { id: 'background', type: 'background', paint: { 'background-color': '#dbe5f1' } },
      { id: 'terrain', type: 'raster', source: 'terrain', paint: { 'raster-fade-duration': 0 } },
      { id: 'water', type: 'fill', source: 'water', paint: { 'fill-color': '#a5bedd', 'fill-outline-color': '#91accc' } },
      { id: 'town-buildings', type: 'fill', source: 'town', minzoom: 11,
        filter: ['==', ['get', 'kind'], 'building'], paint: {
          'fill-color': '#90a2bc', 'fill-outline-color': '#657b9b',
          'fill-opacity': ['interpolate', ['linear'], ['zoom'], 11, 0.3, 13, 0.85],
        } },
      { id: 'town-streets', type: 'line', source: 'town', minzoom: 11,
        filter: ['==', ['get', 'kind'], 'street'], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: {
          'line-color': '#8094af', 'line-width': ['interpolate', ['linear'], ['zoom'], 11, 0.5, 15, 2.2],
        } },
      { id: 'road-casing', type: 'line', source: 'roads', paint: { 'line-color': '#9daec0', 'line-width': 2.6, 'line-opacity': 0.65 } },
      { id: 'roads', type: 'line', source: 'roads', paint: { 'line-color': '#f6f7fa', 'line-width': 1.25, 'line-opacity': 0.9 } },
      { id: 'lifts', type: 'line', source: 'lifts', paint: {
        'line-color': '#566986', 'line-width': 1.25, 'line-dasharray': [2, 2.8], 'line-opacity': 0.72,
      } },
      { id: 'piste-casing', type: 'line', source: 'pistes', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: {
        'line-color': '#f7fbff', 'line-width': ['match', ['get', 'status'], 'completed', 6.1, 'partial', 5.3, 3.8],
        'line-opacity': 0.8,
      } },
      { id: 'pistes', type: 'line', source: 'pistes', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: {
        'line-color': ['get', 'color'],
        'line-width': ['match', ['get', 'status'], 'completed', 3.9, 'partial', 3.1, 2.1],
        'line-opacity': ['match', ['get', 'status'], 'completed', 1, 'partial', 0.86, 0.49],
      } },
      { id: 'partial-dashes', type: 'line', source: 'pistes', filter: ['==', ['get', 'status'], 'partial'], paint: {
        'line-color': '#f7fbff', 'line-width': 3.2, 'line-dasharray': [0.55, 1.8], 'line-opacity': 0.86,
      } },
      { id: 'route-casing', type: 'line', source: 'routes', layout: { 'line-cap': 'round' },
        paint: { 'line-color': '#ffffff', 'line-width': 3.1 } },
      { id: 'routes', type: 'line', source: 'routes', layout: { 'line-cap': 'round' },
        paint: { 'line-color': '#8243d6', 'line-width': 1.9, 'line-dasharray': [2, 1.6] } },
      { id: 'selected-outline', type: 'line', source: 'pistes', filter: ['==', ['get', 'pisteId'], ''],
        layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: {
          'line-color': '#1a3256', 'line-width': 9, 'line-opacity': 0.86,
        } },
      { id: 'selected-piste', type: 'line', source: 'pistes', filter: ['==', ['get', 'pisteId'], ''],
        layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: {
          'line-color': ['get', 'color'], 'line-width': 5.5,
        } },
      { id: 'piste-hitbox', type: 'line', source: 'pistes', layout: { 'line-cap': 'round' },
        paint: { 'line-color': 'transparent', 'line-width': 13 } },
    ],
  }
}

const valNames = new Set(['Val-d’Isère', "Val-d'Isère", 'Val d’Isère', "Val d'Isère"])
const majorPlaces = new Set(['Tignes', ...valNames])
const secondaryPlaces = new Set(['Tignes les Brevières', 'La Daille', 'Le Fornet', 'Tignes 1800', 'Le Laisinant'])

function addPlaceLabels(map: MapInstance, data: ResortData, openTown: () => void) {
  const markerPlaces = data.places.filter(({ name, kind }) => majorPlaces.has(name) || secondaryPlaces.has(name) || kind === 'peak')
  const minorLabels: HTMLElement[] = []
  for (const { name, kind, coordinates, elevation } of markerPlaces) {
    const isTown = valNames.has(name)
    const label = isTown ? document.createElement('button') : document.createElement('span')
    const level = majorPlaces.has(name) ? 'major' : kind === 'peak' ? 'peak' : 'minor'
    label.className = `place-label place-label--${level}`
    label.textContent = isTown ? 'Val d’Isère' : name === 'Tignes les Brevières' ? 'Les Brévières' : name
    if (label instanceof HTMLButtonElement) {
      label.type = 'button'
      label.classList.add('town-pin')
      label.setAttribute('aria-label', 'Focus on Val d’Isère town')
      label.title = 'Focus on Val d’Isère town'
      label.addEventListener('click', (event) => {
        event.stopPropagation()
        openTown()
      })
    }
    if (level !== 'major') minorLabels.push(label)
    if (kind === 'peak') {
      const triangle = document.createElement('span')
      triangle.className = 'peak-symbol'
      triangle.setAttribute('aria-hidden', 'true')
      label.prepend(triangle)
      if (elevation && /^\d+$/.test(elevation)) {
        const height = document.createElement('small')
        height.textContent = `${elevation} m`
        label.append(height)
      }
    }
    new maplibregl.Marker({
      element: label, anchor: 'bottom', offset: [0, -4], opacityWhenCovered: level === 'major' ? 1 : 0.62,
    }).setLngLat(coordinates).addTo(map)
  }
  const updateLabels = () => {
    for (const label of minorLabels) label.hidden = map.getZoom() < 10.1
  }
  map.on('zoomend', updateLabels)
  updateLabels()
}

function fitView(map: MapInstance, view: MapView, mode: MapMode, duration: number) {
  const narrow = map.getContainer().clientWidth < 480
  const padding = narrow ? 24 : 38
  const is3d = mode === '3d'
  const bounds = mapViews[view].bounds
  const bearing = is3d ? -24 : 0
  if (is3d && view !== 'valTown') {
    const camera = map.cameraForBounds(bounds, { padding, maxZoom: 14, bearing })
    if (camera?.zoom !== undefined) {
      map.easeTo({ ...camera, zoom: camera.zoom + (narrow ? 0.16 : 0.48), pitch: 52, duration })
      return
    }
  }
  map.fitBounds(bounds, { padding, maxZoom: 14, bearing, pitch: is3d ? 52 : 0, duration })
}

export default function ResortMap({ data, pistes, selected, onSelect, view, onViewChange, mode, onModeChange, dark, demo }: Props) {
  const container = useRef<HTMLDivElement>(null)
  const mapRef = useRef<MapInstance | null>(null)
  const selectionHandler = useRef(onSelect)
  const viewHandler = useRef(onViewChange)
  const [ready, setReady] = useState(false)
  const [error, setError] = useState('')
  const [bearing, setBearing] = useState(0)
  const [layersOpen, setLayersOpen] = useState(false)
  const [showTerrain, setShowTerrain] = useState(true)
  const [showLifts, setShowLifts] = useState(true)
  const [showRoutes, setShowRoutes] = useState(false)
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const duration = reducedMotion ? 0 : 550

  useEffect(() => { selectionHandler.current = onSelect }, [onSelect])
  useEffect(() => { viewHandler.current = onViewChange }, [onViewChange])

  useEffect(() => {
    if (!container.current) return
    let map: MapInstance
    try {
      map = new maplibregl.Map({
        container: container.current,
        style: mapStyle(data),
        attributionControl: false,
        minZoom: 10,
        maxZoom: 17,
        maxPitch: 0,
        bounds: mapViews.resort.bounds,
        fitBoundsOptions: { padding: container.current.clientWidth < 480 ? 24 : 38 },
        maxBounds: [[6.71, 45.31], [7.19, 45.63]],
        renderWorldCopies: false,
        canvasContextAttributes: { antialias: true },
      })
    } catch {
      setError('The interactive map needs WebGL. Use the piste list to continue exploring.')
      return
    }
    mapRef.current = map
    const tooltip = new maplibregl.Popup({ closeButton: false, closeOnClick: true, offset: 10, className: 'piste-tooltip' })
    map.addControl(new maplibregl.ScaleControl({ maxWidth: 90, unit: 'metric' }), 'bottom-left')
    map.on('load', () => {
      addPlaceLabels(map, data, () => viewHandler.current('valTown'))
      setReady(true)
    })
    map.on('rotate', () => setBearing(map.getBearing()))
    map.on('click', 'piste-hitbox', (event) => {
      const id = event.features?.[0]?.properties?.pisteId
      if (typeof id === 'string') selectionHandler.current(id)
    })
    map.on('mousemove', 'piste-hitbox', (event) => {
      const name = event.features?.[0]?.properties?.name
      if (typeof name !== 'string') return
      map.getCanvas().style.cursor = 'pointer'
      tooltip.setLngLat(event.lngLat).setText(name)
      if (!tooltip.isOpen()) tooltip.addTo(map)
    })
    map.on('mouseleave', 'piste-hitbox', () => {
      map.getCanvas().style.cursor = ''
      tooltip.remove()
    })
    const resize = new ResizeObserver(() => map.resize())
    resize.observe(container.current)
    return () => {
      resize.disconnect()
      tooltip.remove()
      map.remove()
      mapRef.current = null
    }
  }, [data])

  useEffect(() => {
    const map = mapRef.current
    if (!map || !ready) return
    if (mode === '3d') {
      if (!map.getSource('elevation')) {
        const [northWest, , southEast] = data.terrainCorners
        map.addSource('elevation', {
          type: 'raster-dem',
          tiles: [`${dataUrl}elevation/{z}/{x}/{y}.png`],
          tileSize: 256,
          encoding: 'terrarium',
          bounds: [northWest[0], southEast[1], southEast[0], northWest[1]],
          ...data.elevation,
        })
      }
      if (!map.getTerrain()) map.setTerrain({ source: 'elevation', exaggeration: 1.18 })
      map.setMaxPitch(70)
    } else {
      if (map.getTerrain()) map.setTerrain(null)
      map.setMaxPitch(0)
    }
    fitView(map, view, mode, duration)
  }, [ready, view, mode, duration, data])

  useEffect(() => {
    const map = mapRef.current
    if (!map || !ready) return
    const source = map.getSource<GeoJSONSource>('pistes')
    source?.setData(pisteFeatures(pistes))
    map.getSource<GeoJSONSource>('routes')?.setData(collection(
      demo && showRoutes ? pistes.filter((piste) => piste.coverage > 0).map(demoRoute) : [],
    ))
  }, [ready, pistes, demo, showRoutes])

  useEffect(() => {
    const map = mapRef.current
    if (!map || !ready) return
    const filter: FilterSpecification = ['==', ['get', 'pisteId'], selected?.id ?? '']
    map.setFilter('selected-outline', filter)
    map.setFilter('selected-piste', filter)
    if (!selected) return
    const bounds = new maplibregl.LngLatBounds()
    for (const [lon, lat] of selected.coordinates) bounds.extend([lon, lat])
    // Keep an on-screen selection in context. List selections outside the viewport fly into view.
    const center = map.project(bounds.getCenter())
    const { clientWidth, clientHeight } = map.getContainer()
    if (center.x < 38 || center.y < 38 || center.x > clientWidth - 38 || center.y > clientHeight - 38) {
      map.fitBounds(bounds, { padding: 70, maxZoom: 13.4, pitch: map.getPitch(), bearing: map.getBearing(), duration })
    }
  }, [ready, selected, duration])

  useEffect(() => {
    const map = mapRef.current
    if (!map || !ready) return
    map.setLayoutProperty('terrain', 'visibility', showTerrain ? 'visible' : 'none')
    map.setLayoutProperty('lifts', 'visibility', showLifts ? 'visible' : 'none')
    map.setPaintProperty('background', 'background-color', dark ? '#29374a' : '#e5edf6')
    map.setPaintProperty('terrain', 'raster-brightness-max', dark ? 0.58 : 1)
    map.setPaintProperty('terrain', 'raster-saturation', dark ? -0.22 : 0)
    map.setPaintProperty('water', 'fill-color', dark ? '#465f81' : '#a5bedd')
    map.setPaintProperty('town-buildings', 'fill-color', dark ? '#829abf' : '#90a2bc')
    map.setPaintProperty('town-streets', 'line-color', dark ? '#b1c2dc' : '#8094af')
  }, [ready, dark, showTerrain, showLifts])

  return (
    <div className={`map-frame ${dark ? 'map-frame--dark' : ''}`}>
      <div className="map-canvas" ref={container} aria-label="Interactive piste map of Tignes and Val d’Isère" />
      {error && <p className="map-error" role="status">{error}</p>}
      {!ready && !error && <p className="map-error" role="status">Loading resort map…</p>}
      <div className="map-mode" role="group" aria-label="Map display">
        <button type="button" aria-label="2D map" aria-pressed={mode === '2d'} onClick={() => onModeChange('2d')} disabled={!ready}>2D</button>
        <button type="button" aria-label="3D terrain" aria-pressed={mode === '3d'} onClick={() => onModeChange('3d')} disabled={!ready}>3D</button>
      </div>
      <div className="map-tools">
        <div className="layers-wrap">
          <button className="map-button layers-button" type="button" aria-expanded={layersOpen} onClick={() => setLayersOpen(!layersOpen)} disabled={!ready}>
            <Layers3 size={17} /> <span>Layers</span>
          </button>
          {layersOpen && (
            <div className="layers-menu">
              <label><input type="checkbox" checked={showTerrain} onChange={(event) => setShowTerrain(event.target.checked)} /> Shaded terrain</label>
              <label><input type="checkbox" checked={showLifts} onChange={(event) => setShowLifts(event.target.checked)} /> Ski lifts</label>
              {demo && <label><input type="checkbox" checked={showRoutes} onChange={(event) => setShowRoutes(event.target.checked)} /> Demo GPS routes</label>}
            </div>
          )}
        </div>
        <div className="map-tool-stack">
          <button className="map-button square" type="button" title="Zoom in" aria-label="Zoom in" onClick={() => mapRef.current?.zoomIn({ duration })} disabled={!ready}><Plus size={19} /></button>
          <button className="map-button square" type="button" title="Zoom out" aria-label="Zoom out" onClick={() => mapRef.current?.zoomOut({ duration })} disabled={!ready}><Minus size={19} /></button>
        </div>
        <button className="map-button square" type="button" title="Rotate map clockwise" aria-label="Rotate map clockwise" onClick={() => mapRef.current?.rotateTo(bearing + 30, { duration })} disabled={!ready}>
          <RotateCw size={17} />
        </button>
        <button className="map-button square" type="button" title="Reset map view" aria-label="Reset map view" onClick={() => mapRef.current && fitView(mapRef.current, view, mode, duration)} disabled={!ready}><Crosshair size={18} /></button>
      </div>
      <div className="map-compass" aria-hidden="true"><span>N</span><i style={{ transform: `rotate(${-bearing}deg)` }} /></div>
      <div className="map-key">
        {showLifts && <span><Cable size={15} /> Ski lifts</span>}
        {demo && showRoutes && <span className="route-key"><Route size={15} /> Demo routes</span>}
      </div>
      <div className="map-attribution">
        <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap contributors</a>
        {(showTerrain || mode === '3d') && <> · <a href="https://github.com/tilezen/joerd/blob/master/docs/attribution.md#digital-terrain-model-over-europe-eu-dem" target="_blank" rel="noreferrer">Copernicus EU-DEM</a></>}
      </div>
    </div>
  )
}
