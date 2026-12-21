import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db'
import { fmtSince } from '../dates'

/** Running count of time since the most recent logged stomach episode. */
export function SinceLastAche() {
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    const tick = () => setNow(Date.now())
    const id = setInterval(tick, 60_000)
    document.addEventListener('visibilitychange', tick)
    return () => {
      clearInterval(id)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [])

  // Latest episode that isn't in the future (ignore entries logged ahead of time).
  const last = useLiveQuery(
    async () => (await db.episodes.where('time').belowOrEqual(now).reverse().first()) ?? null,
    [now],
  )
  if (last === undefined) return null

  return (
    <div className="since" role="status">
      {last ? (
        <>
          <b>{fmtSince(now - last.time)}</b> since last stomach ache
        </>
      ) : (
        'No stomach aches logged yet'
      )}
    </div>
  )
}
