import 'fake-indexeddb/auto'
import { describe, expect, it, beforeEach } from 'vitest'
import { dayStatus } from '../src/dayStatus'
import { addDays, dayKey, fmtSince, fromLocalInput, monthGrid, toLocalInput } from '../src/dates'
import { isLateNight } from '../src/tags'
import {
  GutDB, addWater, deleteIntake, exportAll, findOrCreateItem, importAll, isBackup, patchDay, saveIntake,
} from '../src/db'
import type { Episode } from '../src/types'

const ep = (severity: Episode['severity']): Episode => ({ time: 0, day: '2026-12-01', types: ['pain'], severity })

describe('dayStatus', () => {
  it('is unknown with nothing logged', () => expect(dayStatus(undefined, [])).toBe('unknown'))
  it('uses the rating when no episodes', () => expect(dayStatus({ day: 'x', water: 0, rating: 'good' }, [])).toBe('good'))
  it('mild episode makes a good-rated day meh', () =>
    expect(dayStatus({ day: 'x', water: 0, rating: 'good' }, [ep(2)])).toBe('meh'))
  it('severity 4+ is bad', () => expect(dayStatus(undefined, [ep(4)])).toBe('bad'))
  it('3 episodes is bad', () => expect(dayStatus(undefined, [ep(1), ep(1), ep(2)])).toBe('bad'))
  it('bad rating wins over mild episode', () =>
    expect(dayStatus({ day: 'x', water: 0, rating: 'bad' }, [ep(1)])).toBe('bad'))
})

describe('dates', () => {
  it('round-trips datetime-local', () => {
    const t = new Date(2026, 11, 21, 21, 5).getTime()
    expect(toLocalInput(t)).toBe('2026-12-21T21:05')
    expect(fromLocalInput('2026-12-21T21:05')).toBe(t)
  })
  it('adds days across month end', () => expect(addDays('2026-12-31', 1)).toBe('2027-01-01'))
  it('builds a sunday-first month grid', () => {
    const g = monthGrid(2026, 11) // Dec 2026 starts on a Tuesday
    expect(g.slice(0, 3)).toEqual([null, null, '2026-12-01'])
    expect(g.length % 7).toBe(0)
    expect(g.filter(Boolean)).toHaveLength(31)
  })
  it('marks late night', () => {
    expect(isLateNight(new Date(2026, 0, 1, 23).getTime())).toBe(true)
    expect(isLateNight(new Date(2026, 0, 1, 2).getTime())).toBe(true)
    expect(isLateNight(new Date(2026, 0, 1, 12).getTime())).toBe(false)
  })
})

describe('fmtSince', () => {
  const H = 3_600_000
  it('under an hour', () => expect(fmtSince(20 * 60_000)).toBe('less than an hour'))
  it('hours only', () => expect(fmtSince(5 * H + 59 * 60_000)).toBe('5 hours'))
  it('singulars', () => expect(fmtSince(25 * H)).toBe('1 day 1 hour'))
  it('days and hours', () => expect(fmtSince(77 * H)).toBe('3 days 5 hours'))
  it('whole days', () => expect(fmtSince(48 * H)).toBe('2 days 0 hours'))
})

describe('db', () => {
  let db: GutDB
  beforeEach(async () => {
    db = new GutDB('test-' + Math.random())
    await db.open()
  })

  it('seeds starter drinks', async () => {
    const coffee = await db.items.where('key').equals('coffee').first()
    expect(coffee?.tags).toContain('caffeine')
  })

  it('dedupes items case-insensitively and tracks use count', async () => {
    const a = await findOrCreateItem(db, 'Pad Thai', 'eat', ['spicy'])
    const b = await findOrCreateItem(db, ' pad thai ', 'eat', [])
    expect(b.id).toBe(a.id)
    const t = new Date(2026, 11, 21, 12).getTime()
    await saveIntake(db, { kind: 'eat', time: t, day: dayKey(t), items: [{ itemId: a.id!, name: a.name, tags: a.tags }], context: [] })
    expect((await db.items.get(a.id!))!.useCount).toBe(1)
    const saved = (await db.intakes.toArray())[0]
    // editing does not double-count
    await saveIntake(db, { ...saved, note: 'edited' })
    expect((await db.items.get(a.id!))!.useCount).toBe(1)
    await deleteIntake(db, saved.id!)
    expect((await db.items.get(a.id!))!.useCount).toBe(0)
  })

  it('water never goes negative and patchDay merges', async () => {
    await addWater(db, '2026-12-21', 1)
    await addWater(db, '2026-12-21', -3)
    await patchDay(db, '2026-12-21', { rating: 'meh' })
    await addWater(db, '2026-12-21', 2)
    expect(await db.days.get('2026-12-21')).toMatchObject({ water: 2, rating: 'meh' })
  })

  it('backup round-trips', async () => {
    await patchDay(db, '2026-12-20', { rating: 'bad', stress: 4 })
    await db.episodes.add({ time: 1, day: '2026-12-20', types: ['diarrhea'], severity: 4, bristol: 7 })
    const backup = JSON.parse(JSON.stringify(await exportAll(db)))
    expect(isBackup(backup)).toBe(true)
    const other = new GutDB('test-restore-' + Math.random())
    await other.open()
    await importAll(other, backup)
    expect(await other.episodes.count()).toBe(1)
    expect(await other.items.count()).toBe(await db.items.count())
    expect((await other.days.get('2026-12-20'))?.stress).toBe(4)
  })
})
