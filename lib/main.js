import { c } from '../copy.js';
import { layout, icon } from './layout.js';
import { LocalLink } from './link.js';
import { initial, replyDelay, bounds, confirmed, isDown, isOld, isWaiting, validMinutes, fadeAt, minuteMs, openingPhase, isOpening, phases, } from './desk.js';
import { message } from './status.js';
const el = (id) => document.getElementById(id);
const input = (id) => el(id);
el('app').innerHTML = layout;
const app = el('desk');
let phase = 'warning';
let run = initial;
let latest = { caller: 'first', revision: 1, answered: false };
let link;
let hub;
let started = 0;
let asked = false;
let booting = true;
let missed = false;
let paused = false;
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const locked = (id, value) => el(id).setAttribute('aria-disabled', String(value));
const status = () => message(phase, run.minutes, latest.caller);
const notice = el('live');
function announce(text) {
    const row = document.createElement('li');
    const time = document.createElement('span');
    time.textContent = c.timeMark(((performance.now() - started) / 1000).toFixed(1));
    row.append(time, document.createTextNode(text));
    el('history').prepend(row);
    // A fresh node also generates a mutation for two identical queries.
    notice.replaceChildren(document.createTextNode(text));
}
// Only the illustrated minutes are accelerated. SignalR uses real browser time.
let tick;
let due = 0;
let remaining = minuteMs;
function stopClock() {
    if (tick !== undefined) {
        clearTimeout(tick);
        const now = performance.now();
        advanceRetryAge(now);
        remaining = Math.max(0, due - now);
        tick = undefined;
    }
}
function paintTime() {
    el('elapsed').textContent = c.timer(run.minutes);
    document
        .querySelectorAll('.ticks i')
        .forEach((bar, index) => bar.classList.toggle('filled', index < run.minutes));
}
// Repaint the readings without touching focus, the live region or its history.
function paintReading() {
    el('ageValue').textContent = isOld(phase) ? c.age(run.minutes) : c.fresh;
    const text = status();
    el('transcript').textContent = text;
    el('report').textContent = text;
    el('report').hidden = !asked || el('intro').textContent === text;
}
function advanceRetryAge(now) {
    if (phase !== 'retrying' || tick === undefined || now < due)
        return;
    // A background tab can miss several timeouts. Count elapsed minutes, not callbacks.
    const minutes = 1 + Math.floor((now - due) / minuteMs);
    due += minutes * minuteMs;
    run.minutes += minutes;
    if (!el('warning').hidden && run.minutes >= fadeAt) {
        el('warning').hidden = true;
        el('flash').classList.add('leaving');
    }
    paintReading();
    el('rules').querySelector('tr[aria-current] td').textContent = status();
}
function scheduleTick() {
    if (paused || booting)
        return;
    if (phase !== 'retrying' && (reduced.matches || !isOpening(phase) || run.minutes >= initial.minutes))
        return;
    due = performance.now() + remaining;
    tick = window.setTimeout(() => {
        if (phase === 'retrying') {
            advanceRetryAge(performance.now());
            remaining = Math.max(0, due - performance.now());
        }
        else {
            remaining = minuteMs;
            run.minutes++;
            paintTime();
            if (openingPhase(run.minutes) !== phase) {
                el('flash').classList.toggle('leaving', run.minutes === fadeAt);
                update(openingPhase(run.minutes));
            }
        }
        tick = undefined;
        scheduleTick();
    }, remaining);
}
function draw() {
    const opening = isOpening(phase);
    const canAnswer = (opening || isWaiting(phase)) && !booting;
    const old = isOld(phase);
    const lost = opening ||
        isDown(phase) ||
        phase === 'restoring' ||
        (phase === 'failed' && hub.state !== 'Connected');
    const name = latest.caller ? c[latest.caller] : c.empty;
    app.dataset.phase = phase;
    app.classList.toggle('opening', opening);
    app.classList.toggle('offline', lost);
    for (const id of ['scenario', 'lab', 'restart', 'restore'])
        el(id).hidden = opening;
    el('another').hidden = phase !== 'answered';
    el('timeline').hidden = !opening;
    el('source').hidden = !opening;
    const plain = app.classList.contains('plain');
    // The transcript already contains the full status. Keep any failed pickup visible.
    el('intro').hidden = opening || (plain && !(missed && isDown(phase)));
    el('condition').innerHTML = opening
        ? c.exampleLabel
        : icon(lost ? 'cut' : 'restore') + (lost ? c.lost : phase === 'checking' ? c.back : c.live);
    const headline = c.headlines[phase];
    el('headline').textContent = headline[0];
    el('emphasis').textContent = headline[1].replace('{name}', name);
    el('intro').textContent = isDown(phase)
        ? [missed ? c.missed : '', plain ? '' : c.restoreHint(c.first)].filter(Boolean).join(' ')
        : status();
    el('skip').setAttribute('href', opening ? '#answer' : '#ask');
    paintTime();
    el('badge').hidden = opening;
    el('age').hidden = opening;
    if (!isOpening(phase)) {
        const badge = phase === 'retrying' || phase === 'checking' || phase === 'restoring'
            ? 'retry'
            : phase === 'stopped' || phase === 'failed'
                ? 'warn'
                : 'check';
        el('badge').innerHTML = icon(badge) + c.status[phase];
    }
    el('caption').textContent = opening
        ? ''
        : old
            ? c.last
            : phase === 'answered'
                ? c.speaking
                : latest.caller
                    ? c.now
                    : '';
    el('name').textContent = name;
    el('face').src = 'assets/' + (latest.caller ?? 'none') + '.svg';
    el('warning').hidden = !(phase === 'warning' || (isDown(phase) && run.minutes < fadeAt));
    if (phase !== 'fading' && !isDown(phase))
        el('flash').classList.remove('fading', 'leaving');
    el('answer').setAttribute('aria-describedby', plain ? 'transcript' : opening ? 'name' : 'name badge');
    el('answer').innerHTML =
        icon(canAnswer || phase === 'answered' ? 'phone' : 'lock') +
            (phase === 'answered' ? c.answerActive : c.answer);
    locked('answer', !canAnswer);
    el('restore').innerHTML = phase === 'failed' ? icon('retry') + c.retry : icon('restore') + c.restore;
    locked('restore', (!isDown(phase) && phase !== 'failed') || booting);
    paintReading();
    el('rules').innerHTML = phases
        .map((p) => `<tr${p === phase ? ' aria-current="step"' : ''}><th scope="row">${c.status[p]}</th><td>${message(p, run.minutes, latest.caller ?? 'first')}</td><td>${c.focusRules[p]}</td></tr>`)
        .join('');
}
function update(next, prefix = '') {
    if (phase === 'retrying')
        stopClock();
    phase = next;
    draw();
    announce(prefix + status());
}
async function refresh(active) {
    if (active !== link)
        return;
    update('checking');
    try {
        const result = await hub.invoke('Current');
        if (link !== active || phase !== 'checking')
            return;
        const next = confirmed(result, latest);
        if (next !== 'failed')
            latest = result;
        update(next);
    }
    catch {
        if (link === active && phase === 'checking')
            update('failed');
    }
}
async function begin(next, opening) {
    stopClock();
    remaining = minuteMs;
    const oldHub = hub;
    const active = (link = new LocalLink());
    const connection = (hub = active.hub());
    booting = true;
    for (const id of ['ask', 'answer', 'restore', 'cut'])
        locked(id, true);
    if (oldHub)
        void oldHub.stop();
    run = { ...next, minutes: opening && !reduced.matches ? 0 : next.minutes };
    asked = false;
    missed = false;
    el('history').replaceChildren();
    started = performance.now();
    connection.onreconnecting(() => {
        if (active !== link)
            return;
        update(opening ? openingPhase(run.minutes) : 'retrying');
        scheduleTick();
    });
    connection.onclose(() => {
        if (active === link) {
            stopClock();
            update(active.online ? 'failed' : 'stopped');
        }
    });
    connection.onreconnected(() => void refresh(active));
    try {
        await connection.start();
        const original = await connection.invoke('Current');
        if (active !== link)
            return;
        latest = original;
        active.mode = run.mode;
        active.wait = replyDelay;
        booting = false;
        app.classList.remove('replay');
        el('flash').classList.remove('fading', 'leaving');
        void app.offsetWidth;
        if (!opening && run.minutes >= fadeAt)
            el('flash').classList.add('fading');
        app.classList.add('replay');
        active.unplug(run.outcome);
    }
    catch {
        if (active === link) {
            booting = false;
            update('failed');
        }
    }
    finally {
        if (link === active) {
            locked('ask', false);
            locked('cut', false);
        }
    }
}
async function restore() {
    if (booting || (!isDown(phase) && phase !== 'failed'))
        return;
    const active = link;
    if (phase === 'failed' && hub.state === 'Connected')
        return refresh(active);
    app.classList.remove('replay');
    const restart = hub.state === 'Disconnected';
    update('restoring');
    active.online = true;
    if (restart) {
        try {
            await hub.start();
            await refresh(active);
        }
        catch {
            if (link === active)
                update('failed');
        }
    }
}
function reveal(attempted) {
    stopClock();
    el('flash').classList.remove('leaving');
    missed = attempted;
    asked = !attempted;
    update('retrying', missed ? c.missed + ' ' : '');
    scheduleTick();
}
async function pickUp() {
    if (booting)
        return;
    const opening = isOpening(phase);
    if ((!opening && !isWaiting(phase)) || !latest.caller)
        return ask();
    const active = link;
    // Use the exact same caller-specific invocation on both sides of the interruption.
    if (!opening)
        update('answering');
    try {
        const ok = await hub.invoke('Answer', latest.caller, latest.revision);
        if (active === link)
            update(ok === true ? 'answered' : 'failed');
    }
    catch {
        if (active !== link)
            return;
        if (opening && hub.state === 'Reconnecting')
            reveal(true);
        else
            update('failed');
    }
}
function ask() {
    if (booting)
        return;
    if (isOpening(phase))
        return reveal(false);
    advanceRetryAge(performance.now());
    asked = true;
    el('report').hidden = el('intro').textContent === status();
    announce(status());
}
el('ask').onclick = ask;
el('restore').onclick = restore;
el('answer').onclick = pickUp;
el('another').onclick = () => {
    el('scenario').scrollIntoView({ block: 'center' });
    input('minutes').focus({ preventScroll: true });
    input('minutes').select();
};
el('restart').onclick = () => {
    el('scenario').reset();
    validate();
    el('answer').focus();
    window.scrollTo(0, 0);
    void begin(initial, true);
};
el('text').onclick = () => {
    const enabled = app.classList.toggle('plain');
    el('text').innerHTML = enabled ? icon('eye') + c.picture : icon('text') + c.textOnly;
    draw();
};
function motion() {
    stopClock();
    if (reduced.matches)
        paused = false;
    const still = paused || reduced.matches;
    app.classList.toggle('still', still);
    el('motion').innerHTML =
        icon(still ? 'play' : 'pause') + (reduced.matches ? c.motion : paused ? c.play : c.pause);
    el('motion').setAttribute('aria-label', reduced.matches ? c.motionName : paused ? c.playName : c.pauseName);
    locked('motion', reduced.matches);
    if (!booting && isOpening(phase) && reduced.matches) {
        run.minutes = initial.minutes;
        update('offer');
    }
    else
        scheduleTick();
}
el('motion').onclick = () => {
    if (!reduced.matches) {
        paused = !paused;
        motion();
    }
};
reduced.addEventListener('change', motion);
motion();
const shortcut = input('shortcut');
shortcut.onchange = () => {
    document.querySelector('kbd').hidden = !shortcut.checked;
    if (shortcut.checked)
        el('ask').setAttribute('aria-keyshortcuts', 'K');
    else
        el('ask').removeAttribute('aria-keyshortcuts');
};
document.addEventListener('keydown', (e) => {
    if (!shortcut.checked ||
        e.defaultPrevented ||
        e.repeat ||
        e.altKey ||
        e.ctrlKey ||
        e.metaKey ||
        e.isComposing)
        return;
    if (e.target?.closest('input,select,textarea,[contenteditable]'))
        return;
    if (e.key.toLowerCase() === 'k') {
        e.preventDefault();
        ask();
    }
});
const field = input('minutes');
function validate() {
    const valid = validMinutes(field.value);
    field.setAttribute('aria-invalid', String(!valid));
    el('error').hidden = valid;
    el('error').textContent = valid ? '' : c.invalid(bounds.min, bounds.max);
    return valid;
}
field.oninput = validate;
function step(d) {
    const value = validMinutes(field.value) ? +field.value : run.minutes;
    field.value = String(Math.min(bounds.max, Math.max(bounds.min, value + d)));
    validate();
}
el('more').onclick = () => step(1);
el('less').onclick = () => step(-1);
el('scenario').onsubmit = (e) => {
    e.preventDefault();
    if (booting)
        return;
    if (!validate()) {
        field.focus();
        announce(el('error').textContent);
        return;
    }
    el('ask').focus();
    app.scrollIntoView({ block: 'start' });
    void begin({
        minutes: +field.value,
        outcome: input('outcome').value,
        mode: input('mode').value,
    }, false);
};
void begin(initial, true);
