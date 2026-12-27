import { answer, answerWaiting, delay } from './desk.js';
const end = '\x1e';
const frame = (body) => JSON.stringify(body) + end;
// Only the negotiation and the far side of this channel are simulated.
class Negotiation extends signalR.HttpClient {
    serial = 0;
    async send(req) {
        if (req.method !== 'POST' || !req.url?.includes('/negotiate'))
            throw Error('Unexpected request');
        const id = String(++this.serial);
        return new signalR.HttpResponse(200, 'OK', JSON.stringify({
            negotiateVersion: 1,
            connectionId: id,
            connectionToken: id,
            availableTransports: [],
        }));
    }
}
export class LocalLink {
    online = true;
    mode = 'keep';
    current = { caller: 'first', revision: 1, answered: false };
    ports;
    heartbeat;
    onreceive = null;
    onclose = null;
    wait = 0;
    hub() {
        return new signalR.HubConnectionBuilder()
            .withUrl('https://local.invalid/call', { httpClient: new Negotiation(), transport: this })
            .configureLogging(signalR.LogLevel.None)
            .withAutomaticReconnect({
            nextRetryDelayInMilliseconds: (ctx) => delay(this.mode, ctx.previousRetryCount),
        })
            .build();
    }
    async connect() {
        if (!this.online)
            throw Error('Demo link unplugged');
        const ports = (this.ports = new MessageChannel());
        const { port1: client, port2: peer } = ports;
        const reply = (data) => {
            if (ports === this.ports)
                peer.postMessage(frame(data));
        };
        client.onmessage = ({ data }) => {
            if (ports === this.ports)
                this.onreceive?.(data);
        };
        peer.onmessage = ({ data }) => {
            if (ports !== this.ports)
                return;
            for (const raw of data.split(end).filter(Boolean)) {
                const msg = JSON.parse(raw);
                if (msg.protocol === 'json')
                    reply({});
                if (msg.type !== 1)
                    continue;
                const finish = (result) => reply({ type: 3, invocationId: msg.invocationId, result });
                if (msg.target === 'Current')
                    window.setTimeout(() => finish(this.current), this.wait);
                if (msg.target === 'AnswerWaiting') {
                    const picked = answerWaiting(this.current);
                    window.setTimeout(() => finish(picked), 650);
                }
                if (msg.target === 'Answer') {
                    const accepted = answer(this.current, msg.arguments[0], msg.arguments[1]);
                    // A sample acknowledgement delay keeps the pending state observable.
                    window.setTimeout(() => finish(accepted), 650);
                }
            }
        };
        this.heartbeat = window.setInterval(() => reply({ type: 6 }), 5000);
    }
    async send(data) {
        if (!this.ports)
            throw Error('No channel');
        this.ports.port1.postMessage(data);
    }
    async stop() {
        this.close();
    }
    close(error) {
        if (!this.ports)
            return;
        clearInterval(this.heartbeat);
        this.ports.port1.close();
        this.ports.port2.close();
        this.ports = undefined;
        this.onclose?.(error);
    }
    unplug(outcome) {
        this.online = false;
        this.close(Error('Demo cable removed'));
        this.current = {
            revision: this.current.revision + 1,
            answered: false,
            caller: outcome === 'gone' ? null : outcome === 'changed' ? 'next' : 'first',
        };
    }
}
