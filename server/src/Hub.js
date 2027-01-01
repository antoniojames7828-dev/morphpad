import { DurableObject } from 'cloudflare:workers';
import { Pace } from './Pace.js';

const MOST_DEVICES = 5;

/**
 * One for each person: the line to their open app. New messages and
 * notifications arrive here at once. It sleeps, at no cost, while nothing
 * happens.
 */
export class Hub extends DurableObject {
  constructor(state, env) {
    super(state, env);
    this.pace = new Pace({ burst: 8, perSecond: 0.7 });
    state.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
  }

  async fetch() {
    const open = this.ctx.getWebSockets();
    if (open.length >= MOST_DEVICES) open[0].close(4000, 'Opened on another device');
    const [client, server] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(server);
    return new Response(null, { status: 101, webSocket: client, headers: { 'Sec-WebSocket-Protocol': 'morphpad' } });
  }

  send(event) {
    const text = JSON.stringify(event);
    for (const socket of this.ctx.getWebSockets()) socket.send(text);
  }

  mayWrite() {
    return this.pace.allow('message');
  }

  close() {
    for (const socket of this.ctx.getWebSockets()) socket.close(4001, 'Signed out');
  }

  webSocketClose(socket, code) {
    socket.close(code === 1005 || code === 1006 ? 1000 : code);
  }
}
