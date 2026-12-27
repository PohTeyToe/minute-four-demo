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
let desk = 'unchecked';
let phase = 'offer';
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
function deskHeadline(name) {
    if (phase === 'failed')
        return [c.status.failed, '', c.say.failed];
    if (phase === 'reveal')
        return [c.picked, c.callerName(name), c.mismatch(c.first, name)];
    if (desk === 'unchecked')
        return [c.heading, c.emphasis, c.intro(c.minutes(run.minutes))];
    if (desk === 'practice')
        return [c.heading, c.emphasis, isDown(phase) ? c.practice : status()];
    if (phase === 'answered')
        return [c.picked, c.callerName(name), c.after(name)];
    if (phase === 'changed')
        return [c.confirmed, c.callerName(name), c.ready(c.first, name)];
    if (phase === 'answering')
        return [c.confirmed, c.callerName(name), status()];
    return [c.before, c.verify, c.hold];
}
function present(name, lost) {
    const firstDesk = desk === 'unchecked';
    const replay = desk === 'replay';
    app.dataset.desk = desk;
    el('checked').hidden = firstDesk;
    el('result').hidden = phase !== 'reveal';
    el('cue').hidden = phase !== 'offer' && phase !== 'taking';
    el('restart').hidden = firstDesk && phase !== 'failed';
    el('scenario').hidden = firstDesk;
    el('lab').hidden = firstDesk;
    el('restore').hidden = desk !== 'practice';
    el('skip').setAttribute('href', firstDesk ? '#answer' : '#ask');
    el('condition').innerHTML = firstDesk
        ? c.deskOff
        : replay
            ? c.deskOn
            : icon(lost ? 'cut' : 'restore') +
                (phase === 'failed' ? c.status.failed : lost ? c.lost : phase === 'checking' ? c.back : c.live);
    const parts = deskHeadline(name);
    el('headline').textContent = parts[0];
    el('emphasis').textContent = parts[1];
    el('intro').textContent = parts[2];
}
function draw() {
    const canAnswer = (phase === 'offer' || isWaiting(phase)) && !booting;
    const onCall = phase === 'answered' || phase === 'reveal';
    const old = isOld(phase);
    const lost = isDown(phase) || phase === 'restoring' || (phase === 'failed' && hub.state !== 'Connected');
    const name = latest.caller ? c[latest.caller] : c.empty;
    app.dataset.phase = phase;
    app.classList.toggle('offline', lost);
    present(name, lost);
    el('age').hidden = desk === 'unchecked';
    el('caption').hidden = desk === 'unchecked' && !onCall;
    el('badge').innerHTML =
        icon(phase === 'offer'
            ? 'phone'
            : phase === 'retrying' || phase === 'checking' || phase === 'restoring'
                ? 'retry'
                : phase === 'stopped' || phase === 'failed'
                    ? 'warn'
                    : 'check') + c.status[phase];
    el('caption').textContent = old ? c.last : onCall ? c.speaking : latest.caller ? c.now : '';
    el('name').textContent = name;
    el('age').innerHTML = icon('clock') + (old ? c.age(c.minutes(run.minutes)) : c.fresh);
    el('face').src = 'assets/' + (latest.caller ?? 'none') + '.svg';
    el('warning').hidden = !(isDown(phase) && run.minutes < fadeAt);
    if (!isDown(phase))
        el('flash').classList.remove('fading');
    el('answer').setAttribute('aria-describedby', app.classList.contains('plain') ? 'transcript' : 'name badge');
    el('answer').innerHTML =
        icon(canAnswer || onCall ? 'phone' : 'lock') + (onCall ? c.answerActive : c.answer);
    locked('answer', !canAnswer);
    locked('restore', !isDown(phase) || booting);
    el('transcript').textContent = status();
    el('report').textContent = status();
    el('report').hidden = !asked || el('intro').textContent === status();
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
async function begin(next, view) {
    const old = hub;
    const active = (link = new LocalLink());
    const connection = (hub = active.hub());
    booting = true;
    for (const id of ['ask', 'answer', 'restore', 'cut'])
        locked(id, true);
    if (old)
        void old.stop();
    run = next;
    desk = view;
    asked = false;
    if (view !== 'practice') {
        latest = { caller: 'first', revision: 1, answered: false };
        phase = view === 'unchecked' ? 'offer' : 'checking';
        draw();
        // Only an explicit switch between desks moves focus. Network events never do.
        if (old)
            el(view === 'unchecked' ? 'answer' : 'ask').focus();
    }
    el('history').replaceChildren();
    started = performance.now();
    connection.onreconnecting(() => {
        if (active === link && view === 'practice')
            update('retrying');
    });
    connection.onclose(() => {
        if (active === link)
            update(active.online ? 'failed' : 'stopped');
    });
    connection.onreconnected(() => {
        if (active !== link)
            return;
        if (view === 'unchecked')
            update('offer');
        else
            void refresh(active);
    });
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
        if (view === 'practice') {
            if (run.minutes >= fadeAt)
                el('flash').classList.add('fading');
            app.classList.add('replay');
        }
        // The guided pair resumes at the same point, just as the cable is plugged in.
        active.unplug(run.outcome);
        if (view !== 'practice')
            active.online = true;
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
async function takeWaitingCall() {
    if (phase !== 'offer' || hub.state !== 'Connected')
        return;
    const active = link;
    update('taking');
    try {
        const picked = await hub.invoke('AnswerWaiting');
        if (active !== link)
            return;
        if (!picked?.answered || !picked.caller)
            return update('failed');
        latest = picked;
        update('reveal');
    }
    catch {
        if (active === link)
            update('failed');
    }
}
async function pickUp() {
    if (booting)
        return;
    if (desk === 'unchecked')
        return takeWaitingCall();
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
    if (booting || desk === 'unchecked')
        return;
    asked = true;
    el('report').hidden = el('intro').textContent === status();
    announce(status());
}
el('ask').onclick = ask;
el('restore').onclick = restore;
el('answer').onclick = pickUp;
el('compare').onclick = () => void begin(initial, 'replay');
el('restart').onclick = () => {
    el('scenario').reset();
    validate();
    void begin(initial, 'unchecked');
};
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
    if (desk === 'unchecked' ||
        !shortcut.checked ||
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
    el('ask').focus();
    app.scrollIntoView({ block: 'start' });
    void begin({
        minutes: +field.value,
        outcome: input('outcome').value,
        mode: input('mode').value,
    }, 'practice');
};
void begin(initial, 'unchecked');
