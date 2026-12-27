export const initial = { minutes: 4, outcome: 'changed', mode: 'keep' };
export const bounds = { min: 1, max: 30 };
export const fadeAt = 3; // minutes on the invented clock
export const schedule = [0, 2, 10, 30]; // Microsoft's opt-in schedule, seconds
export const speed = 10;
export const replyDelay = 2600;
export const uncheckedPhases = ['offer', 'taking', 'reveal'];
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
];
export const isWaiting = (p) => p === 'changed' || p === 'same';
export const isDown = (p) => p === 'retrying' || p === 'stopped';
export const isOld = (p) => isDown(p) || p === 'restoring' || p === 'checking' || p === 'failed';
export const validMinutes = (v) => /^[1-9]\d?$/.test(v) && +v >= bounds.min && +v <= bounds.max;
export function delay(mode, count) {
    if (mode === 'keep')
        return count === 0 ? 0 : 900;
    return count < schedule.length ? (schedule[count] * 1000) / speed : null;
}
export function confirmed(snapshot, previous) {
    if (!snapshot ||
        !Number.isSafeInteger(snapshot.revision) ||
        snapshot.revision <= previous.revision ||
        snapshot.answered !== false ||
        ![null, 'next', 'first'].includes(snapshot.caller))
        return 'failed';
    if (snapshot.caller === null)
        return 'gone';
    return previous.caller === snapshot.caller ? 'same' : 'changed';
}
export function answer(snapshot, id, revision) {
    if (!snapshot.caller || snapshot.answered || id !== snapshot.caller || revision !== snapshot.revision)
        return false;
    snapshot.answered = true;
    return true;
}
// The deliberately naive desk accepts the current call without specifying who it saw.
export function answerWaiting(snapshot) {
    if (!snapshot.caller || snapshot.answered)
        return null;
    snapshot.answered = true;
    return { ...snapshot };
}
