import { useState } from 'react'
import { ArrowDownToLine, CalendarDays, ChevronDown, FlaskConical, Gauge, HeartPulse, Moon, Route, Trophy } from 'lucide-react'
import { demoCompetition, demoDays, demoSkiers, metrics, rankCompetition } from './leaderboard'
import type { MetricId } from './leaderboard'

const metricChoices = [
  { id: 'speed', icon: Gauge, tone: 'blue' },
  { id: 'distance', icon: Route, tone: 'green' },
  { id: 'descent', icon: ArrowDownToLine, tone: 'blue' },
  { id: 'heartRate', icon: HeartPulse, tone: 'rose' },
  { id: 'sleep', icon: Moon, tone: 'violet' },
] as const

const scoreText = (score: number, precision: number) => score.toLocaleString('en', {
  minimumFractionDigits: precision,
  maximumFractionDigits: precision,
})

export default function Competition({ demo, onShowDemo }: { demo: boolean; onShowDemo: () => void }) {
  const [metric, setMetric] = useState<MetricId>('distance')
  const [day, setDay] = useState('')

  if (!demo) {
    return (
      <section className="card competition-empty">
        <span className="card-icon"><Trophy size={20} /></span>
        <h2>No competition results yet</h2>
        <p>Show the demo leaderboard to preview performance rankings.</p>
        <button type="button" className="outline-button" onClick={onShowDemo}>Show demo leaderboard</button>
      </section>
    )
  }

  const selected = metrics[metric]
  const ranking = rankCompetition(demoCompetition, metric, day)
  return (
    <div className="competition">
      <div className="competition-filters">
        <span className="competition-demo"><FlaskConical size={17} /> Synthetic ski trip · 24–26 Jan 2026</span>
        <label className="resort-select">
          <CalendarDays size={17} className="resort-pin" />
          <select aria-label="Leaderboard period" value={day} onChange={(event) => setDay(event.target.value)}>
            <option value="">Entire demo trip</option>
            {demoDays.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
          </select>
          <ChevronDown size={16} className="select-chevron" />
        </label>
      </div>
      <div className="competition-metrics" role="group" aria-label="Rank by performance metric">
        {metricChoices.map(({ id, icon: Icon, tone }) => (
          <button type="button" className="metric-choice" key={id} aria-pressed={metric === id} onClick={() => setMetric(id)}>
            <span className={`card-icon metric-icon tone-${tone}`}><Icon size={18} /></span>
            <span>{metrics[id].label}</span>
          </button>
        ))}
      </div>
      <section className="card leaderboard" aria-labelledby="leaderboard-title">
        <header className="leaderboard-heading">
          <span className="card-icon"><Trophy size={19} /></span>
          <div><h2 id="leaderboard-title">{selected.label}</h2><p>{selected.description}</p></div>
        </header>
        <table>
          <thead><tr><th scope="col">Rank</th><th scope="col">Skier</th><th scope="col">Result</th></tr></thead>
          <tbody>
            {ranking.map(({ skierId, score, rank }) => {
              const { name, color } = demoSkiers.find((skier) => skier.id === skierId)!
              const initials = name.split(' ').map((part) => part[0]).join('')
              return (
                <tr key={skierId}>
                  <td><span className={`ranking-number ${rank === 1 ? 'ranking-number--first' : ''}`}>{rank}</span></td>
                  <th scope="row"><span className="ranking-skier"><span className={`ranking-avatar tone-${color}`} aria-hidden="true">{initials}</span>{name}</span></th>
                  <td className="ranking-score"><strong>{scoreText(score, selected.precision)}</strong> <span>{selected.unit}</span></td>
                </tr>
              )
            })}
          </tbody>
        </table>
        <p className="leaderboard-foot">Rankings use available demo measurements. Tied results share a rank.</p>
      </section>
    </div>
  )
}
