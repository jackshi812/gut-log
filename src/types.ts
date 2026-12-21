export type IntakeKind = 'eat' | 'drink'

/** A food or drink you have logged before; remembers its "what's in it" tags. */
export interface Item {
  id?: number
  name: string
  /** lowercase name, used for uniqueness + search */
  key: string
  kind: IntakeKind
  tags: string[]
  useCount: number
  lastUsed: number
}

export interface IntakeItem {
  itemId: number
  name: string
  /** snapshot of the item's tags at log time */
  tags: string[]
}

/** One "Ate" or "Drank" log. */
export interface Intake {
  id?: number
  kind: IntakeKind
  /** epoch ms */
  time: number
  /** local YYYY-MM-DD */
  day: string
  items: IntakeItem[]
  /** "how you had it" tags: empty stomach, large/fast, eating out, late night */
  context: string[]
  note?: string
}

export type EpisodeType = 'pain' | 'diarrhea' | 'bloating' | 'nausea' | 'urgency' | 'gas' | 'reflux'

export interface Episode {
  id?: number
  time: number
  day: string
  types: EpisodeType[]
  severity: 1 | 2 | 3 | 4 | 5
  bristol?: number
  durationMin?: number
  note?: string
}

export type DayRating = 'good' | 'meh' | 'bad'

/** Per-day record: evening check-in + water counter. */
export interface DayLog {
  day: string
  rating?: DayRating
  sleepHours?: number
  stress?: number
  meds?: string
  water: number
  note?: string
  checkedInAt?: number
}

export interface CustomTag {
  id: string
  label: string
  group: string
}
