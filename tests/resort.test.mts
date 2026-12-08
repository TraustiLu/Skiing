import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { PNG } from 'pngjs'
import { demoActivities } from '../src/demo.ts'
import { buildPistes, demoRoute, difficultyOf, filterPistes, statusOf, summarize } from '../src/resort.ts'
import type { ResortData } from '../src/resort.ts'

const data: ResortData = JSON.parse(readFileSync(new URL('../public/data/tignes-val-disere.json', import.meta.url), 'utf8'))
const demoPistes = buildPistes(data, demoActivities)

test('the town snapshot contains mapped streets and building footprints', () => {
  const town = JSON.parse(readFileSync(new URL('../public/data/val-disere-town.geojson', import.meta.url), 'utf8'))
  assert.equal(town.type, 'FeatureCollection')
  assert.ok(town.features.filter((feature) => feature.properties.kind === 'building' && feature.geometry.type === 'Polygon').length > 500)
  assert.ok(town.features.filter((feature) => feature.properties.kind === 'street' && feature.geometry.type === 'LineString').length > 100)
  assert.ok(data.places.some(({ name }) => name === "Val-d'Isère"))
})

test('overview and detail 3D tiles encode real mountain elevation', () => {
  function elevationAt([lon, lat]: number[], zoom: number) {
    const dimension = 2 ** zoom
    const x = dimension * (lon + 180) / 360
    const y = dimension * (1 - Math.asinh(Math.tan(lat * Math.PI / 180)) / Math.PI) / 2
    const tileX = Math.floor(x), tileY = Math.floor(y)
    const png = PNG.sync.read(readFileSync(new URL(`../public/data/elevation/${zoom}/${tileX}/${tileY}.png`, import.meta.url)))
    const row = Math.floor((y - tileY) * png.height), column = Math.floor((x - tileX) * png.width)
    const pixel = (row * png.width + column) * 4
    return png.data[pixel] * 256 + png.data[pixel + 1] + png.data[pixel + 2] / 256 - 32768
  }
  const town = data.places.find(({ name }) => name === "Val-d'Isère")
  const peak = data.places.find(({ name }) => name === 'Grande Motte')
  assert.ok(town && peak)
  const townElevation = elevationAt(town.coordinates, data.elevation.maxzoom)
  const peakElevation = elevationAt(peak.coordinates, data.elevation.maxzoom)
  assert.ok(townElevation > 1700 && townElevation < 2000, `Town elevation: ${townElevation}`)
  assert.ok(peakElevation > townElevation + 1500, `Peak elevation: ${peakElevation}`)
  assert.ok(elevationAt(peak.coordinates, data.elevation.minzoom) > 2500)
})

test('the bundled resort contains real OSM geometry and valid demo references', () => {
  const ids = new Set(data.pistes.map((piste) => piste.id))
  assert.equal(ids.size, data.pistes.length)
  assert.ok(ids.size > 300)
  assert.ok(data.lifts.length > 50)
  assert.equal(data.terrainCorners.length, 4)
  for (const piste of data.pistes) {
    assert.match(piste.id, /^osm-way-\d+$/)
    assert.ok(piste.geometry.coordinates.length >= 2)
    assert.ok(piste.geometry.coordinates.every(([lon, lat]) => lon > 6.7 && lon < 7.2 && lat > 45.3 && lat < 45.6))
  }
  for (const { descents } of demoActivities) {
    for (const { pisteId, coverage } of descents) {
      assert.ok(ids.has(pisteId), `Missing demo way ${pisteId}`)
      assert.ok(coverage > 0 && coverage <= 1)
    }
  }
})

test('the 80% demo threshold preserves partial and repeated descents', () => {
  assert.equal(statusOf(0), 'unvisited')
  assert.equal(statusOf(0.7999), 'partial')
  assert.equal(statusOf(0.8), 'completed')
  assert.equal(demoPistes.find((piste) => piste.name === 'Verte' && piste.descents.length === 2)?.coverage, 1)
  const summary = summarize(demoPistes)
  assert.equal(summary.completed, 46)
  assert.equal(summary.partial, 9)
  assert.equal(summary.breakdown.reduce((count, row) => count + row.total, 0), data.pistes.length)
})

test('difficulty, completion and accent-insensitive search combine', () => {
  assert.equal(difficultyOf('advanced'), 'black')
  assert.equal(difficultyOf(null), 'unknown')
  const results = filterPistes(demoPistes, 'blue', 'completed', ' genepy ')
  assert.ok(results.length > 0)
  assert.ok(results.every((piste) => piste.difficulty === 'blue' && piste.status === 'completed'))
  assert.equal(filterPistes(demoPistes, 'black', 'completed', 'genepy').length, 0)
})

test('the partial demo trace stops before the end of the mapped way', () => {
  const partial = demoPistes.find((piste) => piste.status === 'partial')
  assert.ok(partial)
  const trace = demoRoute(partial).geometry.coordinates
  assert.deepEqual(trace[0], partial.coordinates[0])
  assert.notDeepEqual(trace.at(-1), partial.coordinates.at(-1))
  assert.ok(trace.length >= 2)
})

test('disabling demo activity leaves all map geometries and clears demo history', () => {
  const resortOnly = buildPistes(data, [])
  assert.equal(resortOnly.length, demoPistes.length)
  assert.equal(summarize(resortOnly).completed, 0)
  assert.ok(resortOnly.every((piste) => piste.status === 'unvisited' && piste.descents.length === 0))
})
