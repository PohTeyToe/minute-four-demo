import { c } from '../copy.js';
import { layout, icon } from './layout.js';
import { LocalLink } from './link.js';
import { initial, replyDelay, bounds, confirmed, isDown, isOld, isWaiting, validMinutes, fadeAt, phases, } from './desk.js';
import { message } from './status.js';
const el = (id) => document.getElementById(id);
const input = (id) => el(id);
const app = el('app');
app.innerHTML = layout;
document.title = c.title;
let phase = 'retrying';
let run = initial;
let latest = { caller: 'first', revision: 1, answered: false };
let link;
let hub;
let started = 0, asked = false, booting = true;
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
function draw() {
    const canAnswer = isWaiting(phase) && !booting;
    const old = isOld(phase);
    const lost = isDown(phase) || phase === 'restoring' || (phase === 'failed' && hub.state !== 'Connected');
    const name = latest.caller ? c[latest.caller] : c.empty;
    app.dataset.phase = phase;
    app.classList.toggle('offline', lost);
    app.classList.toggle('answered', phase === 'answered');
    const state = phase === 'failed' ? c.status.failed : lost ? c.lost : phase === 'checking' ? c.back : c.live;
    el('condition').innerHTML = icon(lost ? 'cut' : 'restore') + state;
    el('badge').innerHTML =
        icon(phase === 'retrying' || phase === 'checking' || phase === 'restoring'
            ? 'retry'
            : phase === 'stopped' || phase === 'failed'
                ? 'warn'
                : 'check') + c.status[phase];
    el('caption').textContent = old
        ? c.last
        : phase === 'answered'
            ? c.speaking
            : latest.caller
                ? c.now
                : '';
    el('name').textContent = name;
    el('age').innerHTML = icon('clock') + (old ? c.age(c.minutes(run.minutes)) : c.fresh);
    el('face').src = 'assets/' + (latest.caller ?? 'none') + '.svg';
    el('warning').hidden = !(isDown(phase) && run.minutes < fadeAt);
    if (!isDown(phase))
        el('flash').classList.remove('fading');
    el('answer').setAttribute('aria-describedby', app.classList.contains('plain') ? 'transcript' : 'name badge');
    el('answer').innerHTML =
        icon(canAnswer || phase === 'answered' ? 'phone' : 'lock') +
            (phase === 'answered' ? c.answerActive : c.answer);
    locked('answer', !canAnswer);
    locked('restore', !isDown(phase) || booting);
    el('transcript').textContent = status();
    el('report').textContent = status();
    el('report').hidden = !asked;
    el('hint').hidden = asked;
    el('rules').innerHTML = phases
        .map((p) => `<tr${p === phase ? ' aria-current="step"' : ''}><th scope="row">${c.status[p]}</th><td>${message(p, run.minutes, latest.caller ?? 'first')}</td><td>${c.focusRules[p]}</td></tr>`)
        .join('');
}
function update(next) {
    phase = next;
    draw();
    announce(status());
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
async function begin(next) {
    const old = hub;
    const active = (link = new LocalLink());
    const connection = (hub = active.hub());
    booting = true;
    for (const id of ['ask', 'answer', 'restore', 'cut'])
        locked(id, true);
    if (old)
        void old.stop();
    run = next;
    asked = false;
    el('history').replaceChildren();
    started = performance.now();
    connection.onreconnecting(() => {
        if (active === link)
            update('retrying');
    });
    connection.onclose(() => {
        if (active === link)
            update(active.online ? 'failed' : 'stopped');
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
        el('flash').classList.remove('fading');
        void app.offsetWidth;
        if (old && run.minutes >= fadeAt)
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
    if (booting || !isDown(phase))
        return;
    const active = link;
    app.classList.remove('replay');
    const restart = phase === 'stopped';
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
async function pickUp() {
    if (booting)
        return;
    if (!isWaiting(phase) || !latest.caller) {
        ask();
        return;
    }
    const active = link;
    update('answering');
    try {
        const ok = await hub.invoke('Answer', latest.caller, latest.revision);
        if (active === link && phase === 'answering')
            update(ok === true ? 'answered' : 'failed');
    }
    catch {
        if (link === active)
            update('failed');
    }
}
function ask() {
    if (booting)
        return;
    asked = true;
    el('report').hidden = false;
    el('hint').hidden = true;
    announce(status());
}
el('ask').onclick = ask;
el('restore').onclick = restore;
el('answer').onclick = pickUp;
el('text').onclick = () => {
    const enabled = app.classList.toggle('plain');
    el('answer').setAttribute('aria-describedby', enabled ? 'transcript' : 'name badge');
    el('text').innerHTML = enabled ? icon('eye') + c.picture : icon('text') + c.textOnly;
};
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
let paused = false;
function motion() {
    const still = paused || reduced.matches;
    app.classList.toggle('still', still);
    el('motion').innerHTML =
        icon(still ? 'play' : 'pause') + (reduced.matches ? c.motion : paused ? c.play : c.pause);
    el('motion').setAttribute('aria-label', reduced.matches ? c.motionName : paused ? c.playName : c.pauseName);
    locked('motion', reduced.matches);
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
        announce(el('error').textContent);
        return;
    }
    void begin({
        minutes: +field.value,
        outcome: input('outcome').value,
        mode: input('mode').value,
    });
};
void begin(initial);
