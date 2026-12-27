// UI-independent rules for the local call desk. Keep connection and identity separate.
export type Outcome = 'changed' | 'same' | 'gone'
export type Mode = 'keep' | 'limit'
export type Scenario = { minutes: number; outcome: Outcome; mode: Mode }
export type Caller = 'first' | 'next'
export type Snapshot = { caller: Caller | null; revision: number; answered: boolean }
export const initial: Scenario = { minutes: 4, outcome: 'changed', mode: 'keep' }
export const bounds = { min: 1, max: 30 }
export const fadeAt = 3 // minutes on the invented clock
export const schedule = [0, 2, 10, 30] // Microsoft's opt-in schedule, seconds
export const speed = 10
export const replyDelay = 2600
export const uncheckedPhases = ['offer', 'taking', 'reveal'] as const
export type Desk = 'unchecked' | 'replay' | 'practice'
export const phases = [
  'retrying',
  'stopped',
  'restoring',
  'checking',
  'changed',
  'same',
  'gone',
  'answering',
  'answered',
  'failed',
] as const
export type Phase = (typeof phases)[number] | (typeof uncheckedPhases)[number]
export const isWaiting = (p: Phase) => p === 'changed' || p === 'same'
export const isDown = (p: Phase) => p === 'retrying' || p === 'stopped'
export const isOld = (p: Phase) => isDown(p) || p === 'restoring' || p === 'checking' || p === 'failed'
export const validMinutes = (v: string) => /^[1-9]\d?$/.test(v) && +v >= bounds.min && +v <= bounds.max
export function delay(mode: Mode, count: number) {
  if (mode === 'keep') return count === 0 ? 0 : 900
  return count < schedule.length ? (schedule[count] * 1000) / speed : null
}
export function confirmed(snapshot: Snapshot, previous: Snapshot): Phase {
  if (
    !snapshot ||
    !Number.isSafeInteger(snapshot.revision) ||
    snapshot.revision <= previous.revision ||
    snapshot.answered !== false ||
    ![null, 'next', 'first'].includes(snapshot.caller)
  )
    return 'failed'
  if (snapshot.caller === null) return 'gone'
  return previous.caller === snapshot.caller ? 'same' : 'changed'
}
export function answer(snapshot: Snapshot, id: Caller, revision: number): boolean {
  if (!snapshot.caller || snapshot.answered || id !== snapshot.caller || revision !== snapshot.revision)
    return false
  snapshot.answered = true
  return true
}

// The deliberately naive desk accepts the current call without specifying who it saw.
export function answerWaiting(snapshot: Snapshot): Snapshot | null {
  if (!snapshot.caller || snapshot.answered) return null
  snapshot.answered = true
  return { ...snapshot }
}
