import { useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, patchDay } from '../db'
import { fmtDayLong, dayKey } from '../dates'
import type { DayLog, DayRating } from '../types'
import { Chip } from './Chip'
import { Sheet } from './Sheet'

interface Props {
  day: string
  log: DayLog
  onClose: () => void
  onSaved: (msg: string) => void
}

const RATINGS: { id: DayRating; label: string; emoji: string }[] = [
  { id: 'good', label: 'Good', emoji: '🙂' },
  { id: 'meh', label: 'Meh', emoji: '😐' },
  { id: 'bad', label: 'Bad', emoji: '😣' },
]

const STRESS = ['', 'Calm', 'Low', 'Some', 'High', 'Very high']

export function CheckInSheet({ day, log, onClose, onSaved }: Props) {
  const [rating, setRating] = useState<DayRating | undefined>(log.rating)
  const [sleep, setSleep] = useState<number | undefined>(log.sleepHours)
  const [stress, setStress] = useState<number | undefined>(log.stress)
  const [meds, setMeds] = useState(log.meds ?? '')
  const [note, setNote] = useState(log.note ?? '')

  // Quick picks from meds you've entered before.
  const pastMedsRaw = useLiveQuery(() => db.days.toArray(), []) ?? []
  const pastMeds = useMemo(() => {
    const counts = new Map<string, number>()
    for (const d of pastMedsRaw) {
      for (const m of (d.meds ?? '').split(',').map((s) => s.trim()).filter(Boolean)) {
        counts.set(m, (counts.get(m) ?? 0) + 1)
      }
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([m]) => m)
  }, [pastMedsRaw])

  const medList = meds.split(',').map((s) => s.trim()).filter(Boolean)
  function toggleMed(m: string) {
    const next = medList.includes(m) ? medList.filter((x) => x !== m) : [...medList, m]
    setMeds(next.join(', '))
  }

  async function save() {
    await patchDay(db, day, {
      rating,
      sleepHours: sleep,
      stress,
      meds: medList.join(', ') || undefined,
      note: note.trim() || undefined,
      checkedInAt: Date.now(),
    })
    onSaved('Check-in saved')
  }

  const isToday = day === dayKey()

  return (
    <Sheet title={isToday ? 'Evening check-in' : 'Check-in'} onClose={onClose} onSave={save} canSave={!!rating}>
      {!isToday && <p className="hint">{fmtDayLong(day)}</p>}
      <div className="section">
        <div className="label">How was your stomach {isToday ? 'today' : 'that day'}?</div>
        <div className="scale three rating">
          {RATINGS.map((r) => (
            <button key={r.id} type="button" className={r.id} aria-pressed={rating === r.id} onClick={() => setRating(r.id)}>
              <span className="emoji">{r.emoji}</span>
              {r.label}
            </button>
          ))}
        </div>
      </div>

      <div className="section">
        <div className="label">Sleep last night</div>
        <div className="stepper">
          <button type="button" className="round-btn" aria-label="Less sleep" onClick={() => setSleep(Math.max(0, (sleep ?? 7) - 0.5))}>
            −
          </button>
          <span className="val">{sleep == null ? '—' : `${sleep} h`}</span>
          <button type="button" className="round-btn" aria-label="More sleep" onClick={() => setSleep(Math.min(14, (sleep ?? 7) + 0.5))}>
            +
          </button>
          {sleep == null && (
            <button type="button" className="link" onClick={() => setSleep(7)}>
              Set
            </button>
          )}
        </div>
      </div>

      <div className="section">
        <div className="label">Stress</div>
        <div className="scale five">
          {[1, 2, 3, 4, 5].map((n) => (
            <button key={n} type="button" aria-pressed={stress === n} onClick={() => setStress(stress === n ? undefined : n)}>
              <b>{n}</b>
              {STRESS[n]}
            </button>
          ))}
        </div>
      </div>

      <div className="section">
        <label htmlFor="meds">Meds / supplements</label>
        {pastMeds.length > 0 && (
          <div className="chips" style={{ marginBottom: 8 }}>
            {pastMeds.map((m) => (
              <Chip key={m} on={medList.includes(m)} onClick={() => toggleMed(m)}>
                {m}
              </Chip>
            ))}
          </div>
        )}
        <input
          id="meds"
          className="field"
          placeholder="e.g. Imodium, probiotic (comma-separated)"
          value={meds}
          onChange={(e) => setMeds(e.target.value)}
        />
      </div>

      <div className="section">
        <label htmlFor="day-note">Note</label>
        <textarea id="day-note" className="field" placeholder="Optional — travel, sick, ate out a lot…" value={note} onChange={(e) => setNote(e.target.value)} />
      </div>
    </Sheet>
  )
}
