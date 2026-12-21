const pad = (n: number) => String(n).padStart(2, '0')

/** Local calendar day key, YYYY-MM-DD. */
export function dayKey(d: Date | number = new Date()): string {
  const x = typeof d === 'number' ? new Date(d) : d
  return `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}`
}

export function parseDay(key: string): Date {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function addDays(key: string, n: number): string {
  const d = parseDay(key)
  d.setDate(d.getDate() + n)
  return dayKey(d)
}

/** Value for <input type="datetime-local">. */
export function toLocalInput(time: number): string {
  const d = new Date(time)
  return `${dayKey(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export function fromLocalInput(v: string): number {
  const [date, hm] = v.split('T')
  const [y, m, d] = date.split('-').map(Number)
  const [h, min] = (hm ?? '00:00').split(':').map(Number)
  return new Date(y, m - 1, d, h, min).getTime()
}

/** A timestamp on `day` using the current clock time (for logging onto a past day). */
export function timeOnDay(day: string, now = new Date()): number {
  const d = parseDay(day)
  d.setHours(now.getHours(), now.getMinutes(), 0, 0)
  return d.getTime()
}

export function fmtTime(time: number): string {
  return new Date(time).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
}

export function fmtDayLong(key: string): string {
  return parseDay(key).toLocaleDateString([], { weekday: 'long', month: 'short', day: 'numeric' })
}

export function fmtMonth(year: number, month: number): string {
  return new Date(year, month, 1).toLocaleDateString([], { month: 'long', year: 'numeric' })
}

/** 6x7 grid of day keys (Sunday-first) covering the given month; null = outside month. */
export function monthGrid(year: number, month: number): (string | null)[] {
  const first = new Date(year, month, 1)
  const daysInMonth = new Date(year, month + 1, 0).getDate()
  const cells: (string | null)[] = []
  for (let i = 0; i < first.getDay(); i++) cells.push(null)
  for (let d = 1; d <= daysInMonth; d++) cells.push(dayKey(new Date(year, month, d)))
  while (cells.length % 7 !== 0) cells.push(null)
  return cells
}

/** "3 days 5 hours" style duration; under an hour returns "less than an hour". */
export function fmtSince(ms: number): string {
  const totalHours = Math.floor(Math.max(0, ms) / 3_600_000)
  if (totalHours < 1) return 'less than an hour'
  const days = Math.floor(totalHours / 24)
  const hours = totalHours % 24
  const d = `${days} day${days === 1 ? '' : 's'}`
  const h = `${hours} hour${hours === 1 ? '' : 's'}`
  return days === 0 ? h : `${d} ${h}`
}
