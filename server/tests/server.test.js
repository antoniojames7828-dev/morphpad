import { readFileSync } from 'node:fs';
import { build } from 'esbuild';
import { Miniflare } from 'miniflare';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ageOn } from '../src/accounts.js';
import { clean, tidy } from '../src/text.js';
import { Pace } from '../src/Pace.js';

const CHIEF_ID = 'chief';
let server;
let database;
let chief;

beforeAll(async () => {
  const { outputFiles } = await build({ entryPoints: [new URL('./entry.js', import.meta.url).pathname], bundle: true, format: 'esm', write: false, external: ['cloudflare:workers'], conditions: ['workerd'] });
  server = new Miniflare({
    modules: true,
    script: outputFiles[0].text,
    compatibilityDate: '2026-08-01',
    d1Databases: ['DB'],
    durableObjects: { HUB: { className: 'Hub', useSQLite: true }, ROOM: { className: 'Room', useSQLite: true } },
    bindings: { ADMIN_IDS: CHIEF_ID },
  });
  database = await server.getD1Database('DB');
  const sql = readFileSync(new URL('../migrations/0001_start.sql', import.meta.url), 'utf8').replace(/--.*$/gm, '');
  for (const statement of sql.split(';').map((part) => part.trim()).filter(Boolean)) await database.prepare(statement).run();
  await database.prepare("INSERT INTO users (id, google_id, name, handle, terms_version, created) VALUES (?, 'chief', 'Chief', 'chief', 1, 0)").bind(CHIEF_ID).run();
  chief = { token: (await call(null, 'POST', 'signin', { idToken: 'google:chief' })).token };
}, 60_000);
afterAll(() => server?.dispose());

const call = async (who, method, path, body) => {
  const response = await server.dispatchFetch(`http://server/v1/${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(who ? { Authorization: `Bearer ${who.token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: response.status, ...(await response.json()) };
};

let count = 0;
const join = async (name) => {
  count += 1;
  const handle = `${name.toLowerCase()}${count}`;
  const { token } = await call(null, 'POST', 'signin', { idToken: `google:${handle}` });
  const { me, ...rest } = await call({ token }, 'POST', 'profile', { name, handle, birthDate: '1999-04-02', acceptTerms: true });
  expect(rest.status).toBe(200);
  return { token, ...me };
};
const befriend = (a, b) => Promise.all([call(a, 'PUT', `follows/${b.id}`), call(b, 'PUT', `follows/${a.id}`)]);

/** A socket that remembers what it heard. */
const listen = async (who, path) => {
  const response = await server.dispatchFetch(`http://server/v1/${path}`, { headers: { Upgrade: 'websocket', 'Sec-WebSocket-Protocol': `morphpad, ${who.token}` } });
  if (!response.webSocket) return { status: response.status };
  const socket = response.webSocket;
  const heard = [];
  let closed = null;
  socket.addEventListener('message', ({ data }) => heard.push(JSON.parse(data)));
  socket.addEventListener('close', ({ code }) => { closed = code; });
  socket.accept();
  const until = async (test) => {
    for (let i = 0; i < 100; i += 1) {
      const found = heard.findLast?.(test) ?? [...heard].reverse().find(test);
      if (found) return found;
      await new Promise((resolve) => { setTimeout(resolve, 20); });
    }
    throw new Error(`Never heard it. Heard: ${JSON.stringify(heard)}`);
  };
  const untilClosed = async () => {
    for (let i = 0; i < 100 && closed === null; i += 1) await new Promise((resolve) => { setTimeout(resolve, 20); });
    return closed;
  };
  return { status: 101, heard, until, untilClosed, say: (event) => socket.send(JSON.stringify(event)), close: () => socket.close(1000) };
};
const pause = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });

describe('signing up', () => {
  it('needs Google, an age, a name and the terms', async () => {
    expect((await call(null, 'POST', 'signin', { idToken: 'made-up' })).status).toBe(401);
    const { token, profileNeeded } = await call(null, 'POST', 'signin', { idToken: 'google:newcomer' });
    expect(profileNeeded).toBe(true);
    const me = { token };
    expect((await call(me, 'GET', 'inbox')).error).toBe('profile-needed');
    const profile = { name: 'New Comer', handle: 'newcomer', birthDate: '2000-01-01', acceptTerms: true };
    expect((await call(me, 'POST', 'profile', { ...profile, acceptTerms: false })).error).toBe('terms-needed');
    expect((await call(me, 'POST', 'profile', { ...profile, birthDate: '2000-02-31' })).error).toBe('bad-date');
    expect((await call(me, 'POST', 'profile', { ...profile, handle: 'no spaces!' })).error).toBe('bad-name');
    expect((await call(me, 'POST', 'profile', { ...profile, handle: 'MorphPad_Admin' })).error).toBe('bad-name');
    expect((await call(me, 'POST', 'profile', profile)).me.handle).toBe('newcomer');
  });

  it('turns away anyone too young and keeps nothing', async () => {
    const { token } = await call(null, 'POST', 'signin', { idToken: 'google:young' });
    const year = new Date().getUTCFullYear() - 15;
    expect((await call({ token }, 'POST', 'profile', { name: 'Young One', handle: 'youngone', birthDate: `${year}-01-01`, acceptTerms: true })).error).toBe('too-young');
    expect(await database.prepare("SELECT 1 FROM users WHERE google_id = 'young'").first()).toBeNull();
  });

  it('a username belongs to one person, whatever the capitals', async () => {
    const first = await join('Owner');
    const { token } = await call(null, 'POST', 'signin', { idToken: 'google:copycat' });
    expect((await call({ token }, 'POST', 'profile', { name: 'Copy', handle: first.handle.toUpperCase(), birthDate: '1999-01-01', acceptTerms: true })).error).toBe('handle-taken');
  });

  it('signing out ends the session, and tokens are not stored', async () => {
    const me = await join('Leaver');
    const { results } = await database.prepare('SELECT token_hash FROM sessions').all();
    expect(results.some(({ token_hash: stored }) => stored === me.token)).toBe(false);
    await call(me, 'POST', 'signout');
    expect((await call(me, 'GET', 'me')).status).toBe(401);
  });
});

describe('follows and blocks', () => {
  it('counts are real, and a repeat follow changes nothing', async () => {
    const [ana, ben] = [await join('Ana'), await join('Ben')];
    await call(ana, 'PUT', `follows/${ben.id}`);
    await call(ana, 'PUT', `follows/${ben.id}`);
    const seen = await call(ben, 'GET', `people/${ben.id}`);
    expect(seen.followers).toBe(1);
    expect((await call(ben, 'GET', 'inbox')).notices).toHaveLength(1);
    expect((await call(ana, 'PUT', `follows/${ana.id}`)).error).toBe('yourself');
  });

  it('a block ends everything both ways and looks like the person left', async () => {
    const [ana, ben] = [await join('Ana'), await join('Ben')];
    await befriend(ana, ben);
    await call(ana, 'PUT', `blocks/${ben.id}`);
    expect((await call(ben, 'GET', `people/${ana.id}`)).status).toBe(404);
    expect((await call(ben, 'PUT', `follows/${ana.id}`)).error).toBe('blocked');
    expect((await call(ben, 'POST', `chats/${ana.id}`, { text: 'hello?' })).error).toBe('not-friends');
    expect((await call(ana, 'GET', `people/${ben.id}`)).following).toBe(false);
    expect((await call(ben, 'GET', `people?q=${ana.handle}`)).people).toHaveLength(0);
  });
});

describe('private chats', () => {
  it('only between people who follow each other, and it stops at once', async () => {
    const [ana, ben] = [await join('Ana'), await join('Ben')];
    await call(ana, 'PUT', `follows/${ben.id}`);
    expect((await call(ana, 'POST', `chats/${ben.id}`, { text: 'hi' })).error).toBe('not-friends');
    await call(ben, 'PUT', `follows/${ana.id}`);
    expect((await call(ana, 'POST', `chats/${ben.id}`, { text: 'hi' })).message.text).toBe('hi');
    await call(ben, 'DELETE', `follows/${ana.id}`);
    expect((await call(ana, 'POST', `chats/${ben.id}`, { text: 'still there?' })).error).toBe('not-friends');
  });

  it('arrive at once, count as unread, and can be read', async () => {
    const [ana, ben] = [await join('Ana'), await join('Ben')];
    await befriend(ana, ben);
    const phone = await listen(ben, 'live');
    await call(ana, 'POST', `chats/${ben.id}`, { text: 'one' });
    await call(ana, 'POST', `chats/${ben.id}`, { text: 'two' });
    const arrived = await phone.until((event) => event.type === 'message' && event.message.text === 'two');
    expect(arrived.person.id).toBe(ana.id);
    const [chat] = (await call(ben, 'GET', 'inbox')).chats;
    expect(chat).toMatchObject({ text: 'two', unread: 2, mine: false });
    await call(ben, 'POST', `chats/${ana.id}/read`);
    expect((await call(ben, 'GET', 'inbox')).chats[0].unread).toBe(0);
    const shown = await call(ben, 'GET', `chats/${ana.id}`);
    expect(shown.messages.map(({ text, mine }) => [text, mine])).toEqual([['one', false], ['two', false]]);
    phone.close();
  });

  it('nobody else can read them', async () => {
    const [ana, ben, eve] = [await join('Ana'), await join('Ben'), await join('Eve')];
    await befriend(ana, ben);
    await call(ana, 'POST', `chats/${ben.id}`, { text: 'secret' });
    expect((await call(eve, 'GET', `chats/${ana.id}`)).messages).toHaveLength(0);
    expect((await call(null, 'GET', `chats/${ana.id}`)).status).toBe(401);
  });

  it('very fast writing is slowed down', async () => {
    const [ana, ben] = [await join('Ana'), await join('Ben')];
    await befriend(ana, ben);
    const answers = await Promise.all(Array.from({ length: 14 }, (_, i) => call(ana, 'POST', `chats/${ben.id}`, { text: `message ${i}` })));
    expect(answers.filter(({ status }) => status === 429).length).toBeGreaterThan(0);
  });
});

describe('live rooms', () => {
  const live = async (maxPlayers = 10) => {
    const host = await join('Host');
    const { id } = await call(host, 'POST', 'rooms', { game: 'controller-test', title: 'Come and play', maxPlayers });
    const stage = await listen(host, `rooms/${id}`);
    await stage.until((event) => event.type === 'welcome');
    return { host, id, stage };
  };

  it('chat reaches everyone, with bad words and links taken out', async () => {
    const { id, stage } = await live();
    const ana = await join('Ana');
    const phone = await listen(ana, `rooms/${id}`);
    expect((await stage.until((event) => event.type === 'people' && event.viewers === 1)).viewers).toBe(1);
    phone.say({ type: 'chat', text: 'great shot, see www.example.com' });
    const line = await stage.until((event) => event.type === 'chat');
    expect(line.text).toBe('great shot, see [link removed]');
    expect(line.person.id).toBe(ana.id);
  });

  it('nobody plays before the host accepts, and only the host can', async () => {
    const { id, stage } = await live();
    const [ana, eve] = [await join('Ana'), await join('Eve')];
    const [anaPhone, evePhone] = [await listen(ana, `rooms/${id}`), await listen(eve, `rooms/${id}`)];
    anaPhone.say({ type: 'ask' });
    await stage.until((event) => event.type === 'asking' && event.asking.length === 1);
    evePhone.say({ type: 'answer', id: ana.id, yes: true });
    anaPhone.say({ type: 'answer', id: ana.id, yes: true });
    await pause(150);
    expect(stage.heard.filter((event) => event.type === 'people').at(-1).players).toHaveLength(1);
    expect(evePhone.heard.some((event) => event.type === 'asking')).toBe(false);
    stage.say({ type: 'answer', id: ana.id, yes: true });
    expect((await anaPhone.until((event) => event.type === 'answer')).yes).toBe(true);
    const now = await evePhone.until((event) => event.type === 'people' && event.players.length === 2);
    expect(now.players.map((player) => player.id)).toContain(ana.id);
  });

  it('a full game lets nobody else in', async () => {
    const { id, stage } = await live(2);
    const [ana, ben] = [await join('Ana'), await join('Ben')];
    const [anaPhone, benPhone] = [await listen(ana, `rooms/${id}`), await listen(ben, `rooms/${id}`)];
    anaPhone.say({ type: 'ask' });
    benPhone.say({ type: 'ask' });
    await stage.until((event) => event.type === 'asking' && event.asking.length === 2);
    stage.say({ type: 'answer', id: ana.id, yes: true });
    stage.say({ type: 'answer', id: ben.id, yes: true });
    expect((await stage.until((event) => event.type === 'refused')).code).toBe('full');
  });

  it('someone removed is out and cannot come back', async () => {
    const { id, stage } = await live();
    const ana = await join('Ana');
    const phone = await listen(ana, `rooms/${id}`);
    await phone.until((event) => event.type === 'welcome');
    stage.say({ type: 'remove', id: ana.id });
    await phone.until((event) => event.type === 'removed');
    const before = phone.heard.length;
    stage.say({ type: 'chat', text: 'just us now' });
    await stage.until((event) => event.type === 'chat');
    await pause(100);
    expect(phone.heard).toHaveLength(before);
    expect((await listen(ana, `rooms/${id}`)).status).toBe(403);
  });

  it('likes add up, and one tap too many does not cheat', async () => {
    const { id, stage } = await live();
    const phone = await listen(await join('Ana'), `rooms/${id}`);
    phone.say({ type: 'like', count: 3 });
    expect((await stage.until((event) => event.type === 'like')).likes).toBe(3);
    phone.say({ type: 'like', count: 1_000_000 });
    expect((await stage.until((event) => event.type === 'like' && event.likes > 3)).likes).toBe(23);
  });

  it('shows in the feed, and in Following only if you follow the host', async () => {
    const { host, id, stage } = await live();
    const ana = await join('Ana');
    const ids = async (query) => (await call(ana, 'GET', `rooms${query}`)).rooms.map((room) => room.id);
    expect(await ids('')).toContain(id);
    expect(await ids('?following=1')).not.toContain(id);
    await call(ana, 'PUT', `follows/${host.id}`);
    expect(await ids('?following=1')).toContain(id);
    stage.say({ type: 'end' });
    expect(await stage.untilClosed()).toBe(4002);
    expect(await ids('')).not.toContain(id);
  });

  it('someone the host blocked cannot enter', async () => {
    const { host, id } = await live();
    const ana = await join('Ana');
    await call(host, 'PUT', `blocks/${ana.id}`);
    expect((await listen(ana, `rooms/${id}`)).status).toBe(410);
    expect((await call(ana, 'GET', 'rooms')).rooms.map((room) => room.id)).not.toContain(id);
  });

  it('invites go only to friends', async () => {
    const { host, id } = await live();
    const ana = await join('Ana');
    expect((await call(host, 'POST', `rooms/${id}/invite/${ana.id}`)).error).toBe('not-friends');
    await befriend(host, ana);
    await call(host, 'POST', `rooms/${id}/invite/${ana.id}`);
    expect((await call(ana, 'GET', 'inbox')).notices).toContainEqual(expect.objectContaining({ kind: 'invite', room: id }));
  });
});

describe('reports and deleting', () => {
  it('a reported message is quoted from the server, and can lead to a suspension', async () => {
    const [ana, ben, boss] = [await join('Ana'), await join('Ben'), await join('Boss')];
    await befriend(ana, ben);
    const { message } = await call(ben, 'POST', `chats/${ana.id}`, { text: 'something nasty' });
    expect((await call(ana, 'POST', 'reports', { kind: 'message', person: ben.id, message: 999999, reason: 'rude' })).error).toBe('no-message');
    await call(ana, 'POST', 'reports', { kind: 'message', person: ben.id, message: message.id, quote: 'made up', reason: 'rude' });
    const saved = await database.prepare('SELECT * FROM reports WHERE person = ?').bind(ben.id).first();
    expect(saved.quote).toBe('something nasty');
    expect((await call(boss, 'GET', 'admin/reports')).status).toBe(404);
    expect((await call(boss, 'POST', `admin/reports/${saved.id}`, { action: 'suspend' })).status).toBe(404);
    expect((await call(chief, 'GET', 'admin/reports')).reports.map(({ id }) => id)).toContain(saved.id);
    await call(chief, 'POST', `admin/reports/${saved.id}`, { action: 'suspend' });
    expect((await call(ben, 'GET', 'me')).status).toBe(401);
    expect((await call(null, 'POST', 'signin', { idToken: `google:${ben.handle}` })).error).toBe('suspended');
    expect((await call(ana, 'GET', `people/${ben.id}`)).status).toBe(404);
  });

  it('deleting an account removes everything and frees the name', async () => {
    const [ana, ben] = [await join('Ana'), await join('Ben')];
    await befriend(ana, ben);
    await call(ana, 'POST', `chats/${ben.id}`, { text: 'bye' });
    const { id } = await call(ana, 'POST', 'rooms', { game: 'car-test', title: 'Last lap', maxPlayers: 4 });
    await call(ana, 'DELETE', 'me');
    expect((await call(ana, 'GET', 'me')).status).toBe(401);
    for (const table of ['messages WHERE sender = ?1 OR recipient = ?1', 'follows WHERE follower = ?1 OR followed = ?1', 'chats WHERE user_id = ?1 OR other_id = ?1', 'sessions WHERE user_id = ?1', 'rooms WHERE host = ?1']) {
      expect((await database.prepare(`SELECT COUNT(*) AS n FROM ${table}`).bind(ana.id).first()).n, table).toBe(0);
    }
    expect((await listen(ben, `rooms/${id}`)).status).toBe(410);
  });
});

describe('small rules', () => {
  it('age is counted in full years', () => {
    const today = Date.UTC(2027, 0, 1);
    expect(ageOn('2011-01-01', today)).toBe(16);
    expect(ageOn('2011-01-02', today)).toBe(15);
    expect(ageOn('yesterday', today)).toBeNull();
  });

  it('text is tidied and cleaned', () => {
    expect(tidy('  a\n\nb\u202e ', 10)).toBe('a b');
    expect(clean('you little shit')).not.toContain('shit');
    expect(clean('Scunthorpe grass class')).toBe('Scunthorpe grass class');
  });

  it('pace allows a burst, then a steady flow', () => {
    const pace = new Pace({ burst: 2, perSecond: 1 });
    expect([pace.allow('a', 0), pace.allow('a', 0), pace.allow('a', 0)]).toEqual([true, true, false]);
    expect(pace.allow('a', 1000)).toBe(true);
    expect(pace.allow('b', 1000)).toBe(true);
  });
});
