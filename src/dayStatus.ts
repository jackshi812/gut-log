import type { DayLog, Episode } from './types'

export type DayStatus = 'good' | 'meh' | 'bad' | 'unknown'

/**
 * Colour for a calendar day.
 * - bad: you rated it bad, or any episode was severity >= 4, or 3+ episodes
 * - meh: you rated it meh, or there was any episode
 * - good: rated good with no episodes
 * - unknown: no check-in and no episodes (could be fine, could be forgot)
 * Your own rating wins when it is worse than the episode-based guess,
 * and episodes win when they are worse than your rating.
 */
export function dayStatus(log: DayLog | undefined, episodes: Episode[]): DayStatus {
  const rank: Record<DayStatus, number> = { unknown: -1, good: 0, meh: 1, bad: 2 }
  let fromEpisodes: DayStatus = 'unknown'
  if (episodes.length > 0) {
    const worst = Math.max(...episodes.map((e) => e.severity))
    fromEpisodes = worst >= 4 || episodes.length >= 3 ? 'bad' : 'meh'
  }
  const fromRating: DayStatus = log?.rating ?? 'unknown'
  return rank[fromRating] >= rank[fromEpisodes] ? fromRating : fromEpisodes
}
