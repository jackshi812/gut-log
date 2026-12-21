import { useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, deleteIntake, findOrCreateItem, saveIntake, updateItemTags } from '../db'
import { dayKey, fromLocalInput, timeOnDay, toLocalInput } from '../dates'
import { CONTEXT_TAGS, isLateNight, tagLabel } from '../tags'
import type { Intake, IntakeItem, IntakeKind, Item } from '../types'
import { Chip, toggle } from './Chip'
import { Sheet } from './Sheet'
import { TagEditor } from './TagEditor'

interface Props {
  kind: IntakeKind
  day: string
  editing?: Intake
  onClose: () => void
  onSaved: (msg: string) => void
}

const SUGGEST_LIMIT = 12

export function IntakeSheet({ kind: initialKind, day, editing, onClose, onSaved }: Props) {
  const initialTime = editing?.time ?? (day === dayKey() ? Date.now() : timeOnDay(day))
  const [kind, setKind] = useState<IntakeKind>(editing?.kind ?? initialKind)
  const [time, setTime] = useState(toLocalInput(initialTime))
  const [picked, setPicked] = useState<IntakeItem[]>(editing?.items ?? [])
  const [context, setContext] = useState<string[]>(
    editing?.context ?? (isLateNight(initialTime) ? ['late-night'] : []),
  )
  const [note, setNote] = useState(editing?.note ?? '')
  const [query, setQuery] = useState('')
  const [showAll, setShowAll] = useState(false)
  const [tagsOpenFor, setTagsOpenFor] = useState<number | null>(null)
  const [newItem, setNewItem] = useState<{ name: string; tags: string[] } | null>(null)

  const items = useLiveQuery(() => db.items.toArray(), []) ?? []
  const custom = useLiveQuery(() => db.customTags.toArray(), []) ?? []

  const suggestions = useMemo(() => {
    const pickedIds = new Set(picked.map((p) => p.itemId))
    const q = query.trim().toLowerCase()
    const byUse = (a: Item, b: Item) => b.useCount - a.useCount || b.lastUsed - a.lastUsed || a.name.localeCompare(b.name)
    let list = items.filter((i) => !pickedIds.has(i.id!))
    if (q) {
      list = list.filter((i) => i.key.includes(q))
      list.sort((a, b) => Number(b.kind === kind) - Number(a.kind === kind) || byUse(a, b))
    } else {
      list = list.filter((i) => i.kind === kind).sort(byUse)
    }
    return list
  }, [items, picked, query, kind])

  const q = query.trim()
  const exactExists = items.some((i) => i.key === q.toLowerCase())
  const visible = q || showAll ? suggestions : suggestions.slice(0, SUGGEST_LIMIT)

  function onTimeChange(v: string) {
    setTime(v)
    if (!editing && v) {
      const late = isLateNight(fromLocalInput(v))
      setContext((c) => (late ? (c.includes('late-night') ? c : [...c, 'late-night']) : c.filter((x) => x !== 'late-night')))
    }
  }

  function pick(item: Item) {
    setPicked((p) => [...p, { itemId: item.id!, name: item.name, tags: item.tags }])
    setQuery('')
    if (item.tags.length === 0) setTagsOpenFor(item.id!)
  }

  async function confirmNewItem() {
    if (!newItem) return
    const item = await findOrCreateItem(db, newItem.name, kind, newItem.tags)
    setPicked((p) => [...p, { itemId: item.id!, name: item.name, tags: item.tags }])
    setNewItem(null)
    setQuery('')
  }

  async function changeTags(itemId: number, tags: string[]) {
    setPicked((p) => p.map((x) => (x.itemId === itemId ? { ...x, tags } : x)))
    await updateItemTags(db, itemId, tags)
  }

  async function save() {
    const t = fromLocalInput(time)
    await saveIntake(db, {
      ...(editing?.id != null ? { id: editing.id } : {}),
      kind,
      time: t,
      day: dayKey(t),
      items: picked,
      context,
      note: note.trim() || undefined,
    })
    onSaved(editing ? 'Updated' : kind === 'eat' ? 'Meal logged' : 'Drink logged')
  }

  async function remove() {
    if (!editing?.id || !confirm('Delete this entry?')) return
    await deleteIntake(db, editing.id)
    onSaved('Deleted')
  }

  const noun = kind === 'eat' ? 'food' : 'drink'

  return (
    <Sheet
      title={editing ? 'Edit entry' : kind === 'eat' ? 'What did you eat?' : 'What did you drink?'}
      onClose={onClose}
      onSave={save}
      canSave={picked.length > 0 && !!time && !newItem}
    >
      <div className="section">
        <div className="scale" style={{ gridTemplateColumns: '1fr 1fr' }}>
          <button type="button" aria-pressed={kind === 'eat'} onClick={() => setKind('eat')}>
            🍽 Ate
          </button>
          <button type="button" aria-pressed={kind === 'drink'} onClick={() => setKind('drink')}>
            🥤 Drank
          </button>
        </div>
      </div>

      <div className="section">
        <label htmlFor="intake-time">When</label>
        <input id="intake-time" className="field" type="datetime-local" value={time} onChange={(e) => onTimeChange(e.target.value)} />
      </div>

      <div className="section">
        <div className="label">{kind === 'eat' ? 'Foods' : 'Drinks'}</div>

        {picked.length > 0 && (
          <ul className="picked">
            {picked.map((p) => (
              <li key={p.itemId}>
                <div className="row">
                  <span className="name">{p.name}</span>
                  <button type="button" className="link" onClick={() => setTagsOpenFor(tagsOpenFor === p.itemId ? null : p.itemId)}>
                    {tagsOpenFor === p.itemId ? 'Done' : 'Tags'}
                  </button>
                  <button
                    type="button"
                    className="link remove"
                    aria-label={`Remove ${p.name}`}
                    onClick={() => setPicked((x) => x.filter((y) => y.itemId !== p.itemId))}
                  >
                    ✕
                  </button>
                </div>
                {tagsOpenFor === p.itemId ? (
                  <div style={{ marginTop: 8 }}>
                    <p className="hint small muted" style={{ margin: '0 0 8px' }}>
                      What's in it? Saved for next time you log {p.name}.
                    </p>
                    <TagEditor value={p.tags} onChange={(t) => changeTags(p.itemId, t)} />
                  </div>
                ) : (
                  <div className="tags">{p.tags.length ? p.tags.map((t) => tagLabel(t, custom)).join(' · ') : 'No tags yet — tap Tags'}</div>
                )}
              </li>
            ))}
          </ul>
        )}

        {newItem ? (
          <div>
            <p className="hint">
              New {noun}: <b>{newItem.name}</b>. What's in it? (saved for next time)
            </p>
            <TagEditor value={newItem.tags} onChange={(tags) => setNewItem({ ...newItem, tags })} />
            <div className="row">
              <button type="button" className="btn secondary" onClick={() => setNewItem(null)}>
                Cancel
              </button>
              <button type="button" className="btn" style={{ flex: 1 }} onClick={confirmNewItem}>
                Add {newItem.name}
              </button>
            </div>
          </div>
        ) : (
          <>
            <input
              className="field"
              placeholder={kind === 'eat' ? 'Search or add a food…' : 'Search or add a drink…'}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && q) {
                  if (visible[0] && visible[0].key === q.toLowerCase()) pick(visible[0])
                  else if (!exactExists) setNewItem({ name: q, tags: [] })
                }
              }}
              style={{ marginBottom: 10 }}
            />
            <div className="chips">
              {q && !exactExists && (
                <button type="button" className="chip add" onClick={() => setNewItem({ name: q, tags: [] })}>
                  + Add “{q}”
                </button>
              )}
              {visible.map((i) => (
                <button type="button" className="chip" key={i.id} onClick={() => pick(i)}>
                  {i.kind !== kind && <span className="kind">{i.kind === 'eat' ? '🍽' : '🥤'}</span>}
                  {i.name}
                </button>
              ))}
              {!q && !showAll && suggestions.length > SUGGEST_LIMIT && (
                <button type="button" className="chip add" onClick={() => setShowAll(true)}>
                  More…
                </button>
              )}
            </div>
            {!q && visible.length === 0 && <p className="hint">Type a {noun} name above to add it.</p>}
          </>
        )}
      </div>

      <div className="section">
        <div className="label">How you had it</div>
        <div className="chips">
          {CONTEXT_TAGS.map((t) => (
            <Chip key={t.id} on={context.includes(t.id)} onClick={() => setContext(toggle(context, t.id))}>
              {t.label}
            </Chip>
          ))}
        </div>
      </div>

      <div className="section">
        <label htmlFor="intake-note">Note</label>
        <textarea id="intake-note" className="field" placeholder="Optional" value={note} onChange={(e) => setNote(e.target.value)} />
      </div>

      {editing && (
        <button type="button" className="danger" onClick={remove}>
          Delete entry
        </button>
      )}
    </Sheet>
  )
}
