import { c } from '../copy.js';
import { isOld, isWaiting } from './desk.js';
// No cached identity is presented as current. This same text feeds the history and live region.
export function message(phase, minutes, caller) {
    const name = caller ? c[caller] : c.empty;
    const fact = c.say[phase]
        .replace('{first}', c.first)
        .replace('{next}', c.next)
        .replace('{name}', name);
    const age = isOld(phase) ? c.age(c.minutes(minutes)) + '.' : '';
    const availability = isWaiting(phase) ? c.allowed : isOld(phase) || phase === 'gone' ? c.blocked : '';
    return [fact, age, availability].filter(Boolean).join(' ');
}
