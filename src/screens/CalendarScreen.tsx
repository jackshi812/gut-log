import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db'
import { dayKey, fmtMonth, monthGrid } from '../dates'
import { dayStatus, type DayStatus } from '../dayStatus'
import type { DayLog, Episode } from '../types'

interface Props {
  year: number
  month: number
  onMonthChange: (year: number, month: number) => void
  onOpenDay: (day: string) => void
}

const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S']

export function CalendarScreen({ year, month, onMonthChange, onOpenDay }: Props) {
  const cells = monthGrid(year, month)
  const first = dayKey(new Date(year, month, 1))
  const last = dayKey(new Date(year, month + 1, 0))
  const today = dayKey()

  const data = useLiveQuery(async () => {
    const [eps, logs, firstIntake, firstEp, firstLog] = await Promise.all([
      db.episodes.where('day').between(first, last, true, true).toArray(),
      db.days.where('day').between(first, last, true, true).toArray(),
      db.intakes.orderBy('day').first(),
      db.episodes.orderBy('day').first(),
      db.days.orderBy('day').first(),
    ])
    // First day you logged anything — days before that don't count as "missed".
    const starts = [firstIntake?.day, firstEp?.day, firstLog?.day].filter(Boolean) as string[]
    const startedOn = starts.length ? starts.sort()[0] : today
    return { eps, logs, startedOn }
  }, [first, last, today])

  const epsByDay = new Map<string, Episode[]>()
  for (const e of data?.eps ?? []) epsByDay.set(e.day, [...(epsByDay.get(e.day) ?? []), e])
  const logByDay = new Map<string, DayLog>((data?.logs ?? []).map((l) => [l.day, l]))

  const counts: Record<DayStatus, number> = { good: 0, meh: 0, bad: 0, unknown: 0 }
  const startedOn = data?.startedOn ?? today
  for (const key of cells) {
    if (!key || key > today) continue
    const s = dayStatus(logByDay.get(key), epsByDay.get(key) ?? [])
    if (s === 'unknown' && (key < startedOn || key === today)) continue
    counts[s]++
  }
  const episodeTotal = data?.eps.length ?? 0

  function shift(delta: number) {
    const d = new Date(year, month + delta, 1)
    onMonthChange(d.getFullYear(), d.getMonth())
  }

  const isCurrentMonth = today.slice(0, 7) === first.slice(0, 7)

  return (
    <>
      <header className="screen-head">
        <div className="grow">
          <h1>Calendar</h1>
          <div className="sub">Tap a day to see what you ate and when</div>
        </div>
      </header>

      <div className="card">
        <div className="cal-nav">
          <button className="icon-btn" aria-label="Previous month" onClick={() => shift(-1)}>
            ‹
          </button>
          <h2>{fmtMonth(year, month)}</h2>
          <button
            className="icon-btn"
            aria-label="Next month"
            onClick={() => shift(1)}
            disabled={isCurrentMonth}
            style={{ opacity: isCurrentMonth ? 0.3 : 1 }}
          >
            ›
          </button>
        </div>

        <div className="cal" role="grid" aria-label={fmtMonth(year, month)}>
          {WEEKDAYS.map((w, i) => (
            <div className="wd" key={i}>
              {w}
            </div>
          ))}
          {cells.map((key, i) => {
            if (!key) return <div key={i} />
            const future = key > today
            const eps = epsByDay.get(key) ?? []
            const raw = future ? 'future' : dayStatus(logByDay.get(key), eps)
            // Days before you started logging look like future days, not "missed".
            const status = raw === 'unknown' && key < startedOn ? 'future' : raw
            const dayNum = Number(key.slice(8))
            return (
              <button
                key={key}
                className={`cal-cell ${status}${key === today ? ' today' : ''}`}
                disabled={future}
                onClick={() => onOpenDay(key)}
                aria-label={`${key}: ${status}${eps.length ? `, ${eps.length} episode${eps.length > 1 ? 's' : ''}` : ''}`}
              >
                {dayNum}
                {eps.length > 0 && <span className="eps">{'•'.repeat(Math.min(eps.length, 3))}</span>}
              </button>
            )
          })}
        </div>

        <div className="legend">
          <span style={{ ['--c' as string]: 'var(--good)' }}>Good</span>
          <span style={{ ['--c' as string]: 'var(--meh)' }}>Meh / mild episode</span>
          <span style={{ ['--c' as string]: 'var(--bad)' }}>Bad</span>
          <span style={{ ['--c' as string]: 'var(--unknown)' }}>Not logged</span>
        </div>
      </div>

      <div className="card">
        <h2>This month</h2>
        <div className="stats">
          <div>
            <b style={{ color: 'var(--good)' }}>{counts.good}</b>
            <span>good</span>
          </div>
          <div>
            <b style={{ color: '#b48a1c' }}>{counts.meh}</b>
            <span>meh</span>
          </div>
          <div>
            <b style={{ color: 'var(--bad)' }}>{counts.bad}</b>
            <span>bad</span>
          </div>
          <div>
            <b>{episodeTotal}</b>
            <span>episodes</span>
          </div>
        </div>
        {counts.unknown > 0 && (
          <p className="small muted" style={{ margin: '10px 0 0' }}>
            {counts.unknown} day{counts.unknown > 1 ? 's' : ''} without a check-in. Rating good days matters too — the
            pattern finder compares bad days against them.
          </p>
        )}
      </div>
    </>
  )
}
