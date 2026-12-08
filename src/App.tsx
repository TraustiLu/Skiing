import { lazy, Suspense, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import {
  Activity, CalendarDays, Check, ChevronDown, ChevronRight, Compass, ExternalLink, FlaskConical,
  LayoutDashboard, MapPin, Moon, MountainSnow, Search, Settings, SlidersHorizontal, Sun, Trophy, X,
} from 'lucide-react'
import Competition from './Competition'
import { resortOpeningReport } from './liftStatus'
import { demoActivities } from './demo'
import { DifficultyDot, PisteDetail, ProgressCard, TripCard } from './Overview'
import {
  buildPistes, dataUrl, difficulties, difficultyOrder, filterPistes, formatDistance, mapViews, resort,
  statuses, statusLabels, summarize,
} from './resort'
import type { Difficulty, DifficultyFilter, MapMode, MapView, Piste, ResortData, StatusFilter } from './resort'

const ResortMap = lazy(() => import('./ResortMap'))

const pages = [
  { id: 'explore', label: 'Explore map', icon: Compass },
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'activities', label: 'Activities', icon: Activity },
  { id: 'competition', label: 'Competition', icon: Trophy },
  { id: 'trips', label: 'Trips', icon: CalendarDays },
  { id: 'settings', label: 'Settings', icon: Settings },
] as const
type Page = typeof pages[number]['id']

function currentPage(): Page {
  const hash = window.location.hash.slice(1)
  return pages.find((item) => item.id === hash)?.id ?? 'explore'
}

function navigateSubscription(listener: () => void) {
  window.addEventListener('hashchange', listener)
  return () => window.removeEventListener('hashchange', listener)
}

function getPreference(key: string) {
  try { return localStorage.getItem(`skitrack:${key}`) } catch { return null }
}

function savePreference(key: string, value: string) {
  try { localStorage.setItem(`skitrack:${key}`, value) } catch { /* Preferences still work for this session. */ }
}

function ExploreLegend({ demo }: { demo: boolean }) {
  return <div className="map-footer">
    {demo && <div className="completion-legend" aria-label="Piste completion legend">
      <span><i className="legend-line legend-line--complete" />Completed</span>
      <span><i className="legend-line legend-line--partial" />Partial</span>
      <span><i className="legend-line legend-line--unvisited" />Unvisited</span>
    </div>}
    <a className="live-status" href={resortOpeningReport} target="_blank" rel="noreferrer">
      Official live openings <ExternalLink size={14} />
    </a>
  </div>
}

function PisteDirectory({ pistes, selected, demo, clearFilters, onSelect }: {
  pistes: Piste[]
  selected: Piste | undefined
  demo: boolean
  clearFilters: () => void
  onSelect: (id: string) => void
}) {
  const [limit, setLimit] = useState(8)
  const [showAll, setShowAll] = useState(false)
  return (
    <section className="card piste-directory" aria-labelledby="directory-title">
      <div className="directory-heading">
        <div><h2 id="directory-title">Piste directory</h2><p>{pistes.length} mapped segments</p></div>
        {!!pistes.length && <button className="outline-button" type="button" aria-expanded={showAll} onClick={() => setShowAll(!showAll)}>
          {showAll ? 'Hide list' : 'Browse pistes'} <ChevronDown size={16} className={showAll ? 'flip-chevron' : ''} />
        </button>}
      </div>
      {!pistes.length && <div className="directory-empty"><p>No pistes match these filters.</p><button className="subtle-link" type="button" onClick={clearFilters}>Clear filters</button></div>}
      {showAll && !!pistes.length && (
        <div className="directory-results">
          {pistes.slice(0, limit).map((piste) => (
            <button type="button" key={piste.id} className="directory-row" aria-pressed={selected?.id === piste.id} onClick={() => onSelect(piste.id)}>
              <span className="directory-name"><DifficultyDot difficulty={piste.difficulty} /><span>{piste.name}</span></span>
              <span className="directory-distance">{formatDistance(piste.lengthMeters)}</span>
              {demo && <span className={`status-tag status-tag--${piste.status}`}>{statusLabels[piste.status]}</span>}
              <ChevronRight className="directory-chevron" size={16} aria-hidden="true" />
            </button>
          ))}
          {limit < pistes.length && <button className="subtle-link directory-more" type="button" onClick={() => setLimit(limit + 12)}>Show more pistes</button>}
        </div>
      )}
    </section>
  )
}

export default function App() {
  const page = useSyncExternalStore(navigateSubscription, currentPage, () => 'explore' as Page)
  const [data, setData] = useState<ResortData>()
  const [loadError, setLoadError] = useState(false)
  const [retry, setRetry] = useState(0)
  const [dark, setDark] = useState(() => getPreference('appearance') === 'dark')
  const [demo, setDemo] = useState(() => getPreference('demo') !== 'off')
  const [demoOpen, setDemoOpen] = useState(false)
  const [difficulty, setDifficulty] = useState<DifficultyFilter>('all')
  const [status, setStatus] = useState<StatusFilter>('all')
  const [view, setView] = useState<MapView>('resort')
  const [mapMode, setMapMode] = useState<MapMode>('2d')
  const [query, setQuery] = useState('')
  const [selectedId, setSelectedId] = useState<string>()
  const detailAnchor = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const request = new AbortController()
    fetch(`${dataUrl}tignes-val-disere.json`, { signal: request.signal })
      .then((response) => {
        if (!response.ok) throw new Error('Resort data unavailable')
        return response.json() as Promise<ResortData>
      })
      .then((snapshot) => { setData(snapshot); setLoadError(false) })
      .catch(() => { if (!request.signal.aborted) setLoadError(true) })
    return () => request.abort()
  }, [retry])

  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light'
    savePreference('appearance', dark ? 'dark' : 'light')
  }, [dark])
  useEffect(() => { savePreference('demo', demo ? 'on' : 'off') }, [demo])
  useEffect(() => {
    window.scrollTo(0, 0)
    document.title = `SkiTrack | ${pages.find((item) => item.id === page)?.label}`
  }, [page])

  const pistes = useMemo(() => data ? buildPistes(data, demo ? demoActivities : []) : [], [data, demo])
  const visiblePistes = useMemo(() => filterPistes(pistes, difficulty, status, query), [pistes, difficulty, status, query])
  const sortedPistes = useMemo(() => [...visiblePistes].sort((a, b) => a.name.localeCompare(b.name) || b.lengthMeters - a.lengthMeters), [visiblePistes])
  const selected = visiblePistes.find((piste) => piste.id === selectedId)
  const summary = useMemo(() => summarize(pistes), [pistes])
  const current = pages.find((item) => item.id === page)!
  const difficultyChoices = difficultyOrder.filter((choice) => choice !== 'unknown' || pistes.some((piste) => piste.difficulty === choice))

  function clearFilters() {
    setDifficulty('all')
    setStatus('all')
    setQuery('')
    setSelectedId(undefined)
  }

  function changeDifficulty(next: DifficultyFilter) {
    setDifficulty(next)
    setSelectedId(undefined)
  }

  function changeDemo(show: boolean) {
    setDemo(show)
    setStatus('all')
    setDemoOpen(false)
  }

  function openDetail(id: string) {
    setSelectedId(id)
    requestAnimationFrame(() => detailAnchor.current?.scrollIntoView({
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
      block: 'nearest',
    }))
  }

  function changeView(next: MapView) {
    setView(next)
    setSelectedId(undefined)
  }

  function openActivityPistes() {
    clearFilters()
    setStatus('completed')
    window.location.hash = 'explore'
  }

  const pageSubtitle = {
    explore: 'Discover the pistes and lifts of the French Alps.',
    dashboard: 'Exploration across Tignes and Val d’Isère.',
    activities: 'Sample ski days used to populate the exploration map.',
    competition: 'Compare ski and recovery stats across a trip.',
    trips: 'Your January 2027 ski itinerary.',
    settings: 'Personalize this browser’s SkiTrack experience.',
  }[page]

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content" onClick={(event) => {
        event.preventDefault()
        document.getElementById('main-content')?.focus()
      }}>Skip to content</a>
      <aside className="sidebar">
        <a className="brand" href="#explore" aria-label="SkiTrack home">
          <span className="brand-mark"><MountainSnow size={24} strokeWidth={2} /></span>
          <span>Ski<span className="brand-accent">Track</span></span>
        </a>
        <nav className="nav-links" aria-label="Main navigation">
          {pages.map(({ id, label, icon: Icon }) => (
            <a key={id} href={`#${id}`} aria-current={page === id ? 'page' : undefined}>
              <Icon size={19} strokeWidth={1.85} /><span>{label}</span>
            </a>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <button type="button" className="appearance-button" onClick={() => setDark(!dark)}>
            {dark ? <Sun size={18} /> : <Moon size={18} />}<span>{dark ? 'Light mode' : 'Dark mode'}</span>
          </button>
        </div>
      </aside>

      <div className="workspace">
        <header className="topbar">
          <div className="breadcrumbs"><span>Workspace</span><ChevronRight size={14} /><strong>{current.label}</strong></div>
          <a className="brand topbar-brand" href="#explore" aria-label="SkiTrack home">
            <span className="brand-mark"><MountainSnow size={18} strokeWidth={2} /></span>
            <span>Ski<span className="brand-accent">Track</span></span>
          </a>
          <div className="topbar-actions">
            <div className="demo-control" onKeyDown={(event) => { if (event.key === 'Escape') setDemoOpen(false) }}>
              <button type="button" className={`demo-pill ${demo ? 'demo-pill--active' : ''}`} aria-expanded={demoOpen} onClick={() => setDemoOpen(!demoOpen)}>
                <FlaskConical size={15} /> {demo ? 'Demo data' : 'Resort data only'}
              </button>
              {demoOpen && <div className="demo-menu">
                <strong>Demo activity</strong>
                <p>Synthetic ski days show how completed and partially ridden pistes appear on the map.</p>
                <button type="button" className="outline-button" onClick={() => changeDemo(!demo)}>{demo ? 'Hide demo activity' : 'Show demo activity'}</button>
              </div>}
            </div>
            <button type="button" className="icon-button mobile-theme" aria-label={dark ? 'Use light theme' : 'Use dark theme'} onClick={() => setDark(!dark)}>{dark ? <Sun size={18} /> : <Moon size={18} />}</button>
          </div>
        </header>

        <main className="content" id="main-content" tabIndex={-1}>
          <div className="page-heading">
            <div><h1>{current.label}</h1><p>{pageSubtitle}</p></div>
            {page === 'explore' && <label className="resort-select">
              <MapPin size={18} className="resort-pin" />
              <select aria-label="Resort map view" value={view} onChange={(event) => changeView(event.target.value as MapView)}>
                {Object.entries(mapViews).map(([id, entry]) => <option key={id} value={id}>{entry.label}</option>)}
              </select>
              <ChevronDown size={16} className="select-chevron" />
            </label>}
          </div>

          {page === 'explore' && <>
            <div className="explore-grid">
              <div className="explore-main">
                <section className="card map-card" aria-label="Resort explorer">
                  <div className="map-toolbar">
                    <div className="difficulty-chips" aria-label="Filter by piste difficulty">
                      <button className="chip chip-all" type="button" aria-pressed={difficulty === 'all'} onClick={() => changeDifficulty('all')}>All pistes</button>
                      {difficultyChoices.map((choice: Difficulty) => <button key={choice} className="chip" type="button" aria-pressed={difficulty === choice} onClick={() => changeDifficulty(choice)}>
                        <DifficultyDot difficulty={choice} />{difficulties[choice].label}
                      </button>)}
                    </div>
                    <div className="toolbar-inputs">
                      {demo && <label className="status-select" title="Filter by completion status">
                        <SlidersHorizontal size={16} />
                        <select aria-label="Filter by completion status" value={status} onChange={(event) => { setStatus(event.target.value as StatusFilter); setSelectedId(undefined) }}>
                          <option value="all">Any progress</option>
                          {statuses.map((value) => <option key={value} value={value}>{statusLabels[value]}</option>)}
                        </select>
                        <ChevronDown size={14} className="select-chevron" />
                      </label>}
                      <label className="search-field">
                        <Search size={17} />
                        <input type="search" aria-label="Find a piste" placeholder="Find a piste" value={query} onChange={(event) => { setQuery(event.target.value); setSelectedId(undefined) }} />
                        {query && <button type="button" aria-label="Clear piste search" className="icon-button" onClick={() => setQuery('')}><X size={15} /></button>}
                      </label>
                    </div>
                  </div>
                  {data
                    ? <Suspense fallback={<div className="map-placeholder" role="status">Loading resort map…</div>}>
                      <ResortMap data={data} pistes={visiblePistes} selected={selected} onSelect={(id) => {
                        if (window.matchMedia('(max-width: 820px)').matches) openDetail(id)
                        else setSelectedId(id)
                      }} view={view} onViewChange={changeView} mode={mapMode} onModeChange={setMapMode} dark={dark} demo={demo} />
                    </Suspense>
                    : <div className="map-placeholder" role="status">{loadError
                      ? <><p>Resort data could not be loaded.</p><button className="outline-button" type="button" onClick={() => { setLoadError(false); setRetry(retry + 1) }}>Retry loading</button></>
                      : 'Loading resort map…'}</div>}
                  <ExploreLegend demo={demo} />
                </section>
                {data && <PisteDirectory pistes={sortedPistes} selected={selected} demo={demo} clearFilters={clearFilters} onSelect={openDetail} />}
              </div>
              <aside className="explore-rail" aria-label="Resort overview">
                <div ref={detailAnchor}>
                  {selected
                    ? <PisteDetail piste={selected} demo={demo} onClose={() => setSelectedId(undefined)} />
                    : <ProgressCard pistes={pistes} demo={demo} onDifficulty={changeDifficulty} />}
                </div>
                <TripCard />
              </aside>
            </div>
          </>}

          {page === 'dashboard' && <div className="subpage-grid">
            <div className="subpage-stack">
              <div className="dashboard-stats">
                <div className="card stat-card"><Check size={21} /><strong>{summary.completed}</strong><span>Completed segments</span></div>
                <div className="card stat-card"><Compass size={21} /><strong>{summary.percent}%</strong><span>Mapped segments explored</span></div>
                <div className="card stat-card"><Activity size={21} /><strong>{demo ? demoActivities.length : 0}</strong><span>{demo ? 'Demo ski days' : 'Recorded ski days'}</span></div>
              </div>
              <TripCard detail />
            </div>
            <ProgressCard pistes={pistes} demo={demo} />
          </div>}

          {page === 'activities' && <section className="card content-card">
            <h2>{demo ? 'Demo ski days' : 'Activity history'}</h2>
            {demo
              ? <><ul className="activity-list">{demoActivities.map((example) => <li key={example.id}>
                <span className="card-icon"><Activity size={18} /></span>
                <div><strong>{example.name}</strong><span>{example.date} · {example.descents.length} synthetic descents</span></div>
              </li>)}</ul><button className="outline-button" type="button" onClick={openActivityPistes}>See demo completions on map</button></>
              : <p>Activity uploads will be available in the next milestone.</p>}
          </section>}

          {page === 'competition' && <Competition demo={demo} onShowDemo={() => changeDemo(true)} />}

          {page === 'trips' && <div className="trip-page"><TripCard detail /><p className="trip-location"><MapPin size={17} /> {resort.location}</p></div>}

          {page === 'settings' && <section className="card content-card">
            <h2>Preferences</h2>
            <label className="setting-row"><span><strong>Dark mode</strong><small>Use the dark interface and map.</small></span><input type="checkbox" checked={dark} onChange={(event) => setDark(event.target.checked)} /></label>
            <label className="setting-row"><span><strong>Demo activity</strong><small>Show synthetic progress on the resort map.</small></span><input type="checkbox" checked={demo} onChange={(event) => changeDemo(event.target.checked)} /></label>
          </section>}
        </main>
      </div>
    </div>
  )
}
