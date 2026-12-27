# iceBar, minute four

The warning fades before the link is back. The cable is still unplugged. Maya Chen’s name is still on the screen. Would you press **Answer**?

Start with `npm start` or `python3 -m http.server 5314 --bind 127.0.0.1` and open [the desk](http://127.0.0.1:5314/). The committed site only needs a static file server. The example runs in one tab, with no account, real calls, analytics or external requests. Following a source or author link opens the relevant site.

## What comes from the guide

ComputerTalk’s September 2025 iceBar for Web 15.x guide describes the warning fading while iceManager keeps trying to reconnect on [printed page 9](https://cdn.prod.website-files.com/699f5a56cebd5c8067ab441a/69e0eb105abcb12c1455f617_icebar-for-web-user-manual-15-x-english.pdf#page=17). It leaves other indicators unspecified. Live iceBar may show more. [Printed page 62](https://cdn.prod.website-files.com/699f5a56cebd5c8067ab441a/69e0eb105abcb12c1455f617_icebar-for-web-user-manual-15-x-english.pdf#page=70) describes the caller’s name and when Answer becomes available in a headset example with a voice connection.

ComputerTalk didn’t commission this exercise. The desk, callers, lingering name, availability of Answer during a disconnection, timings and proposed status are invented. No live ice service was tested. Each illustrated minute takes 1.4 seconds. The short banner uses the first sentence of the warning. **About** gives the full warning as printed on page 9. The banner begins to fade at minute three. The opening waits for your decision at minute four. **Pause** stops the illustration and simulated time. Reduced motion opens directly on the question.

During retries the last update gets one minute older every 1.4 seconds, starting from the moment shown or the return time you chose. The age changes on the desk, in text mode and in the highlighted table row. A tick leaves the live region and history alone. Press **K** or **Check link and last update** to request the current age. The desk retains the last retry age while it checks the caller. A new interruption starts its own clock.

## Why the first press fails

An agent should be able to tell whether the desk can accept an action before trying it. Here, **Answer** always requests the displayed caller and revision. The local peer checks both and refuses duplicate pickups.

1. Microsoft’s unmodified SignalR 11.0.0 browser client reads Maya with `Current()`. The simulated transport disconnects. The local peer changes its record while the client tries to reconnect.
2. Press **Answer** and the client tries `Answer('first', 1)` in the Reconnecting state. SignalR rejects the invocation before any Answer frame reaches the peer. The call never goes through. A demonstration that picked up someone else would require a different operation that ignored the requested identity. This one uses the same operation throughout.
3. **Check link and last update** or **K** reveals the same last update and retry status without attempting a pickup. Either path leaves Answer locked.
4. **Restore link** reconnects the client. The desk waits for a fresh `Current()` reply even after the transport is back. The peer waits 2.6 seconds before replying. Once Leo Park is confirmed, **Answer** sends `Answer('next', 2)`. The peer acknowledges the pickup after 650 ms. A stale reply leaves Answer locked. **Try again** repeats the read on the existing connection.

[LocalLink](src/link.ts) simulates negotiation, transport and the contact centre using a MessageChannel. Each exercise owns its channel. Only the active exercise can update the desk. The retry policies use real browser time, independently of the illustrated clock. **Continue** tries immediately, then every 900 ms. **Stop after 4 tries** waits 0, 200, 1,000 and 3,000 ms. That scales [Microsoft’s opt-in default delays](https://learn.microsoft.com/en-us/aspnet/core/signalr/javascript-client?view=aspnetcore-11.0#automatically-reconnect) of 0, 2, 10 and 30 seconds by a factor of ten. Both policies belong to this example.

## Keyboard exercise

Switch to **Text only**. Use **Check link and last update**, tab to **Restore link** and press Enter. Leave focus there while the caller is checked. Tab to **Answer** after the name arrives. After pickup, **Try another interruption** focuses the minutes field. Pick a return time from 1 to 30 minutes and try the same caller, a different caller or an empty line. **Cut link** starts a new exercise. The K shortcut can be turned off.

Compare the live message with the history and focus table. Times are elapsed seconds from the start of the current run. History records DOM updates. A screen reader may combine, defer or omit them. Actual speech hasn’t been tested.

## Development

Use Node 24 and `npm ci`. If needed, install the pinned browser builds with `npx playwright install chromium firefox webkit`. Run `npm test` to build, check the [desk rules](src/desk.ts) and run the [browser tests](tests/desk.spec.js). The latter inspect client invocations and MessageChannel frames separately, plus focus, accessibility, layout and the no-script fallback.

Edit the words in [copy.js](copy.js). Run `npm run build` to type-check, verify the SignalR bundle and license, render the HTML preview and fallback from [the template](src/index.html), and emit the browser modules. Commit the generated files with the sources.

With the server running, `node tests/capture.mjs` saves the exercise states and selected accessibility trees outside the site. The failure example injects a stale revision in the test only. Run `node tests/preview.mjs` to regenerate the 1200 × 630 share image from the opening. Tests and captures share [one base URL](tests/base.mjs). Set `BASE_URL` to use another loopback port.

[Sources and licenses](vendor/README.md). The desk, portraits and headset mark are original SVG drawings. No ComputerTalk screenshots, code, logos or customer data are bundled.
