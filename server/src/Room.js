import { DurableObject } from 'cloudflare:workers';
import { Pace } from './Pace.js';
import { clean, tidy } from './text.js';

/** The most players any game can have. */
export const MOST_PLAYERS = 10;
const LONGEST_LINE = 150;
/** How long a room waits for a host whose connection dropped. */
const HOST_GRACE_MS = 45_000;
const SAVE_MS = 5_000;
const MOST_LIKES_AT_ONCE = 20;

/**
 * One live room. Every rule about who may do what is here, so a changed app
 * cannot get around it: only the host accepts, declines, removes or ends, and
 * nobody plays before being accepted.
 */
export class Room extends DurableObject {
  constructor(state, env) {
    super(state, env);
    this.chatPace = new Pace({ burst: 4, perSecond: 0.5 });
    this.likePace = new Pace({ burst: 6, perSecond: 3 });
    state.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
    state.blockConcurrencyWhile(async () => { this.room = (await state.storage.get('room')) ?? null; });
  }

  save() {
    return this.ctx.storage.put('room', this.room);
  }

  async open({ id, host, game, title, maxPlayers }) {
    if (this.room) return;
    this.room = { id, host, game, title, maxPlayers, likes: 0, players: [host], asking: [], removed: [], ended: false };
    await this.save();
    // Ends by itself if the host never connects.
    await this.ctx.storage.setAlarm(Date.now() + HOST_GRACE_MS);
  }

  /** People here, each counted once however many phones they use. */
  people(except) {
    const people = new Map();
    for (const socket of this.ctx.getWebSockets()) {
      const person = socket !== except && socket.readyState === WebSocket.OPEN ? socket.deserializeAttachment() : null;
      if (person) people.set(person.id, person);
    }
    return people;
  }

  async fetch(request) {
    const person = JSON.parse(decodeURIComponent(request.headers.get('X-Person')));
    if (!this.room || this.room.ended) return new Response('This room has ended.', { status: 410 });
    if (this.room.removed.includes(person.id)) return new Response('The host removed you from this room.', { status: 403 });
    const [client, server] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment(person);
    if (person.id === this.room.host) await this.ctx.storage.deleteAlarm();
    const people = this.people();
    const { id, host, game, title, maxPlayers, likes } = this.room;
    server.send(JSON.stringify({
      type: 'welcome', id, host, game, title, maxPlayers, likes, viewers: this.viewers(people), players: this.playing(people),
      ...(person.id === host ? { asking: this.room.asking } : { asked: this.room.asking.some((entry) => entry.id === person.id) }),
    }));
    this.count(people);
    return new Response(null, { status: 101, webSocket: client, headers: { 'Sec-WebSocket-Protocol': 'morphpad' } });
  }

  /** Everyone watching: not the people playing. */
  viewers(people) {
    return [...people.keys()].filter((id) => !this.room.players.includes(id)).length;
  }

  playing(people) {
    return this.room.players.map((id) => people.get(id)).filter(Boolean);
  }

  toAll(event) {
    const text = JSON.stringify(event);
    for (const socket of this.ctx.getWebSockets()) if (socket.readyState === WebSocket.OPEN) socket.send(text);
  }

  to(id, event) {
    const text = JSON.stringify(event);
    for (const socket of this.ctx.getWebSockets()) {
      if (socket.readyState === WebSocket.OPEN && socket.deserializeAttachment()?.id === id) socket.send(text);
    }
  }

  count(people) {
    this.toAll({ type: 'people', viewers: this.viewers(people), players: this.playing(people) });
    this.saveSoon();
  }

  /** The list of rooms only needs rough numbers, so it is updated now and then. */
  saveSoon() {
    if (this.saving) return;
    this.saving = setTimeout(() => {
      this.saving = null;
      this.ctx.waitUntil(this.saveCounts());
    }, SAVE_MS);
  }

  async saveCounts() {
    if (!this.room || this.room.ended) return;
    await this.save();
    await this.env.DB.prepare('UPDATE rooms SET viewers = ?, likes = ? WHERE id = ? AND ended IS NULL').bind(this.viewers(this.people()), this.room.likes, this.room.id).run();
  }

  async webSocketMessage(socket, text) {
    const person = socket.deserializeAttachment();
    if (!this.room || this.room.ended || typeof text !== 'string' || text.length > 2048) return;
    let event;
    try {
      event = JSON.parse(text);
    } catch {
      return;
    }
    const isHost = person.id === this.room.host;
    if (event.type === 'chat') this.chat(socket, person, event.text);
    else if (event.type === 'like') this.like(person, event.count);
    else if (event.type === 'ask') await this.ask(socket, person);
    else if (event.type === 'cancel') await this.cancel(person);
    else if (event.type === 'leave' && !isHost) await this.stopPlaying(person.id);
    else if (event.type === 'answer' && isHost) await this.answer(socket, event.id, event.yes === true);
    else if (event.type === 'remove' && isHost) await this.remove(event.id);
    else if (event.type === 'end' && isHost) await this.end();
  }

  chat(socket, person, text) {
    const line = tidy(text, LONGEST_LINE);
    if (!line) return;
    if (!this.chatPace.allow(person.id)) {
      socket.send(JSON.stringify({ type: 'refused', code: 'too-fast' }));
      return;
    }
    this.toAll({ type: 'chat', person, text: clean(line, { links: false }) });
  }

  like(person, count) {
    const amount = Number.isSafeInteger(count) ? Math.max(1, Math.min(MOST_LIKES_AT_ONCE, count)) : 1;
    if (!this.likePace.allow(person.id)) return;
    this.room.likes += amount;
    this.toAll({ type: 'like', person: person.id, count: amount, likes: this.room.likes });
    this.saveSoon();
  }

  async ask(socket, person) {
    const { players, asking, maxPlayers } = this.room;
    if (players.includes(person.id) || asking.some(({ id }) => id === person.id)) return;
    if (players.length >= maxPlayers) {
      socket.send(JSON.stringify({ type: 'refused', code: 'full' }));
      return;
    }
    asking.push(person);
    await this.save();
    this.to(this.room.host, { type: 'asking', asking });
  }

  async cancel(person) {
    const before = this.room.asking.length;
    this.room.asking = this.room.asking.filter(({ id }) => id !== person.id);
    if (this.room.asking.length === before) return;
    await this.save();
    this.to(this.room.host, { type: 'asking', asking: this.room.asking });
  }

  async answer(socket, id, yes) {
    const asked = this.room.asking.find((entry) => entry.id === id);
    if (!asked) return;
    if (yes && this.room.players.length >= this.room.maxPlayers) {
      socket.send(JSON.stringify({ type: 'refused', code: 'full' }));
      return;
    }
    this.room.asking = this.room.asking.filter((entry) => entry.id !== id);
    if (yes) this.room.players.push(id);
    await this.save();
    this.to(id, { type: 'answer', yes });
    this.to(this.room.host, { type: 'asking', asking: this.room.asking });
    if (yes) this.count(this.people());
  }

  async stopPlaying(id) {
    if (id === this.room.host || !this.room.players.includes(id)) return;
    this.room.players = this.room.players.filter((player) => player !== id);
    await this.save();
    this.count(this.people());
  }

  async remove(id) {
    if (typeof id !== 'string' || id === this.room.host) return;
    this.room.players = this.room.players.filter((player) => player !== id);
    this.room.asking = this.room.asking.filter((entry) => entry.id !== id);
    if (!this.room.removed.includes(id)) this.room.removed.push(id);
    await this.save();
    this.to(id, { type: 'removed' });
    for (const socket of this.ctx.getWebSockets()) if (socket.deserializeAttachment()?.id === id) socket.close(4003, 'Removed by the host');
    this.count(this.people());
  }

  async end() {
    if (!this.room || this.room.ended) return;
    this.room.ended = true;
    clearTimeout(this.saving);
    await this.save();
    await this.env.DB.prepare('UPDATE rooms SET ended = ?, viewers = 0, likes = ? WHERE id = ?').bind(Date.now(), this.room.likes, this.room.id).run();
    this.toAll({ type: 'ended' });
    for (const socket of this.ctx.getWebSockets()) socket.close(4002, 'The room has ended');
    await this.ctx.storage.deleteAll();
  }

  /** The host's connection did not come back in time. */
  async alarm() {
    if (this.room && !this.people().has(this.room.host)) await this.end();
  }

  async webSocketClose(socket, code) {
    socket.close(code === 1005 || code === 1006 ? 1000 : code);
    await this.gone(socket);
  }

  webSocketError(socket) {
    return this.gone(socket);
  }

  async gone(socket) {
    if (!this.room || this.room.ended) return;
    const person = socket.deserializeAttachment();
    const people = this.people(socket);
    if (people.has(person.id)) return;
    if (person.id === this.room.host) await this.ctx.storage.setAlarm(Date.now() + HOST_GRACE_MS);
    // Someone who left is no longer playing or asking; they can ask again.
    else if (this.room.players.includes(person.id)) this.room.players = this.room.players.filter((id) => id !== person.id);
    await this.cancel(person);
    await this.save();
    this.count(people);
  }
}
