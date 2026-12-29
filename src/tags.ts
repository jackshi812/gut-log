import type { CustomTag, EpisodeType } from './types'

export interface TagDef {
  id: string
  label: string
  group: string
}

export interface TagGroup {
  id: string
  label: string
  hint: string
}

/** Layer 2 — "what's in it", remembered per item. */
export const TAG_GROUPS: TagGroup[] = [
  { id: 'common', label: 'Common triggers', hint: 'Most common food causes of diarrhea and bloating' },
  { id: 'sugars', label: 'Sugars', hint: 'Fructose and sugar alcohols pull water into the gut' },
  { id: 'prep', label: 'How it was made', hint: 'Fat and spice speed up the gut' },
  { id: 'drink', label: 'Drink properties', hint: 'Caffeine and alcohol speed up the gut; bubbles bloat' },
  { id: 'custom', label: 'My tags', hint: 'Tags you added yourself' },
]

export const BUILTIN_TAGS: TagDef[] = [
  { id: 'dairy', label: 'Dairy / lactose', group: 'common' },
  { id: 'garlic-onion', label: 'Garlic / onion', group: 'common' },
  { id: 'gluten', label: 'Gluten / wheat', group: 'common' },
  { id: 'beans', label: 'Beans / lentils', group: 'common' },
  { id: 'fructose', label: 'High fructose', group: 'sugars' },
  { id: 'sweetener', label: 'Sugar-free sweetener', group: 'sugars' },
  { id: 'very-sweet', label: 'Very sweet', group: 'sugars' },
  { id: 'spicy', label: 'Spicy', group: 'prep' },
  { id: 'greasy', label: 'Greasy / fried', group: 'prep' },
  { id: 'raw', label: 'Raw / salad', group: 'prep' },
  { id: 'leftovers', label: 'Leftovers / reheated', group: 'prep' },
  { id: 'caffeine', label: 'Caffeine', group: 'drink' },
  { id: 'alcohol', label: 'Alcohol', group: 'drink' },
  { id: 'carbonated', label: 'Carbonated', group: 'drink' },
  { id: 'iced', label: 'Iced / cold', group: 'drink' },
  { id: 'very-hot', label: 'Very hot', group: 'drink' },
]

/** Layer 3 — "how you had it", toggled each time. */
export const CONTEXT_TAGS: TagDef[] = [
  { id: 'empty-stomach', label: 'Empty stomach', group: 'context' },
  { id: 'large-fast', label: 'Large amount / fast', group: 'context' },
  { id: 'eating-out', label: 'Eating out / takeout', group: 'context' },
  { id: 'not-hot', label: 'Not hot / lukewarm', group: 'context' },
  { id: 'late-night', label: 'Late night', group: 'context' },
]

/** Hours (local) that auto-mark an intake as late night. */
export function isLateNight(time: number): boolean {
  const h = new Date(time).getHours()
  return h >= 22 || h < 4
}

export function allTags(custom: CustomTag[]): TagDef[] {
  return [...BUILTIN_TAGS, ...custom.map((c) => ({ id: c.id, label: c.label, group: 'custom' }))]
}

export function tagLabel(id: string, custom: CustomTag[] = []): string {
  return (
    BUILTIN_TAGS.find((t) => t.id === id)?.label ??
    CONTEXT_TAGS.find((t) => t.id === id)?.label ??
    custom.find((t) => t.id === id)?.label ??
    id
  )
}

export function customTagId(label: string): string {
  return 'c-' + label.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
}

export const EPISODE_TYPES: { id: EpisodeType; label: string }[] = [
  { id: 'pain', label: 'Pain / cramps' },
  { id: 'diarrhea', label: 'Diarrhea' },
  { id: 'urgency', label: 'Urgency' },
  { id: 'bloating', label: 'Bloating' },
  { id: 'gas', label: 'Gas' },
  { id: 'nausea', label: 'Nausea' },
  { id: 'reflux', label: 'Heartburn / reflux' },
]

export const BRISTOL: { n: number; label: string; detail: string }[] = [
  { n: 1, label: 'Hard lumps', detail: 'Separate hard lumps' },
  { n: 2, label: 'Lumpy log', detail: 'Sausage-shaped but lumpy' },
  { n: 3, label: 'Cracked log', detail: 'Sausage with cracks' },
  { n: 4, label: 'Smooth log', detail: 'Smooth, soft — ideal' },
  { n: 5, label: 'Soft blobs', detail: 'Soft blobs, clear edges' },
  { n: 6, label: 'Mushy', detail: 'Fluffy, ragged, mushy' },
  { n: 7, label: 'Watery', detail: 'Entirely liquid' },
]

export const DURATIONS: { min: number; label: string }[] = [
  { min: 10, label: '< 15 min' },
  { min: 40, label: '15–60 min' },
  { min: 120, label: '1–3 h' },
  { min: 240, label: '3 h +' },
]

export const SEVERITY_LABELS = ['', 'Barely', 'Mild', 'Moderate', 'Bad', 'Severe']
