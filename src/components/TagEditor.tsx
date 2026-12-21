import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db'
import { BUILTIN_TAGS, TAG_GROUPS, customTagId } from '../tags'
import { Chip, toggle } from './Chip'

/** Layer-2 "what's in it" tags, grouped. Lets you add your own tags too. */
export function TagEditor({ value, onChange }: { value: string[]; onChange: (tags: string[]) => void }) {
  const custom = useLiveQuery(() => db.customTags.toArray(), []) ?? []
  const [newTag, setNewTag] = useState('')
  const [adding, setAdding] = useState(false)

  async function addCustom() {
    const label = newTag.trim()
    if (!label) return
    const id = customTagId(label)
    if (!(await db.customTags.get(id))) await db.customTags.add({ id, label, group: 'custom' })
    if (!value.includes(id)) onChange([...value, id])
    setNewTag('')
    setAdding(false)
  }

  return (
    <div className="tag-editor">
      {TAG_GROUPS.map((g) => {
        const tags =
          g.id === 'custom'
            ? custom.map((c) => ({ id: c.id, label: c.label }))
            : BUILTIN_TAGS.filter((t) => t.group === g.id)
        if (g.id === 'custom' && tags.length === 0 && !adding) {
          return (
            <div className="tag-group" key={g.id}>
              <button type="button" className="chip add" onClick={() => setAdding(true)}>
                + Add my own tag
              </button>
            </div>
          )
        }
        return (
          <div className="tag-group" key={g.id}>
            <div className="g-label">{g.label}</div>
            <div className="g-hint">{g.hint}</div>
            <div className="chips">
              {tags.map((t) => (
                <Chip key={t.id} on={value.includes(t.id)} onClick={() => onChange(toggle(value, t.id))}>
                  {t.label}
                </Chip>
              ))}
              {g.id === 'custom' && !adding && (
                <button type="button" className="chip add" onClick={() => setAdding(true)}>
                  + Add
                </button>
              )}
            </div>
            {g.id === 'custom' && adding && (
              <div className="row" style={{ marginTop: 8 }}>
                <input
                  className="field"
                  autoFocus
                  placeholder="e.g. boba, MSG, red sauce"
                  value={newTag}
                  onChange={(e) => setNewTag(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && addCustom()}
                />
                <button type="button" className="btn" onClick={addCustom} disabled={!newTag.trim()}>
                  Add
                </button>
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}
