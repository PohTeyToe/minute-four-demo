# Minute four

An independent exercise for an agent returning to a desk. The caller displayed before a lost connection might no longer be waiting. Restore the link and try to answer before the new caller is confirmed. Press K to hear the current assessment from a screen reader, or activate **What do I know?**. The keyboard shortcut can be switched off.

## Try it locally

Serve this folder with `python3 -m http.server 5314 --bind 127.0.0.1` and visit [the desk](http://127.0.0.1:5314/). Committed browser files are ready to serve. The site has no runtime dependency on npm, outside services, cookies, user accounts, persistent storage or an application server. Following the two source links deliberately opens the publishers' sites.

For a screen reader, leave focus on **Restore link** and listen through reconnection. Check the named caller before tabbing to **Answer**. Test with the same caller and with nobody waiting. Compare the live region to the history, then open the focus rules. That history records DOM updates in elapsed real seconds for the current run. A screen reader may combine, omit or defer messages. No speech output was tested.

## Evidence and scope

ComputerTalk's [iceBar for Web 15.x manual](https://cdn.prod.website-files.com/699f5a56cebd5c8067ab441a/69e0eb105abcb12c1455f617_icebar-for-web-user-manual-15-x-english.pdf#page=17), printed pages 9–10, September 2025, describes an error message that fades while iceManager keeps attempting recovery. It leaves other indicators unspecified. This exercise uses original artwork and sample behavior. It makes no claim about the deployed UI, a live call or how ComputerTalk implements retry.

- The clock jumps to a chosen return time from 1 to 30 minutes. Scenario time stays there. The three-minute warning threshold, four-minute opening scene, people and timing are invented. Cutting again starts a fresh scenario with the original contact.
- A real Microsoft SignalR browser client starts, negotiates with a local double, reads the first contact, loses its MessageChannel transport, and retries. Restore enables the next connection or explicitly restarts an exhausted client. The peer delays its new caller reply by 2.6 seconds. The status is uncertain until a valid newer snapshot arrives. Every run owns a separate peer. The old run cannot deliver into the new one.
- **Continue** retries immediately, then every 900 ms. **Stop after 4 tries** uses delays of 0, 200, 1,000 and 3,000 ms. Both are custom policies. [Microsoft's no-argument automatic reconnect](https://learn.microsoft.com/en-us/aspnet/core/signalr/javascript-client?view=aspnetcore-11.0#automatically-reconnect) opts into four delays of 0, 2, 10 and 30 seconds. Automatic reconnect is otherwise off. Neither schedule is attributed to ice. The short run accelerates retry delays only. The return-minute selection does not advance the browser's clock.
- The peer accepts Answer once for a matching contact and revision and delays the acknowledgement by 650 ms. The raw input is never sent to a real hub. The page records no analytics. Reload clears the exercise.

## Development

Use Node 24. `npm ci`, then `npx playwright install chromium firefox webkit` if the matching browsers are missing, then `npm test`. The runner uses one worker and starts a loopback-only server if needed. `npm run build` type-checks, verifies the SignalR distribution against the lockfile installation, and emits the static ES modules under lib. Keep the emitted modules in sync with src. All display words are in [copy.js](copy.js).

[Desk rules](src/desk.ts) and [announcements](src/status.ts) have no browser dependencies. [Local transport](src/link.ts) implements only what the exercise needs. [Keyboard and integration checks](tests/desk.spec.js) inspect actual hub frames, accessibility properties, log entries and focus. Run `node tests/capture.mjs` with the server running to record the states outside this folder. The final failure screenshot uses a deliberately stale test reply.

## Distribution

[Sources and licenses](vendor/README.md). The two portraits, headset mark and desk are original SVG drawings. No ComputerTalk code, logos, screenshots or customer data are bundled.
