import { useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, exportAll, importAll, isBackup, updateItemTags } from '../db'
import { dayKey } from '../dates'
import { tagLabel } from '../tags'
import type { Item } from '../types'
import { TagEditor } from '../components/TagEditor'

const LAST_BACKUP_KEY = 'gutlog.lastBackup'

export function lastBackupAt(): number | null {
  const v = localStorage.getItem(LAST_BACKUP_KEY)
  return v ? Number(v) : null
}

function isStandalone(): boolean {
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  )
}

export function SettingsScreen({ toast }: { toast: (msg: string) => void }) {
  const fileRef = useRef<HTMLInputElement>(null)
  const [lastBackup, setLastBackup] = useState(lastBackupAt())
  const [editingItem, setEditingItem] = useState<number | null>(null)
  const items = useLiveQuery(() => db.items.orderBy('useCount').reverse().toArray(), []) ?? []
  const custom = useLiveQuery(() => db.customTags.toArray(), []) ?? []
  const counts = useLiveQuery(
    async () => ({ intakes: await db.intakes.count(), episodes: await db.episodes.count(), days: await db.days.count() }),
    [],
  )
  const persisted = useLiveQuery(async () => (navigator.storage?.persisted ? navigator.storage.persisted() : null), [])

  async function doExport() {
    const data = await exportAll(db)
    const json = JSON.stringify(data, null, 2)
    const name = `gut-log-backup-${dayKey()}.json`
    const file = new File([json], name, { type: 'application/json' })
    try {
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: 'Gut Log backup' })
      } else {
        const url = URL.createObjectURL(file)
        const a = document.createElement('a')
        a.href = url
        a.download = name
        a.click()
        setTimeout(() => URL.revokeObjectURL(url), 2000)
      }
      const now = Date.now()
      localStorage.setItem(LAST_BACKUP_KEY, String(now))
      setLastBackup(now)
      toast('Backup exported')
    } catch (e) {
      if ((e as Error).name !== 'AbortError') toast('Export failed')
    }
  }

  async function doImport(file: File) {
    try {
      const parsed = JSON.parse(await file.text())
      if (!isBackup(parsed)) {
        toast('That file is not a Gut Log backup')
        return
      }
      const summary = `${parsed.intakes.length} meals/drinks, ${parsed.episodes.length} episodes, ${parsed.days.length} days`
      if (!confirm(`Replace ALL current data with this backup?\n\n${summary}\n\nThis cannot be undone.`)) return
      await importAll(db, parsed)
      toast('Backup restored')
    } catch {
      toast('Could not read that file')
    }
  }

  async function deleteItem(item: Item) {
    if (!confirm(`Remove “${item.name}” from your list? Past entries keep it.`)) return
    await db.items.delete(item.id!)
    setEditingItem(null)
  }

  async function deleteCustomTag(id: string, label: string) {
    if (!confirm(`Delete tag “${label}”? It will be removed from your foods and drinks list.`)) return
    await db.transaction('rw', db.items, db.customTags, async () => {
      await db.customTags.delete(id)
      await db.items.toCollection().modify((it) => {
        it.tags = it.tags.filter((t) => t !== id)
      })
    })
  }

  const daysSinceBackup = lastBackup ? Math.floor((Date.now() - lastBackup) / 86_400_000) : null
  const hasData = (counts?.intakes ?? 0) + (counts?.episodes ?? 0) > 0

  return (
    <>
      <header className="screen-head">
        <div className="grow">
          <h1>Settings</h1>
          <div className="sub">Data stays on this phone only</div>
        </div>
      </header>

      {!isStandalone() && (
        <div className="card">
          <h2>Install on your iPhone</h2>
          <ol className="steps">
            <li>Open this page in <b>Safari</b>.</li>
            <li>
              Tap <b>•••</b> at the bottom right next to the address bar, then <b>Share</b>. (Older iOS: the Share
              button, a square with an arrow, sits right in the bottom toolbar.)
            </li>
            <li>
              Scroll down and tap <b>Add to Home Screen</b> (it may be under <b>View More</b>). Keep <b>Open as Web
              App</b> on, then tap <b>Add</b>.
            </li>
            <li>Open Gut Log from your home screen from now on — it works offline.</li>
          </ol>
          <p className="small muted" style={{ marginBottom: 0 }}>
            Data saved here in the browser and data in the home-screen app are separate, so start logging after you
            install.
          </p>
        </div>
      )}

      <div className="card">
        <h2>Backup</h2>
        {hasData && (daysSinceBackup == null || daysSinceBackup >= 7) && (
          <div className="banner">
            {daysSinceBackup == null ? 'No backup yet.' : `Last backup ${daysSinceBackup} days ago.`} If you lose or
            reset this phone, un-backed-up logs are gone.
          </div>
        )}
        <p className="small muted" style={{ marginTop: 0 }}>
          {counts
            ? `${counts.intakes} meals/drinks · ${counts.episodes} episode${counts.episodes === 1 ? '' : 's'} · ${counts.days} day${counts.days === 1 ? '' : 's'} logged.`
            : ''}{' '}
          {lastBackup ? `Last backup: ${new Date(lastBackup).toLocaleDateString()}.` : ''}
          {persisted === false && ' Storage is not marked persistent yet — installing to home screen helps.'}
        </p>
        <div className="row">
          <button className="btn" style={{ flex: 1 }} onClick={doExport}>
            Export backup
          </button>
          <button className="btn secondary" style={{ flex: 1 }} onClick={() => fileRef.current?.click()}>
            Restore…
          </button>
        </div>
        <p className="small muted" style={{ marginBottom: 0 }}>
          Export opens the share sheet — choose <b>Save to Files</b> (iCloud Drive) or AirDrop it to your Mac.
        </p>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0]
            if (f) doImport(f)
            e.target.value = ''
          }}
        />
      </div>

      <div className="card">
        <h2>Evening reminder</h2>
        <p className="small muted" style={{ marginTop: 0 }}>
          Web apps can't schedule notifications on iPhone, so use a Shortcuts automation (one-time setup, 1 minute):
        </p>
        <ol className="steps">
          <li>
            Open the <b>Shortcuts</b> app → <b>Automation</b> tab → <b>+</b>.
          </li>
          <li>
            Pick <b>Time of Day</b>, set <b>9:00 PM</b>, <b>Daily</b>, and choose <b>Run Immediately</b>.
          </li>
          <li>
            Tap <b>New Blank Automation</b> → add action <b>Open App</b> → choose <b>Gut Log</b>.
          </li>
          <li>Optional: add a second automation at 2 PM as a lunch reminder.</li>
        </ol>
      </div>

      <div className="card">
        <h2>My foods & drinks</h2>
        <p className="small muted" style={{ marginTop: 0 }}>
          Tap one to change what's in it. Changes apply to future logs.
        </p>
        {items.length === 0 && <div className="empty">None yet.</div>}
        {items.map((it) => (
          <div key={it.id}>
            <button className="list-row" onClick={() => setEditingItem(editingItem === it.id ? null : it.id!)}>
              <span>{it.kind === 'eat' ? '🍽' : '🥤'}</span>
              <span className="grow">
                <div>{it.name}</div>
                <div className="small muted">
                  {it.tags.length ? it.tags.map((t) => tagLabel(t, custom)).join(' · ') : 'No tags'}
                </div>
              </span>
              <span className="small muted">{it.useCount}×</span>
            </button>
            {editingItem === it.id && (
              <div style={{ paddingBottom: 10 }}>
                <TagEditor value={it.tags} onChange={(tags) => updateItemTags(db, it.id!, tags)} />
                <div className="row">
                  <button className="btn secondary" onClick={() => db.items.update(it.id!, { kind: it.kind === 'eat' ? 'drink' : 'eat' })}>
                    Make it a {it.kind === 'eat' ? 'drink' : 'food'}
                  </button>
                  <button className="link remove" onClick={() => deleteItem(it)}>
                    Remove
                  </button>
                </div>
              </div>
            )}
          </div>
        ))}
      </div>

      {custom.length > 0 && (
        <div className="card">
          <h2>My tags</h2>
          {custom.map((t) => (
            <div className="list-row" key={t.id}>
              <span className="grow">{t.label}</span>
              <button className="link remove" onClick={() => deleteCustomTag(t.id, t.label)}>
                Delete
              </button>
            </div>
          ))}
        </div>
      )}

      <p className="small muted" style={{ textAlign: 'center' }}>
        Gut Log v1 · not medical advice. See a doctor for blood in stool, weight loss, fever, or symptoms that wake you
        at night.
      </p>
    </>
  )
}
