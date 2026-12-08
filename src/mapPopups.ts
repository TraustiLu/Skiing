import { Popup, type Map as MapInstance, type MapGeoJSONFeature, type MapMouseEvent } from 'maplibre-gl'
import { findLiftStatus, liftKinds, liftRadar, loadLiftReports, openingLabels, resortOpeningReport, resortQueueApp } from './liftStatus'
import type { LiftInfo } from './liftStatus'

const reportTime = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Paris',
})

function externalLink(label: string, url: string) {
  const link = document.createElement('a')
  link.textContent = label
  link.href = url
  link.target = '_blank'
  link.rel = 'noreferrer'
  return link
}

function liftContent(lift: LiftInfo, pinned: boolean) {
  const content = document.createElement('div')
  content.className = 'lift-popup-body'
  const name = document.createElement('strong')
  name.textContent = lift.name ?? 'Unnamed ski lift'
  const kind = document.createElement('p')
  kind.className = 'lift-popup-meta'
  kind.textContent = liftKinds[lift.kind] ?? 'Ski lift'
  const opening = document.createElement('p')
  opening.className = 'lift-popup-opening'
  opening.textContent = 'Checking opening report…'
  const time = document.createElement('p')
  time.className = 'lift-popup-time'
  time.hidden = true
  const queue = document.createElement('p')
  queue.className = 'lift-popup-meta'
  queue.textContent = 'Queue time unavailable'
  content.append(name, kind, opening, time, queue)

  if (pinned) {
    content.setAttribute('role', 'region')
    content.setAttribute('aria-label', 'Ski lift details')
    opening.setAttribute('aria-live', 'polite')
    const links = document.createElement('div')
    links.className = 'lift-popup-links'
    links.append(
      externalLink('Official live openings', resortOpeningReport),
      externalLink('Val d’Isère queue app', resortQueueApp),
    )
    content.append(links)
  }

  void loadLiftReports().then((reports) => {
    const last = findLiftStatus(lift, reports)
    if (!last) {
      opening.textContent = 'Opening status unavailable'
      return
    }
    opening.textContent = last.status ? `${openingLabels[last.status]} at last report` : 'Current opening status unavailable'
    if (last.status) opening.dataset.status = last.status
    time.textContent = `${reportTime.format(last.checkedAt)} local · `
    time.append(pinned ? externalLink('LiftRadar', liftRadar) : 'LiftRadar')
    time.append(' / Lumiplan')
    time.hidden = false
  })

  return content
}

// Check the actual strokes first so a wider lift touch target does not swallow a visible piste.
function hitFeature(map: MapInstance, point: MapMouseEvent['point']) {
  const [visible] = map.queryRenderedFeatures(point, { layers: ['selected-piste', 'pistes', 'pistes-partial', 'lifts'] })
  return visible ?? map.queryRenderedFeatures(point, { layers: ['piste-hitbox', 'lift-hitbox'] })[0]
}

function featureLift(feature: MapGeoJSONFeature): LiftInfo {
  const { name, kind } = feature.properties
  return {
    name: typeof name === 'string' && name.trim() ? name : null,
    kind: typeof kind === 'string' ? kind : '',
  }
}

export function bindFeaturePopups(map: MapInstance, selectPiste: (id: string) => void) {
  const hover = new Popup({ closeButton: false, closeOnClick: false, focusAfterOpen: false, offset: 11, className: 'map-feature-hover' })
  const pinned = new Popup({ closeOnClick: false, focusAfterOpen: false, offset: 10, maxWidth: '245px', className: 'map-lift-popover' })
  let hoverKey = ''
  let touchStart: MapMouseEvent['point'] | undefined
  let lastLiftTap: { point: MapMouseEvent['point']; time: number } | undefined

  function clearHover() {
    if (hoverKey) {
      hover.remove()
      hoverKey = ''
      map.getCanvas().style.cursor = ''
    }
  }

  function openLift(feature: MapGeoJSONFeature, lngLat: MapMouseEvent['lngLat']) {
    pinned.setLngLat(lngLat).setDOMContent(liftContent(featureLift(feature), true))
    if (!pinned.isOpen()) pinned.addTo(map)
  }

  map.on('mousemove', (event) => {
    if (map.isMoving() || pinned.isOpen()) {
      clearHover()
      return
    }
    const feature = hitFeature(map, event.point)
    if (!feature) {
      clearHover()
      return
    }
    const key = feature.source === 'lifts'
      ? `lift:${feature.properties.name}:${feature.properties.kind}`
      : `piste:${feature.properties.pisteId}`
    map.getCanvas().style.cursor = 'pointer'
    if (hoverKey !== key) {
      if (feature.source === 'lifts') hover.setDOMContent(liftContent(featureLift(feature), false))
      else hover.setText(String(feature.properties.name ?? 'Unnamed piste'))
      hoverKey = key
    }
    hover.setLngLat(event.lngLat)
    if (!hover.isOpen()) hover.addTo(map)
  })
  map.on('mouseout', clearHover)
  map.on('movestart', clearHover)
  map.on('touchstart', (event) => {
    lastLiftTap = undefined
    touchStart = event.points.length === 1 ? event.point : undefined
  })
  map.on('touchmove', (event) => {
    if (touchStart && (event.points.length !== 1 || touchStart.dist(event.point) > 8)) touchStart = undefined
  })
  map.on('touchcancel', () => { touchStart = undefined })
  map.on('touchend', (event) => {
    const isTap = touchStart && event.points.length === 1 && touchStart.dist(event.point) <= 8
    touchStart = undefined
    if (!isTap) return
    const feature = hitFeature(map, event.point)
    if (feature?.source !== 'lifts') return
    clearHover()
    openLift(feature, event.lngLat)
    // Some mobile browsers synthesize a click after touchend.
    lastLiftTap = { point: event.point, time: event.originalEvent.timeStamp }
  })
  map.on('click', (event) => {
    const tapAge = lastLiftTap ? event.originalEvent.timeStamp - lastLiftTap.time : Infinity
    if (lastLiftTap && tapAge >= 0 && tapAge < 450 && lastLiftTap.point.dist(event.point) <= 8) return
    const feature = hitFeature(map, event.point)
    clearHover()
    if (feature?.source === 'lifts') {
      openLift(feature, event.lngLat)
      return
    }
    pinned.remove()
    const id = feature?.properties.pisteId
    if (typeof id === 'string') selectPiste(id)
  })

  return {
    close() {
      clearHover()
      pinned.remove()
    },
  }
}
