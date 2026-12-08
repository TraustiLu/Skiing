export const resortOpeningReport = 'https://en.tignes.net/skiing/ski-area/lifts-and-pistes-live-opening'
export const liftRadar = 'https://liftradar.eu/api'
export const resortQueueApp = 'https://www.valdisere.com/en/val-disere/val-disere-ski-app/'

export interface LiftInfo {
  name: string | null
  kind: string
}

export const liftKinds: Readonly<Record<string, string>> = {
  chair_lift: 'Chairlift',
  gondola: 'Gondola',
  cable_car: 'Cable car',
  funicular: 'Funicular',
  magic_carpet: 'Magic carpet',
  't-bar': 'T-bar',
  platter: 'Platter lift',
  drag_lift: 'Drag lift',
  rope_tow: 'Rope tow',
}

export const openingLabels = { open: 'Open', closed: 'Closed', preparation: 'Preparing to open' }
type OpeningStatus = keyof typeof openingLabels | 'unknown'

interface LiftReading {
  name: string
  type: string
  status: OpeningStatus
}

export interface LiftReport {
  checkedAt: number
  lifts: LiftReading[]
}

const resortIds = ['tignes', 'val-d-isere'] as const
const refreshInterval = 60 * 60 * 1000
const maxStatusAge = 8 * refreshInterval
const cacheKey = 'skitrack:lift-reports:v1'
let cached: { retryAt: number; reports: Promise<LiftReport[]> } | undefined

function isReading(value: unknown): value is LiftReading {
  if (!value || typeof value !== 'object') return false
  return 'name' in value && typeof value.name === 'string' &&
    'type' in value && typeof value.type === 'string' &&
    'status' in value && (value.status === 'unknown' || value.status === 'open' ||
      value.status === 'closed' || value.status === 'preparation')
}

export function parseLiftReport(value: unknown, area: string): LiftReport | undefined {
  if (!value || typeof value !== 'object' || !('id' in value) || value.id !== area ||
    !('lifts' in value) || !Array.isArray(value.lifts)) return undefined
  const timestamp = 'status_from' in value && typeof value.status_from === 'string' ? value.status_from
    : 'updated_at' in value && typeof value.updated_at === 'string' ? value.updated_at
      : 'fetched_at' in value && typeof value.fetched_at === 'string' ? value.fetched_at : ''
  const checkedAt = Date.parse(timestamp)
  if (!Number.isFinite(checkedAt)) return undefined
  return { checkedAt, lifts: value.lifts.filter(isReading).map(({ name, type, status }) => ({ name, type, status })) }
}

const normalizedName = (name: string) => name.toLowerCase().normalize('NFD')
  .replace(/\p{Diacritic}/gu, '')
  .replace(/^(?:tcd|tph|tsd|tsf|tke|tkd|tc|ts|tk|tp|tapis|fil neige)\d*\s+/u, '')
  .replace(/^(?:de la |du |des |de |d['’])/u, '')
  .replace(/\s+express$/u, '')
  .replace(/[^a-z0-9]/gu, '')

const nameAliases: Readonly<Record<string, string>> = {
  fontaine: 'fontainefroide',
  grandeparei: 'parei',
  lanche: 'lanches',
  valclaret: 'claret',
  vallondeliseran: 'vallon',
}

const reportTypes: Readonly<Record<string, string>> = {
  chair_lift: 'chairlift',
  gondola: 'gondola',
  cable_car: 'cable_car',
  funicular: 'funicular',
  magic_carpet: 'carpet',
  't-bar': 'drag_lift',
  platter: 'drag_lift',
  drag_lift: 'drag_lift',
  rope_tow: 'drag_lift',
}

export function findLiftStatus(lift: LiftInfo, reports: LiftReport[], now = Date.now()) {
  if (!lift.name) return undefined
  const name = normalizedName(lift.name)
  const matchedName = nameAliases[name] ?? name
  // The operator lists Olympique under its cable-car prefix.
  const type = name === 'olympique' && lift.kind === 'gondola' ? 'cable_car' : reportTypes[lift.kind]
  const matches = reports.flatMap((report) => report.lifts
    .filter((entry) => entry.type === type && normalizedName(entry.name) === matchedName)
    .map(({ status }) => ({ status, checkedAt: report.checkedAt })))
  if (matches.length !== 1) return undefined
  const { status, checkedAt } = matches[0]
  if (status === 'unknown' || checkedAt < now - maxStatusAge || checkedAt > now + 5 * 60 * 1000) {
    return { checkedAt }
  }
  return { status, checkedAt }
}

export function loadLiftReports(): Promise<LiftReport[]> {
  const now = Date.now()
  if (cached && now < cached.retryAt) return cached.reports
  try {
    const stored = JSON.parse(localStorage.getItem(cacheKey) ?? 'null')
    if (stored && typeof stored.savedAt === 'number' && now >= stored.savedAt && now < stored.savedAt + refreshInterval &&
      Array.isArray(stored.reports) && stored.reports.every((report: LiftReport) =>
        Number.isFinite(report?.checkedAt) && Array.isArray(report.lifts) && report.lifts.every(isReading))) {
      cached = { retryAt: stored.savedAt + refreshInterval, reports: Promise.resolve(stored.reports) }
      return cached.reports
    }
  } catch {
    // The in-memory cache also works when browser storage is unavailable.
  }
  const reports = Promise.all(resortIds.map(async (area) => {
    try {
      const response = await fetch(`https://liftradar.eu/json/fr/${area}.details.json`, {
        signal: AbortSignal.timeout(6000),
      })
      if (response.ok) return parseLiftReport(await response.json(), area)
    } catch {
      // Each resort can fail independently. The popup links to the official report.
    }
    return undefined
  })).then((results) => {
    const available = results.filter((result): result is LiftReport => result !== undefined)
    try { localStorage.setItem(cacheKey, JSON.stringify({ savedAt: now, reports: available })) } catch { /* Memory cache is enough. */ }
    return available
  })
  cached = { retryAt: now + refreshInterval, reports }
  return reports
}
