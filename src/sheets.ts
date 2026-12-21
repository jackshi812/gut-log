import type { DayLog, Episode, Intake, IntakeKind } from './types'

export type SheetState =
  | { type: 'intake'; kind: IntakeKind; day: string; editing?: Intake }
  | { type: 'episode'; day: string; editing?: Episode }
  | { type: 'checkin'; day: string; log: DayLog }
  | null

export type OpenSheet = (s: SheetState) => void
