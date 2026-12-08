import type { Map as MapInstance } from 'maplibre-gl'

export function bindShiftDrag(map: MapInstance) {
  const canvas = map.getCanvas()
  let drag: { pointerId: number; x: number; y: number; bearing: number; pitch: number } | undefined
  let suppressClick = false

  function start(event: PointerEvent) {
    suppressClick = false
    if (event.pointerType !== 'mouse' || event.button !== 0 || !event.shiftKey) return
    // Cancel the compatibility mousedown so MapLibre's normal pan handler stays idle.
    event.preventDefault()
    map.stop()
    suppressClick = true
    drag = {
      pointerId: event.pointerId, x: event.clientX, y: event.clientY,
      bearing: map.getBearing(), pitch: map.getPitch(),
    }
    canvas.setPointerCapture(event.pointerId)
    canvas.classList.add('map-shift-rotating')
  }

  function move(event: PointerEvent) {
    if (!drag || event.pointerId !== drag.pointerId) return
    map.jumpTo({
      bearing: drag.bearing + (event.clientX - drag.x) * 0.6,
      pitch: drag.pitch - (event.clientY - drag.y) * 0.4,
    })
  }

  function stop(event: PointerEvent) {
    if (!drag || event.pointerId !== drag.pointerId) return
    if (canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId)
    canvas.classList.remove('map-shift-rotating')
    drag = undefined
  }

  function preventSelection(event: MouseEvent) {
    if (!suppressClick || !event.detail) return
    suppressClick = false
    event.stopPropagation()
  }

  canvas.addEventListener('pointerdown', start)
  canvas.addEventListener('pointermove', move)
  canvas.addEventListener('pointerup', stop)
  canvas.addEventListener('pointercancel', stop)
  canvas.addEventListener('lostpointercapture', stop)
  canvas.addEventListener('click', preventSelection, true)
  return () => {
    canvas.removeEventListener('pointerdown', start)
    canvas.removeEventListener('pointermove', move)
    canvas.removeEventListener('pointerup', stop)
    canvas.removeEventListener('pointercancel', stop)
    canvas.removeEventListener('lostpointercapture', stop)
    canvas.removeEventListener('click', preventSelection, true)
  }
}
