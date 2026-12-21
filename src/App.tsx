import { useCallback, useEffect, useState } from 'react'
import { dayKey } from './dates'
import type { SheetState } from './sheets'
import { DayView } from './screens/DayView'
import { CalendarScreen } from './screens/CalendarScreen'
import { SettingsScreen } from './screens/SettingsScreen'
import { IntakeSheet } from './components/IntakeSheet'
import { EpisodeSheet } from './components/EpisodeSheet'
import { CheckInSheet } from './components/CheckInSheet'

type Tab = 'today' | 'calendar' | 'settings'

const TABS: { id: Tab; label: string; icon: string }[] = [
  { id: 'today', label: 'Today', icon: '📝' },
  { id: 'calendar', label: 'Calendar', icon: '📅' },
  { id: 'settings', label: 'Settings', icon: '⚙️' },
]

export default function App() {
  const [tab, setTab] = useState<Tab>('today')
  const [today, setToday] = useState(dayKey())
  const [openDay, setOpenDay] = useState<string | null>(null)
  const now = new Date()
  const [calMonth, setCalMonth] = useState({ year: now.getFullYear(), month: now.getMonth() })
  const [sheet, setSheet] = useState<SheetState>(null)
  const [toastMsg, setToastMsg] = useState<string | null>(null)

  // Roll "Today" over at midnight / when the app comes back to the foreground.
  useEffect(() => {
    const refresh = () => setToday(dayKey())
    const id = setInterval(refresh, 60_000)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      clearInterval(id)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [])

  useEffect(() => {
    navigator.storage?.persist?.().catch(() => {})
  }, [])

  const toast = useCallback((msg: string) => {
    setToastMsg(msg)
    setTimeout(() => setToastMsg((m) => (m === msg ? null : m)), 1800)
  }, [])

  const closeSheet = useCallback(() => setSheet(null), [])
  const onSaved = useCallback(
    (msg: string) => {
      setSheet(null)
      toast(msg)
    },
    [toast],
  )

  function selectTab(t: Tab) {
    setTab(t)
    if (t === 'calendar') setOpenDay(null)
    window.scrollTo(0, 0)
  }

  return (
    <>
      <main className="app">
        {tab === 'today' && <DayView day={today} openSheet={setSheet} />}
        {tab === 'calendar' &&
          (openDay ? (
            <DayView
              day={openDay}
              openSheet={setSheet}
              onBack={() => setOpenDay(null)}
              onChangeDay={(d) => (d === today ? (setOpenDay(null), setTab('today')) : setOpenDay(d))}
            />
          ) : (
            <CalendarScreen
              year={calMonth.year}
              month={calMonth.month}
              onMonthChange={(year, month) => setCalMonth({ year, month })}
              onOpenDay={(d) => {
                if (d === today) setTab('today')
                else setOpenDay(d)
                window.scrollTo(0, 0)
              }}
            />
          ))}
        {tab === 'settings' && <SettingsScreen toast={toast} />}
      </main>

      <nav className="tabbar" aria-label="Main">
        <div className="tabbar-inner">
          {TABS.map((t) => (
            <button key={t.id} className="tab" aria-current={tab === t.id ? 'page' : undefined} onClick={() => selectTab(t.id)}>
              <span className="ti">{t.icon}</span>
              {t.label}
            </button>
          ))}
        </div>
      </nav>

      {sheet?.type === 'intake' && (
        <IntakeSheet
          key={`i-${sheet.editing?.id ?? 'new'}`}
          kind={sheet.kind}
          day={sheet.day}
          editing={sheet.editing}
          onClose={closeSheet}
          onSaved={onSaved}
        />
      )}
      {sheet?.type === 'episode' && (
        <EpisodeSheet key={`e-${sheet.editing?.id ?? 'new'}`} day={sheet.day} editing={sheet.editing} onClose={closeSheet} onSaved={onSaved} />
      )}
      {sheet?.type === 'checkin' && <CheckInSheet day={sheet.day} log={sheet.log} onClose={closeSheet} onSaved={onSaved} />}

      {toastMsg && (
        <div className="toast" role="status">
          {toastMsg}
        </div>
      )}
    </>
  )
}
