import { c } from '../copy.js'
import { fadeAt, initial, schedule, speed } from './desk.js'

const symbols = {
  eye: '<path d="M2 12q10-16 20 0Q12 28 2 12Z"/><circle cx="12" cy="12" r="3"/>',
  text: '<path d="M4 6h16M4 12h11M4 18h14"/>',
  pause: '<path d="M8 5v14M16 5v14" stroke-width="3.5"/>',
  play: '<path d="M7 4v16l12-8Z" fill="currentColor"/>',
  restore: '<path d="m10 13 4-4m-5 0 5-5a4.3 4.3 0 0 1 6 6l-4 4M8 10l-4 4a4.3 4.3 0 0 0 6 6l5-5"/>',
  cut: '<path d="m5 5 3 3M16 16l3 3m-8-14 2-2m5 8 2-2M4 15l-1 2m5 2-1 2M8 8l-3 3 8 8 3-3M11 5l8 8 3-3-8-8Z"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  open: '<path d="M6 18 18 6M6 6h12v12"/>',
  lock: '<rect x="5" y="10" width="14" height="11" rx="2.5"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 4v3"/>',
  phone: '<path d="m6 3 3 5-2 3q2 4 6 6l3-2 5 3q0 4-4 3C10 20 4 14 3 7Q2 3 6 3Z" fill="currentColor"/>',
  retry: '<path d="M4 10a8 8 0 1 1 1 6M4 4v6h6"/>',
  minus: '<path d="M5 12h14"/>',
  plus: '<path d="M5 12h14M12 5v14"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  check: '<path d="m4 12 5 5L20 6"/>',
  warn: '<circle cx="12" cy="12" r="9"/><path d="M12 7v6m0 4v.1"/>',
  sound: '<path d="M3 10v4m4-8v12m5-15v18m5-15v12m4-8v4"/>',
}
export function icon(name: keyof typeof symbols) {
  return `<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${symbols[name]}</svg>`
}
const guide =
  'https://cdn.prod.website-files.com/699f5a56cebd5c8067ab441a/69e0eb105abcb12c1455f617_icebar-for-web-user-manual-15-x-english.pdf'
const ms =
  'https://learn.microsoft.com/en-us/aspnet/core/signalr/javascript-client?view=aspnetcore-11.0#automatically-reconnect'
const citation = (url: string, text: string) =>
  `<a href="${url}" target="_blank" rel="noopener noreferrer">${text} ${icon('open')}</a>`
export const layout = `
<a id="skip" href="#answer" class="skip">${c.skip}</a>
<header>
  <div class="brand"><img width="38" height="38" src="assets/mark.svg" alt="">${c.brand}</div>
  <div class="tools">
    <button id="text">${icon('text')}${c.textOnly}</button>
    <button id="motion">${icon('pause')}${c.pause}</button>
  </div>
</header>
<main id="desk">
<section class="hero" aria-label="${c.deskDemo}">
  <div class="intro">
    <div class="strip">
      <div class="eyebrow" id="condition"></div>
      <div id="timeline" role="timer" aria-label="${c.timerLabel}">
        ${icon('clock')}<span id="elapsed"></span>
        <span class="ticks" aria-hidden="true">${'<i></i>'.repeat(initial.minutes)}</span>
      </div>
    </div>
    <h1><span id="headline"></span> <em id="emphasis"></em></h1>
    <p class="lead" id="intro"></p>
  </div>
  <div class="actions">
    <div class="buttons">
      <button class="primary" id="ask" aria-keyshortcuts="K">${c.query} <kbd aria-hidden="true">${c.key}</kbd></button>
      <button class="secondary" id="restore">${icon('restore')} ${c.restore}</button>
    </div>
    <p id="report" hidden></p>
  </div>
  <div class="scene" role="group" aria-label="${c.line}">
    <div class="art" aria-hidden="true">
      <img src="assets/desk.svg" alt="" width="760" height="600">
      <svg class="cord" viewBox="0 0 760 600" fill="none">
        <g opacity=".2" stroke="#5c260c" stroke-width="12" transform="translate(1 6)">
          <path d="M410 544C541 559 624 613 770 528"/>
        </g>
        <g stroke-width="11" stroke="#9c2820"><path d="M410 544C541 559 624 613 770 528"/></g>
        <g stroke-width="7" stroke="#ef4b35" transform="translate(0 -2)"><path d="M410 544C541 559 624 613 770 528"/></g>
        <g transform="translate(358 544)">
          <path fill="#162f3b" d="M11-17h36l18 10V7L47 17H11Z"/>
          <rect x="8" y="-17" width="23" height="34" rx="4" fill="#334f60"/>
          <path stroke="#6b808d" stroke-width="3" d="M38-10v20m7-18V8m7-14V6"/>
        </g>
        <g class="plug">
          <path id="lead" d="M-80 553C68 485 112 624 244 553Q262 544 295 544" stroke="#753519" stroke-opacity=".25" stroke-width="13" transform="translate(0 6)"/>
          <path d="M-80 553C68 485 112 624 244 553Q262 544 295 544" stroke="#d13626" stroke-width="11"/>
          <path d="M-80 551C68 483 112 622 244 551Q262 542 295 542" stroke="#fb6041" stroke-width="7"/>
          <path d="M335 533h27v22h-27Z" fill="#cedce1" stroke="#34505e" stroke-width="2"/>
          <path stroke="#b0752f" stroke-width="3" d="M348 538h11m-11 6h11m-11 6h11"/>
          <path d="M286 535l21-7h36v32h-36l-21-7Z" fill="#bd3123"/>
          <rect x="304" y="527" width="39" height="27" rx="3" fill="#f7573e"/>
          <path d="M297 535v16m7-18v20m7-21v22" stroke="#982d22" stroke-width="3"/>
        </g>
        <path class="spark" d="M338 529v-13m9 17 10-12m-28 12-10-12" stroke="#b32d1b" stroke-width="4" stroke-linecap="round"/>
      </svg>
    </div>
    <div class="display">
      <div class="badge" id="badge"></div>
      <div class="caller">
        <img id="face" width="72" height="72" src="assets/first.svg" alt="">
        <div><span id="caption"></span><strong id="name"></strong></div>
      </div>
      <div class="age" id="age">${icon('clock')}<span id="ageValue"></span></div>
      <p id="transcript"></p>
      <button id="answer" aria-disabled="true" aria-describedby="name badge">${icon('lock')} ${c.answer}</button>
      <div id="flash" aria-hidden="true">${icon('warn')}${c.warning}</div>
      <div id="warning" hidden>${icon('warn')}${c.warning}</div>
    </div>
  </div>
  <figure id="source">
    <blockquote>${c.quote}</blockquote>
    <figcaption>${citation(guide + '#page=17', c.sourceLabel(9))}
      <p>${c.caveat}</p>
    </figcaption>
  </figure>
  <button id="another" class="primary" hidden>${icon('cut')}${c.testDesk}</button>
</section>
<div class="caption">
  <div class="small"><a href="https://github.com/PohTeyToe" target="_blank" rel="noopener noreferrer" aria-label="${c.madeBy} ${c.author}"><span class="byline">${c.madeBy} </span>${c.author} ${icon('open')}</a></div>
  <button id="restart" hidden>${icon('retry')}${c.again}</button>
</div>
<div id="live" class="sr" role="status" aria-live="polite" aria-atomic="true"></div>
<form id="scenario" hidden novalidate aria-labelledby="scenario-title">
  <h2 id="scenario-title">${c.testDesk}</h2>
  <div class="inputs">
    <div class="field">
      <label for="minutes">${c.time}</label>
      <div class="stepper">
        <button type="button" aria-label="${c.subtract}" id="less">${icon('minus')}</button>
        <div><input id="minutes" type="text" inputmode="numeric" autocomplete="off" value="${initial.minutes}" aria-describedby="units error"><span id="units">${c.units}</span></div>
        <button type="button" aria-label="${c.add}" id="more">${icon('plus')}</button>
      </div>
    </div>
    <div class="field">
      <label for="outcome">${c.away}</label>
      <div class="select"><select id="outcome">
        <option value="changed">${c.changed}</option><option value="same">${c.same}</option><option value="gone">${c.gone}</option>
      </select>${icon('down')}</div>
    </div>
    <div class="field">
      <label for="mode">${c.retries}</label>
      <div class="select"><select id="mode">
        <option value="keep">${c.keep}</option><option value="limit">${c.limit(schedule.length)}</option>
      </select>${icon('down')}</div>
    </div>
    <button class="cut" type="submit" id="cut">${icon('cut')}${c.cut}</button>
  </div>
  <p id="error" hidden></p>
  <p class="small">${icon('clock')}${c.clock(c.minutes(fadeAt))}</p>
</form>
<section class="lab" id="lab" hidden aria-labelledby="test">
  <div class="instructions">
    <h2 id="test">${c.aid}</h2>
    <p>${c.testHint}</p>
    <label class="toggle"><input type="checkbox" id="shortcut" checked>${c.shortcut}</label>
  </div>
  <div class="log">
    <h3>${icon('sound')} ${c.logged}</h3>
    <p class="small">${c.logDescription}</p>
    <ol id="history" aria-live="off" tabindex="0" aria-label="${c.logged}"></ol>
  </div>
  <details class="contract">
    <summary>${c.contract}${icon('down')}</summary>
    <p>${c.example} ${c.rulesNote}</p>
    <table>
      <thead><tr><th scope="col">${c.state}</th><th scope="col">${c.announcement}</th><th scope="col">${c.focus}</th></tr></thead>
      <tbody id="rules"></tbody>
    </table>
    <a href="src/desk.ts" download aria-label="${c.codeTitle}">${c.code} ↓</a>
  </details>
</section>
<details id="guide">
  <summary>${c.rule}${icon('down')}</summary>
  <footer>
  <div><h2>${c.scope}</h2><blockquote>${c.fullWarning}</blockquote><p class="recovery">${c.quote}</p><p>${c.context}</p>
    ${citation(guide + '#page=17', c.sourceLabel(9))}
    <p>${c.sourceCall}</p>
    ${citation(guide + '#page=70', c.sourceLabel(62))}
  </div>
  <div><h2>${c.note}</h2><p>${c.study}</p><p>${c.scopeText}</p><p>${c.retryNote(speed, schedule.join(', '))}</p>${citation(ms, c.client)}</div>
  </footer>
</details>
</main>`
