import { Refusal, json, readBody } from './http.js';
import { publicUser } from './accounts.js';
import { between, findPerson } from './people.js';
import { notify } from './inbox.js';
import { clean, tidy } from './text.js';
import { MOST_PLAYERS } from './Room.js';

const roomObject = (env, id) => env.ROOM.get(env.ROOM.idFromName(id));

const showRoom = (row) => ({
  id: row.id, game: row.game, title: row.title, maxPlayers: row.max_players, viewers: row.viewers, likes: row.likes, started: row.started,
  host: { id: row.host, handle: row.handle, name: row.name, photo: row.photo },
});

/** Live rooms, busiest first; or only those of people you follow. */
export async function listRooms(env, me, following) {
  const { results } = await env.DB.prepare(`SELECT r.*, u.handle, u.name, u.photo FROM rooms r JOIN users u ON u.id = r.host
      WHERE r.ended IS NULL AND u.suspended = 0
      AND NOT EXISTS (SELECT 1 FROM blocks WHERE (blocker = ?1 AND blocked = r.host) OR (blocker = r.host AND blocked = ?1))
      ${following ? 'AND EXISTS (SELECT 1 FROM follows WHERE follower = ?1 AND followed = r.host)' : ''}
      ORDER BY r.viewers DESC, r.started DESC LIMIT 50`).bind(me.id).all();
  return json({ rooms: results.map(showRoom) });
}

export async function openRoom(request, env, me) {
  const body = await readBody(request);
  const title = clean(tidy(body.title, 60), { links: false }) || 'Live now';
  const game = tidy(body.game, 40);
  if (!/^[a-z0-9-]+$/.test(game)) throw new Refusal(400, 'bad-game', 'Choose a game first.');
  const maxPlayers = Number.isSafeInteger(body.maxPlayers) ? Math.max(1, Math.min(MOST_PLAYERS, body.maxPlayers)) : 1;
  const { results } = await env.DB.prepare('SELECT id FROM rooms WHERE host = ? AND ended IS NULL').bind(me.id).all();
  // One room each: a new one ends the old one.
  await Promise.all(results.map((old) => roomObject(env, old.id).end()));
  const id = crypto.randomUUID();
  await env.DB.prepare('INSERT INTO rooms (id, host, game, title, max_players, started) VALUES (?, ?, ?, ?, ?, ?)').bind(id, me.id, game, title, maxPlayers, Date.now()).run();
  await roomObject(env, id).open({ id, host: me.id, game, title, maxPlayers });
  return json({ id }, 201);
}

export async function enterRoom(request, env, me, id) {
  const row = await env.DB.prepare('SELECT host, ended FROM rooms WHERE id = ?').bind(id).first();
  if (!row || row.ended) throw new Refusal(410, 'ended', 'This room has ended.');
  if (row.host !== me.id && (await between(env, me.id, row.host)).blocked) throw new Refusal(410, 'ended', 'This room has ended.');
  const headers = new Headers(request.headers);
  // Set here, after signing in, so nobody can claim to be someone else.
  headers.set('X-Person', encodeURIComponent(JSON.stringify(publicUser(me))));
  return roomObject(env, id).fetch(new Request(request, { headers }));
}

export async function inviteTo(env, me, id, friendId) {
  const row = await env.DB.prepare('SELECT ended FROM rooms WHERE id = ?').bind(id).first();
  if (!row || row.ended) throw new Refusal(410, 'ended', 'This room has ended.');
  await findPerson(env, friendId);
  if (!(await between(env, me.id, friendId)).canMessage) throw new Refusal(403, 'not-friends', 'You can invite people once you both follow each other.');
  await notify(env, friendId, { kind: 'invite', actor: me, room: id });
  return json({ ok: true });
}
