import { Refusal, json, readBody } from './http.js';
import { publicUser } from './accounts.js';
import { between, findPerson } from './people.js';
import { clean, tidy } from './text.js';

export const LONGEST_MESSAGE = 500;
const PAGE = 40;
const pairOf = (a, b) => [a, b].sort().join(':');

/** Tells someone's open app about something, if it is open. */
export const push = (env, userId, event) => env.HUB.get(env.HUB.idFromName(userId)).send(event);

/** Adds to someone's notifications. */
export async function notify(env, userId, { kind, actor, room = null }) {
  const created = Date.now();
  // The same person doing the same thing again moves the old notice up.
  await env.DB.batch([
    env.DB.prepare('DELETE FROM notices WHERE user_id = ? AND kind = ? AND actor = ? AND room_id IS ?').bind(userId, kind, actor.id, room),
    env.DB.prepare('INSERT INTO notices (user_id, kind, actor, room_id, created) VALUES (?, ?, ?, ?, ?)').bind(userId, kind, actor.id, room, created),
  ]);
  await push(env, userId, { type: 'notice', kind, person: publicUser(actor), room, created });
}

const NOT_BLOCKED = 'NOT EXISTS (SELECT 1 FROM blocks WHERE (blocker = ?1 AND blocked = u.id) OR (blocker = u.id AND blocked = ?1))';

export async function showInbox(env, me) {
  const [notices, chats, news, friends] = await env.DB.batch([
    env.DB.prepare(`SELECT n.id, n.kind, n.room_id, n.seen, n.created, u.id AS person, u.handle, u.name, u.photo FROM notices n
        JOIN users u ON u.id = n.actor WHERE n.user_id = ?1 AND u.suspended = 0 AND ${NOT_BLOCKED} ORDER BY n.id DESC LIMIT 100`).bind(me.id),
    env.DB.prepare(`SELECT c.*, u.handle, u.name, u.photo FROM chats c JOIN users u ON u.id = c.other_id
        WHERE c.user_id = ?1 AND u.suspended = 0 AND ${NOT_BLOCKED} ORDER BY c.updated DESC LIMIT 100`).bind(me.id),
    env.DB.prepare('SELECT * FROM news ORDER BY id DESC LIMIT 10'),
    env.DB.prepare(`SELECT u.* FROM users u JOIN follows a ON a.followed = u.id AND a.follower = ?1
        JOIN follows b ON b.follower = u.id AND b.followed = ?1 WHERE u.suspended = 0 AND ${NOT_BLOCKED} ORDER BY u.name LIMIT 200`).bind(me.id),
  ]);
  const person = (row, id) => ({ id, handle: row.handle, name: row.name, photo: row.photo });
  return json({
    notices: notices.results.map((row) => ({ id: row.id, kind: row.kind, room: row.room_id, seen: Boolean(row.seen), created: row.created, person: person(row, row.person) })),
    chats: chats.results.map((row) => ({ person: person(row, row.other_id), text: row.last_text, mine: Boolean(row.last_mine), unread: row.unread, updated: row.updated })),
    friends: friends.results.map(publicUser),
    news: news.results,
  });
}

export async function seeNotices(request, env, me) {
  const { kind, upTo } = await readBody(request);
  if (!Number.isSafeInteger(upTo) || typeof kind !== 'string') throw new Refusal(400, 'bad-request', 'Nothing to mark as read.');
  await env.DB.prepare('UPDATE notices SET seen = 1 WHERE user_id = ? AND kind = ? AND id <= ?').bind(me.id, kind, upTo).run();
  return json({ ok: true });
}

/** One conversation, newest page first; `before` asks for older messages. */
export async function showChat(env, me, otherId, before) {
  const other = await findPerson(env, otherId);
  const stand = await between(env, me.id, otherId);
  if (stand.blocked) throw new Refusal(404, 'no-person', 'That person is not here any more.');
  const limit = Number(before) > 0 ? Number(before) : Number.MAX_SAFE_INTEGER;
  const { results } = await env.DB.prepare('SELECT id, sender, text, created FROM messages WHERE pair = ? AND id < ? ORDER BY id DESC LIMIT ?')
    .bind(pairOf(me.id, otherId), limit, PAGE).all();
  return json({
    person: publicUser(other),
    canMessage: stand.canMessage,
    messages: results.reverse().map(({ id, sender, text, created }) => ({ id, text, created, mine: sender === me.id })),
    more: results.length === PAGE,
  });
}

export async function sendMessage(request, env, me, otherId) {
  const text = tidy((await readBody(request)).text, LONGEST_MESSAGE);
  if (!text) throw new Refusal(400, 'empty', 'Write something first.');
  await findPerson(env, otherId);
  const { canMessage } = await between(env, me.id, otherId);
  if (!canMessage) throw new Refusal(403, 'not-friends', 'You can write to each other once you both follow each other.');
  if (!(await env.HUB.get(env.HUB.idFromName(me.id)).mayWrite())) throw new Refusal(429, 'too-fast', 'You are writing very fast. Wait a moment.');
  const shown = clean(text);
  const created = Date.now();
  const side = `INSERT INTO chats (user_id, other_id, last_text, last_mine, unread, updated) VALUES (?1, ?2, ?3, ?4, ?5, ?6)
      ON CONFLICT (user_id, other_id) DO UPDATE SET last_text = ?3, last_mine = ?4, unread = unread + ?5, updated = ?6`;
  const [saved] = await env.DB.batch([
    env.DB.prepare('INSERT INTO messages (pair, sender, recipient, text, created) VALUES (?, ?, ?, ?, ?) RETURNING id').bind(pairOf(me.id, otherId), me.id, otherId, shown, created),
    env.DB.prepare(side).bind(me.id, otherId, shown, 1, 0, created),
    env.DB.prepare(side).bind(otherId, me.id, shown, 0, 1, created),
  ]);
  const message = { id: saved.results[0].id, text: shown, created };
  await push(env, otherId, { type: 'message', person: publicUser(me), message: { ...message, mine: false } });
  return json({ message: { ...message, mine: true } });
}

export async function readChat(env, me, otherId) {
  await env.DB.prepare('UPDATE chats SET unread = 0 WHERE user_id = ? AND other_id = ?').bind(me.id, otherId).run();
  return json({ ok: true });
}
