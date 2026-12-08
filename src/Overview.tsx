import { CalendarDays, Check, ChevronRight, Flag, MapPin, Mountain, X } from 'lucide-react'
import type { Difficulty, Piste } from './resort'
import { completionThreshold, dataUrl, difficulties, formatDistance, resort, statusLabels, summarize } from './resort'

export function DifficultyDot({ difficulty }: { difficulty: Difficulty }) {
  return <i className="difficulty-dot" style={{ backgroundColor: difficulties[difficulty].color }} aria-hidden="true" />
}

export function ProgressCard({ pistes, demo, onDifficulty }: {
  pistes: Piste[]
  demo: boolean
  onDifficulty?: (difficulty: Difficulty) => void
}) {
  const { breakdown, completed, partial, percent } = summarize(pistes)
  return (
    <section className="card progress-card" aria-labelledby="progress-title">
      <header className="card-heading">
        <span className="card-icon"><Flag size={17} /></span>
        <div><h2 id="progress-title">Resort progress</h2><p>{demo ? 'Demo exploration' : 'Mapped resort segments'}</p></div>
      </header>
      <div className="progress-overview">
        <div className="progress-ring" aria-hidden="true">
          <svg width="86" height="86" viewBox="0 0 86 86">
            <circle className="ring-track" cx="43" cy="43" r="35" fill="none" strokeWidth="7" />
            <circle className="ring-fill" cx="43" cy="43" r="35" fill="none" strokeWidth="7"
              pathLength="100" strokeDasharray={`${percent} 100`} strokeLinecap="round" transform="rotate(-90 43 43)" />
          </svg>
          <strong>{percent}%</strong>
        </div>
        <div><strong className="progress-tally">{completed}<small> / {pistes.length}</small></strong><p>Segments completed</p></div>
      </div>
      <div className="difficulty-breakdown">
        {breakdown.filter((row) => row.total > 0).map(({ difficulty, total, completed: count }) => {
          const label = difficulties[difficulty].label
          const style = { width: `${count / total * 100}%`, backgroundColor: difficulties[difficulty].color }
          const content = <><DifficultyDot difficulty={difficulty} /><span>{label}</span><span className="difficulty-bar"><i style={style} /></span><span className="difficulty-count">{count}/{total}</span></>
          return onDifficulty
            ? <button type="button" className="difficulty-row" key={difficulty} aria-label={`Filter ${label} pistes, ${count} of ${total} completed`} onClick={() => onDifficulty(difficulty)}>{content}</button>
            : <div className="difficulty-row" key={difficulty}>{content}</div>
        })}
      </div>
      <p className="progress-foot">{partial} partially ridden · {Math.round(completionThreshold * 100)}% coverage to complete</p>
    </section>
  )
}

export function TripCard({ detail = false }: { detail?: boolean }) {
  return (
    <section className={`card trip-card ${detail ? 'trip-card--detail' : ''}`} aria-label="January 2027 ski trip">
      <div className="trip-cover" style={{ backgroundImage: `linear-gradient(180deg, #162b4c16 10%, #091b37e8 100%), url("${dataUrl}../images/tignes.webp")` }}>
        <span className="trip-kicker"><CalendarDays size={13} /> January 2027</span>
        <h2>{resort.name}</h2>
        <a className="photo-credit" href="https://commons.wikimedia.org/wiki/File:Tignes.JPG" target="_blank" rel="noreferrer" aria-label="Tignes trip photo by Nopple, CC0">Photo</a>
      </div>
      <div className="trip-footer">
        <div><span className="trip-caption">{detail ? 'Planned dates' : 'Upcoming trip'}</span><strong>{resort.tripDates}</strong></div>
        {detail
          ? <a className="subtle-link" href="#explore"><MapPin size={16} /> Explore resort</a>
          : <a className="trip-link" href="#trips" aria-label="View trip details" title="View trip details"><ChevronRight size={19} /></a>}
      </div>
    </section>
  )
}

export function PisteDetail({ piste, demo, onClose }: { piste: Piste; demo: boolean; onClose: () => void }) {
  return (
    <section className="card piste-detail" aria-labelledby="piste-detail-title" aria-live="polite">
      <header className="card-heading">
        <span className="card-icon"><Mountain size={18} /></span>
        <div><p>Selected piste segment</p><h2 id="piste-detail-title">{piste.name}</h2></div>
        <button className="icon-button close-detail" type="button" aria-label="Close piste details" onClick={onClose}><X size={18} /></button>
      </header>
      <div className="detail-badges">
        <span className="detail-chip"><DifficultyDot difficulty={piste.difficulty} /> {difficulties[piste.difficulty].label}</span>
        <span className={`status-tag status-tag--${piste.status}`}>{piste.status === 'completed' && <Check size={13} />} {statusLabels[piste.status]}</span>
      </div>
      <dl className="detail-metrics">
        <div><dt>Mapped length</dt><dd>{formatDistance(piste.lengthMeters)}</dd></div>
        <div><dt>{demo ? 'Demo coverage' : 'Recorded coverage'}</dt><dd>{demo ? `${Math.round(piste.coverage * 100)}%` : '—'}</dd></div>
        {demo && <div><dt>Demo descents</dt><dd>{piste.descents.length}</dd></div>}
      </dl>
      <p className="progress-foot">Live opening status unavailable.</p>
    </section>
  )
}
