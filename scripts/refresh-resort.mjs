import { access, mkdir, readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { PNG } from 'pngjs'
import sharp from 'sharp'

const cache = resolve('.data-cache')
const output = resolve('public/data')
const zoom = 13
const scale = 2 ** zoom
const tileSize = 256
const extent = { west: 6.785, east: 7.12, north: 45.591, south: 45.345 }
const pistesBbox = '45.401,6.852,45.537,7.043'
const contextBbox = '45.36,6.80,45.58,7.10'
const query = `
[out:json][timeout:60];
(
  way["piste:type"~"(^|;)downhill(;|$)"]["area"!="yes"](${pistesBbox});
  way["aerialway"]["aerialway"!~"^(station|pylon|goods|zip_line)$"](${pistesBbox});
  way["natural"="water"](${contextBbox});
  relation["natural"="water"]["type"="multipolygon"]["name"](${contextBbox});
  way["highway"~"^(primary|secondary|tertiary)$"](${contextBbox});
  node["place"~"^(town|village|hamlet)$"]["name"](${pistesBbox});
  node["natural"="peak"]["name"~"Grande Motte|Grande Sassière|Bellevarde|Mont Pourri|Tsanteléina"](${contextBbox});
);
out geom;
`

async function download(url, filename, contentType, fresh = false) {
  const path = resolve(cache, filename)
  if (!fresh) {
    try {
      await access(path)
      return await readFile(path)
    } catch (error) {
      if (error.code !== 'ENOENT') throw error
    }
  }
  const response = await fetch(url, {
    headers: { 'User-Agent': 'SkiTrack/0.1 (https://github.com/TraustiLu/Skiing)' },
    signal: AbortSignal.timeout(90_000),
  })
  if (!response.ok || !response.headers.get('content-type')?.includes(contentType)) {
    throw new Error(`Unexpected response from ${new URL(url).hostname}: ${response.status} (expected ${contentType})`)
  }
  const data = Buffer.from(await response.arrayBuffer())
  await writeFile(path, data)
  return data
}

const rounded = (value) => Number(value.toFixed(5))
const points = (geometry) => geometry.map(({ lon, lat }) => [rounded(lon), rounded(lat)])
const feature = (type, coordinates, properties) => ({
  type: 'Feature',
  geometry: { type, coordinates },
  properties,
})
const samePoint = (first, last) => first[0] === last[0] && first[1] === last[1]
const closed = (ring) => ring.length >= 4 && samePoint(ring[0], ring.at(-1))

function ringsFromMembers(members, role) {
  const lines = members.filter((member) => member.role === role && member.geometry?.length > 1)
    .map((member) => points(member.geometry))
  const rings = []
  while (lines.length) {
    const ring = lines.pop()
    while (!samePoint(ring[0], ring.at(-1))) {
      const end = ring.at(-1)
      const index = lines.findIndex((line) => samePoint(line[0], end) || samePoint(line.at(-1), end))
      if (index < 0) break
      const [line] = lines.splice(index, 1)
      if (!samePoint(line[0], end)) line.reverse()
      ring.push(...line.slice(1))
    }
    if (closed(ring)) rings.push(ring)
  }
  return rings
}

function containsPoint(ring, [x, y]) {
  let inside = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i]
    const [xj, yj] = ring[j]
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside
  }
  return inside
}

function buildGeometries(elements) {
  const pistes = [], lifts = [], water = [], roads = [], places = []
  const retired = (tags) => tags.disused === 'yes' || tags.abandoned === 'yes' || tags.construction === 'yes'
  for (const { id, type, geometry, tags = {}, members, lon, lat } of elements) {
    if (type === 'node') {
      places.push({ name: tags['name:fr'] || tags.name, coordinates: [rounded(lon), rounded(lat)],
        kind: tags.natural === 'peak' ? 'peak' : 'village', elevation: tags.ele ?? null })
      continue
    }
    if (type === 'relation') {
      const holes = ringsFromMembers(members, 'inner')
      for (const ring of ringsFromMembers(members, 'outer')) {
        water.push(feature('Polygon', [ring, ...holes.filter((hole) => containsPoint(ring, hole[0]))], {}))
      }
      continue
    }
    if (!geometry || geometry.length < 2) continue
    const coordinates = points(geometry)
    if (tags['piste:type']?.split(';').includes('downhill') && tags['piste:difficulty'] !== 'freeride' && !retired(tags)) {
      pistes.push({
        ...feature('LineString', coordinates, {
          name: tags['piste:name'] || tags.name || null,
          osmDifficulty: tags['piste:difficulty'] || null,
        }),
        id: `osm-way-${id}`,
      })
    }
    if (tags.aerialway && !retired(tags)) {
      lifts.push(feature('LineString', coordinates, { name: tags.name || null, kind: tags.aerialway }))
    }
    if (tags.highway) roads.push(feature('LineString', coordinates, {}))
    if (tags.natural === 'water' && closed(coordinates)) water.push(feature('Polygon', [coordinates], {}))
  }
  if (pistes.filter((piste) => piste.properties.name).length < 30 || lifts.length < 20) {
    throw new Error('The OpenStreetMap response is incomplete. Keeping the last bundled snapshot.')
  }
  return { pistes, lifts, water, roads, places }
}

const tileX = (lon) => (lon + 180) / 360 * scale * tileSize
const tileY = (lat) => (1 - Math.asinh(Math.tan(lat * Math.PI / 180)) / Math.PI) / 2 * scale * tileSize
const toLon = (x) => x / (scale * tileSize) * 360 - 180
const toLat = (y) => Math.atan(Math.sinh(Math.PI * (1 - 2 * y / (scale * tileSize)))) * 180 / Math.PI

async function buildTerrain() {
  const left = Math.floor(tileX(extent.west)), top = Math.floor(tileY(extent.north))
  const right = Math.ceil(tileX(extent.east)), bottom = Math.ceil(tileY(extent.south))
  const width = right - left, height = bottom - top
  const elevations = new Float32Array(width * height)
  const terrain = new PNG({ width, height })
  const tiles = []

  for (let y = Math.floor(top / tileSize); y <= Math.floor((bottom - 1) / tileSize); y++) {
    for (let x = Math.floor(left / tileSize); x <= Math.floor((right - 1) / tileSize); x++) {
      tiles.push({ x, y })
    }
  }
  // Keep the number of simultaneous public tile requests small.
  for (let index = 0; index < tiles.length; index += 6) {
    await Promise.all(tiles.slice(index, index + 6).map(async ({ x, y }) => {
      const filename = `terrain-${zoom}-${x}-${y}.png`
      const tile = PNG.sync.read(await download(
        `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${zoom}/${x}/${y}.png`, filename, 'image/png',
      ))
      const offsetX = x * tileSize - left, offsetY = y * tileSize - top
      for (let row = Math.max(0, -offsetY); row < Math.min(tileSize, height - offsetY); row++) {
        for (let col = Math.max(0, -offsetX); col < Math.min(tileSize, width - offsetX); col++) {
          const pixel = (row * tileSize + col) * 4
          elevations[(row + offsetY) * width + col + offsetX] =
            tile.data[pixel] * 256 + tile.data[pixel + 1] + tile.data[pixel + 2] / 256 - 32768
        }
      }
    }))
  }

  const clamp = (value, min, max) => Math.min(max, Math.max(min, value))
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const index = y * width + x
      const dx = (elevations[y * width + Math.min(x + 1, width - 1)] - elevations[y * width + Math.max(x - 1, 0)]) / 21
      const dy = (elevations[Math.min(y + 1, height - 1) * width + x] - elevations[Math.max(y - 1, 0) * width + x]) / 21
      const light = (0.50 * dx + 0.46 * dy + 0.74) / Math.hypot(dx, dy, 1)
      const snow = clamp((elevations[index] - 1650) / 1750, 0, 1)
      const contour = Math.abs(elevations[index] - Math.round(elevations[index] / 140) * 140)
      const contourShade = contour < 4 ? (4 - contour) * 0.8 : 0
      const shade = Math.round(clamp((light - 0.64) * 67, -54, 17) + snow * 19 - contourShade)
      terrain.data[index * 4] = clamp(225 + shade, 0, 255)
      terrain.data[index * 4 + 1] = clamp(231 + shade * 0.82, 0, 255)
      terrain.data[index * 4 + 2] = clamp(240 + shade * 0.63, 0, 255)
      terrain.data[index * 4 + 3] = 255
    }
  }
  const corners = [
    [toLon(left), toLat(top)], [toLon(right), toLat(top)],
    [toLon(right), toLat(bottom)], [toLon(left), toLat(bottom)],
  ]
  const image = await sharp(terrain.data, { raw: { width, height, channels: 4 } }).webp({ quality: 87 }).toBuffer()
  return { image, corners }
}

await mkdir(cache, { recursive: true })
await mkdir(output, { recursive: true })
const osmUrl = new URL(process.env.SKITRACK_OVERPASS || 'https://overpass-api.de/api/interpreter')
osmUrl.searchParams.set('data', query)
const raw = JSON.parse(await download(osmUrl, 'resort-overpass.json', 'json', process.argv.includes('--fresh')))
if (raw.remark) throw new Error(raw.remark)
const geometries = buildGeometries(raw.elements)
const { image, corners } = await buildTerrain()
await writeFile(resolve(output, 'terrain.webp'), image)
await writeFile(resolve(output, 'tignes-val-disere.json'), JSON.stringify({
  osmTimestamp: raw.osm3s.timestamp_osm_base,
  terrainCorners: corners,
  ...geometries,
}))
console.log(`Bundled ${geometries.pistes.length} piste ways and ${geometries.lifts.length} lift ways.`)
