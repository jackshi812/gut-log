import Dexie, { type EntityTable } from 'dexie'
import type { CustomTag, DayLog, Episode, Intake, IntakeKind, Item } from './types'

export class GutDB extends Dexie {
  items!: EntityTable<Item, 'id'>
  intakes!: EntityTable<Intake, 'id'>
  episodes!: EntityTable<Episode, 'id'>
  days!: EntityTable<DayLog, 'day'>
  customTags!: EntityTable<CustomTag, 'id'>

  constructor(name = 'gut-log') {
    super(name)
    this.version(1).stores({
      items: '++id, &key, kind, useCount, lastUsed',
      intakes: '++id, time, day, kind',
      episodes: '++id, time, day',
      days: 'day',
      customTags: 'id',
    })
    // Starter drinks so the first log is one tap; edit or ignore them freely.
    this.on('populate', (tx) => {
      const seed: [string, string[]][] = [
        ['Coffee', ['caffeine', 'very-hot']],
        ['Iced coffee', ['caffeine', 'iced']],
        ['Latte', ['caffeine', 'dairy']],
        ['Milk tea / boba', ['dairy', 'caffeine', 'very-sweet', 'iced']],
        ['Tea', ['caffeine', 'very-hot']],
        ['Milk', ['dairy']],
        ['Juice', ['fructose', 'very-sweet']],
        ['Soda', ['carbonated', 'very-sweet', 'fructose']],
        ['Sparkling water', ['carbonated']],
        ['Beer', ['alcohol', 'carbonated', 'gluten']],
        ['Wine', ['alcohol']],
        ['Energy drink', ['caffeine', 'carbonated', 'very-sweet']],
      ]
      tx.table('items').bulkAdd(
        seed.map(([name, tags]) => ({
          name,
          key: name.toLowerCase(),
          kind: 'drink',
          tags,
          useCount: 0,
          lastUsed: 0,
        })),
      )
    })
  }
}

export const db = new GutDB()

/* ---------- items ---------- */

export async function findOrCreateItem(
  database: GutDB,
  name: string,
  kind: IntakeKind,
  tags: string[],
): Promise<Item> {
  const key = name.trim().toLowerCase()
  const existing = await database.items.where('key').equals(key).first()
  if (existing) return existing
  const item: Item = { name: name.trim(), key, kind, tags, useCount: 0, lastUsed: 0 }
  item.id = await database.items.add(item)
  return item
}

export async function updateItemTags(database: GutDB, id: number, tags: string[]) {
  await database.items.update(id, { tags })
}

/* ---------- intakes ---------- */

/** Save a new intake or overwrite an existing one, bumping item usage. */
export async function saveIntake(database: GutDB, intake: Intake) {
  await database.transaction('rw', database.intakes, database.items, async () => {
    const isNew = intake.id == null
    if (isNew) {
      for (const it of intake.items) {
        const item = await database.items.get(it.itemId)
        if (item) {
          await database.items.update(it.itemId, {
            useCount: item.useCount + 1,
            lastUsed: Math.max(item.lastUsed, intake.time),
          })
        }
      }
    }
    await database.intakes.put(intake)
  })
}

export async function deleteIntake(database: GutDB, id: number) {
  await database.transaction('rw', database.intakes, database.items, async () => {
    const intake = await database.intakes.get(id)
    if (!intake) return
    for (const it of intake.items) {
      const item = await database.items.get(it.itemId)
      if (item) await database.items.update(it.itemId, { useCount: Math.max(0, item.useCount - 1) })
    }
    await database.intakes.delete(id)
  })
}

/* ---------- episodes ---------- */

export async function saveEpisode(database: GutDB, ep: Episode) {
  await database.episodes.put(ep)
}

export async function deleteEpisode(database: GutDB, id: number) {
  await database.episodes.delete(id)
}

/* ---------- days ---------- */

export async function getDay(database: GutDB, day: string): Promise<DayLog> {
  return (await database.days.get(day)) ?? { day, water: 0 }
}

export async function patchDay(database: GutDB, day: string, patch: Partial<DayLog>) {
  await database.transaction('rw', database.days, async () => {
    const current = await getDay(database, day)
    await database.days.put({ ...current, ...patch, day })
  })
}

export async function addWater(database: GutDB, day: string, delta: number) {
  await database.transaction('rw', database.days, async () => {
    const current = await getDay(database, day)
    await database.days.put({ ...current, water: Math.max(0, current.water + delta) })
  })
}

/* ---------- backup ---------- */

export interface Backup {
  app: 'gut-log'
  version: 1
  exportedAt: string
  items: Item[]
  intakes: Intake[]
  episodes: Episode[]
  days: DayLog[]
  customTags: CustomTag[]
}

export async function exportAll(database: GutDB): Promise<Backup> {
  return {
    app: 'gut-log',
    version: 1,
    exportedAt: new Date().toISOString(),
    items: await database.items.toArray(),
    intakes: await database.intakes.toArray(),
    episodes: await database.episodes.toArray(),
    days: await database.days.toArray(),
    customTags: await database.customTags.toArray(),
  }
}

export function isBackup(x: unknown): x is Backup {
  const b = x as Backup
  return (
    !!b &&
    b.app === 'gut-log' &&
    Array.isArray(b.items) &&
    Array.isArray(b.intakes) &&
    Array.isArray(b.episodes) &&
    Array.isArray(b.days)
  )
}

/** Replace everything with the backup's contents. */
export async function importAll(database: GutDB, b: Backup) {
  const tables = [database.items, database.intakes, database.episodes, database.days, database.customTags]
  await database.transaction('rw', tables, async () => {
    await Promise.all(tables.map((t) => t.clear()))
    await database.items.bulkAdd(b.items)
    await database.intakes.bulkAdd(b.intakes)
    await database.episodes.bulkAdd(b.episodes)
    await database.days.bulkAdd(b.days)
    await database.customTags.bulkAdd(b.customTags ?? [])
  })
}
