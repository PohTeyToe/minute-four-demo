# Minute four

Press **Answer** while the screen shows Maya Chen. The first desk picks up Leo Park. Select **Replay with a check** to go back to the same interruption. Watch the name change before Answer becomes available.

Both desks are invented. The comparison asks what a contact centre agent can know when a connection returns. ComputerTalk did not commission this exercise.

## Try it locally

Serve this folder with `python3 -m http.server 5314 --bind 127.0.0.1` and visit [the desk](http://127.0.0.1:5314/). Committed browser files are ready to serve. The site has no runtime dependency on npm, outside services, cookies, user accounts, persistent storage or an application server. Following the two source links deliberately opens the publishers' sites.

### Try it without looking at the drawing

1. Switch to **Text only**. Focus **Answer**, press Space and listen for the name on the line. Tab to **Replay with a check** and press Enter.
2. The explicit replay puts focus on **What do I know?**. Press K to repeat the status. A new reply updates the caller without moving focus. Tab to **Answer** and press Enter. The K shortcut can be switched off.
3. Change the return time, caller or retries and select **Cut link**. That starts a new exercise at **What do I know?**. Tab to **Restore link** and leave focus there. Listen for the caller before tabbing to **Answer**. Try the same caller and an empty line.
4. Compare the live region to the announcement history and expand the focus rules. History records the checked desk’s DOM updates in elapsed real seconds for the current run. A screen reader may combine, omit or defer messages. No speech output was tested.

## Evidence and scope

ComputerTalk's [iceBar for Web 15.x manual](https://cdn.prod.website-files.com/699f5a56cebd5c8067ab441a/69e0eb105abcb12c1455f617_icebar-for-web-user-manual-15-x-english.pdf#page=17), printed pages 9–10, September 2025, describes an error message that fades while iceManager keeps attempting recovery. It leaves other indicators unspecified. This exercise uses original artwork and sample behavior. It makes no claim about the deployed UI, a live call or how ComputerTalk implements retry.

- The clock jumps to a chosen return time from 1 to 30 minutes. Scenario time stays there. The three-minute warning threshold, four-minute opening scene, people and timing are invented. Cutting again starts a fresh scenario with the original contact.
- A real Microsoft SignalR browser client starts, negotiates with a local double, reads the first contact, loses its MessageChannel transport, and retries. Restore enables the next connection or explicitly restarts an exhausted client. The peer delays its new caller reply by 2.6 seconds. The two guided runs restore the link automatically. The adjustable exercise waits for you to restore it. Every run owns a separate peer. The old run cannot deliver into the new one.
- **Continue** retries immediately, then every 900 ms. **Stop after 4 tries** uses delays of 0, 200, 1,000 and 3,000 ms. Both are custom policies. [Microsoft's no-argument automatic reconnect](https://learn.microsoft.com/en-us/aspnet/core/signalr/javascript-client?view=aspnetcore-11.0#automatically-reconnect) opts into four delays of 0, 2, 10 and 30 seconds. Automatic reconnect is otherwise off. Neither schedule is attributed to ice. The short run accelerates retry delays only. The return-minute selection does not advance the browser's clock.
- On both guided runs the client receives Maya at revision 1 and the local peer changes the caller to Leo at revision 2 while disconnected. The first desk sends `AnswerWaiting()` without a fresh read. The peer takes the waiting call and sends back the caller it actually picked up.
- On replay, `Current()` must deliver a fresh, valid snapshot before the desk can send `Answer(caller, revision)`. The peer checks both arguments again. Each path accepts only one pickup and delays its acknowledgement by 650 ms. The page sends no input to a real hub and records no analytics. Reload clears the exercise.

## Development

Use Node 24. `npm ci`, then `npx playwright install chromium firefox webkit` if the matching browsers are missing, then `npm test`. The runner uses one worker and starts a loopback-only server if needed. `npm run build` type-checks, verifies the SignalR distribution against the lockfile installation, and emits the static ES modules under lib. Keep the emitted modules in sync with src. All display words are in [copy.js](copy.js).

[Desk rules](src/desk.ts) and [announcements](src/status.ts) have no browser dependencies. [Local transport](src/link.ts) implements only what the exercise needs. [Keyboard and integration checks](tests/desk.spec.js) inspect actual hub frames, accessibility properties, log entries and focus. Run `node tests/capture.mjs` with the server running to record the states outside this folder. The final failure screenshot uses a deliberately stale test reply.

## Distribution

[Sources and licenses](vendor/README.md). The two portraits, headset mark and desk are original SVG drawings. No ComputerTalk code, logos, screenshots or customer data are bundled.
