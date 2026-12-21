import { useState } from 'react'
import { db, deleteEpisode, saveEpisode } from '../db'
import { dayKey, fromLocalInput, timeOnDay, toLocalInput } from '../dates'
import { BRISTOL, DURATIONS, EPISODE_TYPES, SEVERITY_LABELS } from '../tags'
import type { Episode, EpisodeType } from '../types'
import { Chip, toggle } from './Chip'
import { Sheet } from './Sheet'

interface Props {
  day: string
  editing?: Episode
  onClose: () => void
  onSaved: (msg: string) => void
}

export function EpisodeSheet({ day, editing, onClose, onSaved }: Props) {
  const initialTime = editing?.time ?? (day === dayKey() ? Date.now() : timeOnDay(day))
  const [time, setTime] = useState(toLocalInput(initialTime))
  const [types, setTypes] = useState<EpisodeType[]>(editing?.types ?? [])
  const [severity, setSeverity] = useState<Episode['severity'] | undefined>(editing?.severity)
  const [bristol, setBristol] = useState<number | undefined>(editing?.bristol)
  const [duration, setDuration] = useState<number | undefined>(editing?.durationMin)
  const [note, setNote] = useState(editing?.note ?? '')

  async function save() {
    if (!severity) return
    const t = fromLocalInput(time)
    await saveEpisode(db, {
      ...(editing?.id != null ? { id: editing.id } : {}),
      time: t,
      day: dayKey(t),
      types,
      severity,
      bristol,
      durationMin: duration,
      note: note.trim() || undefined,
    })
    onSaved(editing ? 'Updated' : 'Episode logged')
  }

  async function remove() {
    if (!editing?.id || !confirm('Delete this episode?')) return
    await deleteEpisode(db, editing.id)
    onSaved('Deleted')
  }

  return (
    <Sheet
      title={editing ? 'Edit episode' : 'Stomach issue'}
      onClose={onClose}
      onSave={save}
      canSave={types.length > 0 && !!severity && !!time}
    >
      <div className="section">
        <label htmlFor="ep-time">When did it start</label>
        <input id="ep-time" className="field" type="datetime-local" value={time} onChange={(e) => setTime(e.target.value)} />
      </div>

      <div className="section">
        <div className="label">What's happening</div>
        <div className="chips">
          {EPISODE_TYPES.map((t) => (
            <Chip key={t.id} on={types.includes(t.id)} onClick={() => setTypes(toggle(types, t.id))}>
              {t.label}
            </Chip>
          ))}
        </div>
      </div>

      <div className="section">
        <div className="label">How bad</div>
        <div className="scale five">
          {([1, 2, 3, 4, 5] as const).map((n) => (
            <button key={n} type="button" aria-pressed={severity === n} onClick={() => setSeverity(n)}>
              <b>{n}</b>
              {SEVERITY_LABELS[n]}
            </button>
          ))}
        </div>
      </div>

      <div className="section">
        <div className="label">Stool type (optional)</div>
        <p className="hint">Bristol scale. Tap again to clear.</p>
        <div className="bristol">
          {BRISTOL.map((b) => (
            <button
              key={b.n}
              type="button"
              aria-pressed={bristol === b.n}
              onClick={() => setBristol(bristol === b.n ? undefined : b.n)}
            >
              <span className="n">{b.n}</span>
              <span>
                {b.label}
                <div className="d">{b.detail}</div>
              </span>
            </button>
          ))}
        </div>
      </div>

      <div className="section">
        <div className="label">How long (optional)</div>
        <div className="chips">
          {DURATIONS.map((d) => (
            <Chip key={d.min} on={duration === d.min} onClick={() => setDuration(duration === d.min ? undefined : d.min)}>
              {d.label}
            </Chip>
          ))}
        </div>
      </div>

      <div className="section">
        <label htmlFor="ep-note">Note</label>
        <textarea id="ep-note" className="field" placeholder="Optional — anything unusual?" value={note} onChange={(e) => setNote(e.target.value)} />
      </div>

      {editing && (
        <button type="button" className="danger" onClick={remove}>
          Delete episode
        </button>
      )}
    </Sheet>
  )
}
