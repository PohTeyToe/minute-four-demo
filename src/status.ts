import { c } from '../copy.js'
import { isOld, isWaiting, type Caller, type Phase } from './desk.js'

// The illustrated and text-only desks, history and live region share the same announcement.
export function message(phase: Phase, minutes: number, caller: Caller | null) {
  const name = caller ? c[caller] : c.empty
  const fact = c.say[phase]
    .replace('{first}', c.first)
    .replace('{next}', c.next)
    .replace('{name}', name)
    .replace('{time}', c.minutes(minutes))
  const age = isOld(phase) ? c.age(c.minutes(minutes)) + '.' : ''
  const availability = isWaiting(phase) ? c.allowed : isOld(phase) || phase === 'gone' ? c.blocked : ''
  return [fact, age, availability].filter(Boolean).join(' ')
}
