import { useEffect, type ReactNode } from 'react'

interface Props {
  title: string
  onClose: () => void
  onSave?: () => void
  saveLabel?: string
  canSave?: boolean
  children: ReactNode
}

export function Sheet({ title, onClose, onSave, saveLabel = 'Save', canSave = true, children }: Props) {
  useEffect(() => {
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = prev
      window.removeEventListener('keydown', onKey)
    }
  }, [onClose])

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className="sheet-head">
          <button onClick={onClose}>Cancel</button>
          <h2>{title}</h2>
          {onSave ? (
            <button className="primary" onClick={onSave} disabled={!canSave}>
              {saveLabel}
            </button>
          ) : (
            <span style={{ minWidth: 64 }} />
          )}
        </div>
        <div className="sheet-body">{children}</div>
      </div>
    </div>
  )
}
