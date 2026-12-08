import type { Feature, FeatureCollection, LineString, Polygon, Position } from 'geojson'

export const difficultyOrder = ['green', 'blue', 'red', 'black', 'unknown'] as const
export type Difficulty = typeof difficultyOrder[number]
export const difficulties: Record<Difficulty, { label: string; color: string }> = {
  green: { label: 'Green', color: '#198d65' },
  blue: { label: 'Blue', color: '#2d68d6' },
  red: { label: 'Red', color: '#d44755' },
  black: { label: 'Black', color: '#303849' },
  unknown: { label: 'Unrated', color: '#65728e' },
}

export const statuses = ['completed', 'partial', 'unvisited'] as const
export type PisteStatus = typeof statuses[number]
export const statusLabels = {
  completed: 'Completed',
  partial: 'Partially ridden',
  unvisited: 'Unvisited',
} satisfies Record<PisteStatus, string>
export const completionThreshold = 0.8

type MappedPiste = Feature<LineString, { name: string | null; osmDifficulty: string | null }> & { id: string }

export interface ResortData {
  osmTimestamp: string
  terrainCorners: [[number, number], [number, number], [number, number], [number, number]]
  elevation: { minzoom: number; maxzoom: number }
  pistes: MappedPiste[]
  lifts: Feature<LineString, { name: string | null; kind: string }>[]
  roads: Feature<LineString>[]
  water: Feature<Polygon>[]
  places: Array<{ name: string; coordinates: [number, number]; kind: 'peak' | 'village'; elevation: string | null }>
}

export interface Piste {
  id: string
  name: string
  osmDifficulty: string | null
  difficulty: Difficulty
  coordinates: Position[]
  lengthMeters: number
  status: PisteStatus
  coverage: number
  descents: DemoDescent[]
}

export interface DemoDescent {
  pisteId: string
  coverage: number
}

export interface DemoActivity {
  id: string
  name: string
  date: string
  descents: DemoDescent[]
}

export type DifficultyFilter = Difficulty | 'all'
export type StatusFilter = PisteStatus | 'all'

export const resort = {
  name: 'Tignes & Val d’Isère',
  location: 'Savoie, France',
  bounds: [[6.865, 45.407], [7.040, 45.527]] as [[number, number], [number, number]],
  tripDates: '23–29 January 2027',
}

export const mapViews = {
  resort: { label: resort.name, bounds: resort.bounds },
  tignes: { label: 'Tignes', bounds: [[6.874, 45.411], [6.935, 45.522]] },
  val: { label: 'Val d’Isère ski area', bounds: [[6.917, 45.414], [7.039, 45.496]] },
  valTown: { label: 'Val d’Isère town', bounds: [[6.963, 45.443], [6.990, 45.457]] },
} satisfies Record<string, { label: string; bounds: [[number, number], [number, number]] }>

export type MapView = keyof typeof mapViews
export type MapMode = '2d' | '3d'
export const dataUrl = `${import.meta.env?.BASE_URL ?? '/'}data/`

export function difficultyOf(value: string | null): Difficulty {
  switch (value) {
    case 'novice': return 'green'
    case 'easy': return 'blue'
    case 'intermediate': return 'red'
    case 'advanced':
    case 'expert':
    case 'extreme': return 'black'
    default: return 'unknown'
  }
}

const radians = (degrees: number) => degrees * Math.PI / 180

function distanceMeters([lon1, lat1]: Position, [lon2, lat2]: Position) {
  const haversine = Math.sin(radians(lat2 - lat1) / 2) ** 2 +
    Math.cos(radians(lat1)) * Math.cos(radians(lat2)) * Math.sin(radians(lon2 - lon1) / 2) ** 2
  return 12_742_000 * Math.asin(Math.sqrt(Math.min(1, haversine)))
}

function lengthMeters(path: Position[]) {
  let length = 0
  for (let i = 1; i < path.length; i++) length += distanceMeters(path[i - 1], path[i])
  return length
}

export function statusOf(coverage: number): PisteStatus {
  if (coverage >= completionThreshold) return 'completed'
  if (coverage > 0) return 'partial'
  return 'unvisited'
}

export function buildPistes(data: ResortData, activities: DemoActivity[]): Piste[] {
  const history = new Map<string, DemoDescent[]>()
  for (const activity of activities) {
    for (const descent of activity.descents) {
      const current = history.get(descent.pisteId) ?? []
      current.push(descent)
      history.set(descent.pisteId, current)
    }
  }
  return data.pistes.map(({ id, properties, geometry }) => {
    const descents = history.get(id) ?? []
    const coverage = Math.max(0, ...descents.map((descent) => descent.coverage))
    return {
      id,
      name: properties.name || 'Unnamed piste',
      osmDifficulty: properties.osmDifficulty,
      difficulty: difficultyOf(properties.osmDifficulty),
      coordinates: geometry.coordinates,
      lengthMeters: lengthMeters(geometry.coordinates),
      coverage,
      status: statusOf(coverage),
      descents,
    }
  })
}

export function filterPistes(pistes: Piste[], difficulty: DifficultyFilter, status: StatusFilter, query: string) {
  const normalize = (value: string) => value.toLocaleLowerCase().normalize('NFD')
    .replace(/\p{Diacritic}/gu, '').replace(/[’‘]/g, "'")
  const search = normalize(query.trim())
  return pistes.filter((piste) => (
    (difficulty === 'all' || piste.difficulty === difficulty) &&
    (status === 'all' || piste.status === status) &&
    (!search || normalize(piste.name).includes(search))
  ))
}

export function summarize(pistes: Piste[]) {
  const breakdown = difficultyOrder.map((difficulty) => {
    const group = pistes.filter((piste) => piste.difficulty === difficulty)
    return { difficulty, total: group.length, completed: group.filter((piste) => piste.status === 'completed').length }
  })
  const completed = breakdown.reduce((count, row) => count + row.completed, 0)
  const partial = pistes.filter((piste) => piste.status === 'partial').length
  return { breakdown, completed, partial, percent: pistes.length ? Math.round(completed / pistes.length * 100) : 0 }
}

export function formatDistance(meters: number) {
  return meters >= 1000 ? `${(meters / 1000).toFixed(1)} km` : `${Math.round(meters)} m`
}

export function collection<T extends Feature>(features: T[]): FeatureCollection<T['geometry'], T['properties']> {
  return { type: 'FeatureCollection', features }
}

export function pisteFeatures(pistes: Piste[]) {
  return collection(pistes.map((piste): Feature<LineString> => ({
    type: 'Feature',
    id: piste.id,
    geometry: { type: 'LineString', coordinates: piste.coordinates },
    properties: {
      pisteId: piste.id,
      name: piste.name,
      difficulty: piste.difficulty,
      color: difficulties[piste.difficulty].color,
      status: piste.status,
    },
  })))
}

export function demoRoute(piste: Piste): Feature<LineString> {
  const path = [piste.coordinates[0]]
  const coveredMeters = piste.lengthMeters * piste.coverage
  let traversed = 0
  for (let i = 1; i < piste.coordinates.length; i++) {
    const start = piste.coordinates[i - 1]
    const end = piste.coordinates[i]
    const segment = distanceMeters(start, end)
    if (traversed + segment > coveredMeters) {
      const fraction = (coveredMeters - traversed) / segment
      path.push([start[0] + (end[0] - start[0]) * fraction, start[1] + (end[1] - start[1]) * fraction])
      break
    }
    path.push(end)
    traversed += segment
  }
  return { type: 'Feature', geometry: { type: 'LineString', coordinates: path }, properties: {} }
}
