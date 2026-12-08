export const metrics = {
  speed: { label: 'Top speed', unit: 'km/h', precision: 1, total: false, description: 'Highest recorded skiing speed in the selected period.' },
  distance: { label: 'Distance covered', unit: 'km', precision: 1, total: true, description: 'Total downhill skiing distance in the selected period.' },
  descent: { label: 'Vertical descent', unit: 'm', precision: 0, total: true, description: 'Total downhill elevation loss in the selected period.' },
  heartRate: { label: 'Peak heart rate', unit: 'bpm', precision: 0, total: false, description: 'Highest recorded heart rate while skiing.' },
  sleep: { label: 'Sleep score', unit: '/ 100', precision: 0, total: false, description: 'Highest nightly score in the selected period, on a shared 100-point scale.' },
} as const

export type MetricId = keyof typeof metrics

export interface CompetitionRecord {
  skierId: string
  day: string
  measurements: Partial<Record<MetricId, number>>
}

export const demoSkiers = [
  { id: 'alice', name: 'Alice Laurent', color: 'blue' },
  { id: 'emma', name: 'Emma Dubois', color: 'rose' },
  { id: 'leo', name: 'Léo Martin', color: 'green' },
  { id: 'maya', name: 'Maya Bernard', color: 'violet' },
] as const

export const demoDays = [
  { id: '2026-01-24', label: '24 Jan 2026' },
  { id: '2026-01-25', label: '25 Jan 2026' },
  { id: '2026-01-26', label: '26 Jan 2026' },
] as const

// These numbers are synthetic examples for the demo leaderboard. Nothing was recorded or imported.
export const demoCompetition: CompetitionRecord[] = [
  { skierId: 'alice', day: '2026-01-24', measurements: { speed: 48.2, distance: 23.6, descent: 2234, heartRate: 155, sleep: 86 } },
  { skierId: 'alice', day: '2026-01-25', measurements: { speed: 51.4, distance: 28.1, descent: 2715, heartRate: 162, sleep: 88 } },
  { skierId: 'alice', day: '2026-01-26', measurements: { speed: 46.7, distance: 24.9, descent: 2398, heartRate: 156, sleep: 83 } },
  { skierId: 'emma', day: '2026-01-24', measurements: { speed: 42.8, distance: 27.1, descent: 2523, heartRate: 148, sleep: 89 } },
  { skierId: 'emma', day: '2026-01-25', measurements: { speed: 48.4, distance: 30.6, descent: 3089, heartRate: 158, sleep: 90 } },
  { skierId: 'emma', day: '2026-01-26', measurements: { speed: 47.9, distance: 22.4, descent: 2088, heartRate: 150, sleep: 92 } },
  { skierId: 'leo', day: '2026-01-24', measurements: { speed: 56.9, distance: 19.8, descent: 1962, heartRate: 154 } },
  { skierId: 'leo', day: '2026-01-25', measurements: { speed: 50.7, distance: 25.3, descent: 2527, heartRate: 160 } },
  { skierId: 'leo', day: '2026-01-26', measurements: { speed: 54.2, distance: 23.3, descent: 2324, heartRate: 157 } },
  { skierId: 'maya', day: '2026-01-24', measurements: { speed: 49.6, distance: 26.4, descent: 2732, heartRate: 167, sleep: 76 } },
  { skierId: 'maya', day: '2026-01-25', measurements: { speed: 56.9, distance: 28.8, descent: 3106, heartRate: 166, sleep: 84 } },
  { skierId: 'maya', day: '2026-01-26', measurements: { speed: 48.8, distance: 21.9, descent: 2164, heartRate: 170, sleep: 82 } },
]

export function rankCompetition(records: CompetitionRecord[], metric: MetricId, day?: string) {
  const { total, precision } = metrics[metric]
  const scores = new Map<string, number>()
  for (const { skierId, day: recordDay, measurements } of records) {
    if (day && recordDay !== day) continue
    const value = measurements[metric]
    if (value === undefined || !Number.isFinite(value)) continue
    const previous = scores.get(skierId)
    const aggregate = previous === undefined ? value : total ? previous + value : Math.max(previous, value)
    scores.set(skierId, aggregate)
  }
  const ordered = [...scores.entries()]
    .map(([skierId, score]) => ({ skierId, score: Number(score.toFixed(precision)) }))
    .sort((a, b) => b.score - a.score || a.skierId.localeCompare(b.skierId))
  let rank = 0
  return ordered.map((entry, index) => {
    if (entry.score !== ordered[index - 1]?.score) rank = index + 1
    return { ...entry, rank }
  })
}
