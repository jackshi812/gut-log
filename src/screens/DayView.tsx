import { useLiveQuery } from 'dexie-react-hooks'
import { addWater, db } from '../db'
import { addDays, dayKey, fmtDayLong, fmtTime } from '../dates'
import { dayStatus } from '../dayStatus'
import { BRISTOL, DURATIONS, EPISODE_TYPES, tagLabel } from '../tags'
import type { CustomTag, DayLog, Episode, Intake } from '../types'
import type { OpenSheet } from '../sheets'
import { SinceLastAche } from '../components/SinceLastAche'

interface Props {
  day: string
  openSheet: OpenSheet
  onBack?: () => void
  onChangeDay?: (day: string) => void
}

type Row = { kind: 'intake'; t: number; v: Intake } | { kind: 'episode'; t: number; v: Episode }

const STATUS_TEXT = { good: 'Good day', meh: 'Meh day', bad: 'Bad day', unknown: 'Not rated yet' }

export function DayView({ day, openSheet, onBack, onChangeDay }: Props) {
  const today = dayKey()
  const isToday = day === today
  const intakes = useLiveQuery(() => db.intakes.where('day').equals(day).toArray(), [day]) ?? []
  const episodes = useLiveQuery(() => db.episodes.where('day').equals(day).toArray(), [day]) ?? []
  const stored = useLiveQuery(() => db.days.get(day), [day])
  const custom = useLiveQuery(() => db.customTags.toArray(), []) ?? []
  const log: DayLog = stored ?? { day, water: 0 }
  const status = dayStatus(log, episodes)

  const rows: Row[] = [
    ...intakes.map((v) => ({ kind: 'intake' as const, t: v.time, v })),
    ...episodes.map((v) => ({ kind: 'episode' as const, t: v.time, v })),
  ].sort((a, b) => a.t - b.t)

  return (
    <>
      {isToday && !onBack && <SinceLastAche />}
      <header className={`screen-head${onBack ? ' with-back' : ''}`}>
        {onBack && (
          <button className="back-btn" aria-label="Back to calendar" onClick={onBack}>
            ‹ Calendar
          </button>
        )}
        <div className="grow">
          <h1>{isToday ? 'Today' : fmtDayLong(day).split(',')[0]}</h1>
          <div className="sub">{fmtDayLong(day)}</div>
        </div>
        {onChangeDay && (
          <>
            <button className="icon-btn" aria-label="Previous day" onClick={() => onChangeDay(addDays(day, -1))}>
              ‹
            </button>
            <button
              className="icon-btn"
              aria-label="Next day"
              disabled={day >= today}
              style={{ opacity: day >= today ? 0.3 : 1 }}
              onClick={() => onChangeDay(addDays(day, 1))}
            >
              ›
            </button>
          </>
        )}
      </header>

      <div className="actions">
        <button className="action eat" onClick={() => openSheet({ type: 'intake', kind: 'eat', day })}>
          <span className="emoji">🍽</span>Ate
        </button>
        <button className="action drink" onClick={() => openSheet({ type: 'intake', kind: 'drink', day })}>
          <span className="emoji">🥤</span>Drank
        </button>
        <button className="action issue" onClick={() => openSheet({ type: 'episode', day })}>
          <span className="emoji">⚡️</span>Stomach issue
        </button>
      </div>

      <div className="card water">
        <span className="count">
          💧 <b>{log.water}</b> glass{log.water === 1 ? '' : 'es'} of water
        </span>
        <button className="round-btn" aria-label="Remove a glass" onClick={() => addWater(db, day, -1)} disabled={log.water === 0}>
          −
        </button>
        <button className="round-btn" aria-label="Add a glass" onClick={() => addWater(db, day, 1)}>
          +
        </button>
      </div>

      <div className="card">
        <button className="checkin-cta" onClick={() => openSheet({ type: 'checkin', day, log })}>
          <span className="dot" style={{ background: `var(--${status})` }} />
          <span className="text">
            <div className="title">{log.rating ? STATUS_TEXT[log.rating] : isToday ? 'How was your stomach today?' : 'Rate this day'}</div>
            <div className="small muted">{checkInSummary(log, status)}</div>
          </span>
          <span className="muted">›</span>
        </button>
      </div>

      <div className="card">
        <h2>Timeline</h2>
        {rows.length === 0 ? (
          <div className="empty">Nothing logged {isToday ? 'yet today' : 'this day'}.</div>
        ) : (
          <ul className="timeline">
            {rows.map((r) => (
              <li key={`${r.kind}-${r.v.id}`}>
                {r.kind === 'intake' ? (
                  <IntakeRow v={r.v} custom={custom} onClick={() => openSheet({ type: 'intake', kind: r.v.kind, day, editing: r.v })} />
                ) : (
                  <EpisodeRow v={r.v} onClick={() => openSheet({ type: 'episode', day, editing: r.v })} />
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  )
}

function checkInSummary(log: DayLog, status: string): string {
  const parts: string[] = []
  if (log.sleepHours != null) parts.push(`slept ${log.sleepHours}h`)
  if (log.stress != null) parts.push(`stress ${log.stress}/5`)
  if (log.meds) parts.push(log.meds)
  if (parts.length) return parts.join(' · ')
  if (!log.rating) return status === 'unknown' ? 'Tap to check in — even good days count' : 'Tap to add your rating'
  return 'Tap to edit'
}

function IntakeRow({ v, custom, onClick }: { v: Intake; custom: CustomTag[]; onClick: () => void }) {
  const tags = [...new Set(v.items.flatMap((i) => i.tags))].map((t) => tagLabel(t, custom))
  const ctx = v.context.map((t) => tagLabel(t, custom))
  return (
    <button className="tl-row" onClick={onClick}>
      <span className="tl-time">{fmtTime(v.time)}</span>
      <span className={`tl-icon ${v.kind}`}>{v.kind === 'eat' ? '🍽' : '🥤'}</span>
      <span className="tl-body">
        <div className="tl-title">{v.items.map((i) => i.name).join(', ')}</div>
        {(tags.length > 0 || ctx.length > 0) && <div className="tl-sub">{[...tags, ...ctx].join(' · ')}</div>}
        {v.note && <div className="tl-sub">“{v.note}”</div>}
      </span>
    </button>
  )
}

function EpisodeRow({ v, onClick }: { v: Episode; onClick: () => void }) {
  const types = v.types.map((t) => EPISODE_TYPES.find((x) => x.id === t)?.label ?? t).join(', ')
  const parts = [`severity ${v.severity}/5`]
  if (v.bristol) parts.push(`stool ${v.bristol} (${BRISTOL[v.bristol - 1].label.toLowerCase()})`)
  if (v.durationMin) parts.push(DURATIONS.find((d) => d.min === v.durationMin)?.label ?? `${v.durationMin} min`)
  return (
    <button className="tl-row" onClick={onClick}>
      <span className="tl-time">{fmtTime(v.time)}</span>
      <span className="tl-icon episode">⚡️</span>
      <span className="tl-body">
        <div className="tl-title">{types}</div>
        <div className="tl-sub">{parts.join(' · ')}</div>
        {v.note && <div className="tl-sub">“{v.note}”</div>}
      </span>
    </button>
  )
}
