import { Refusal, json, readBody } from './http.js';
import { publicUser } from './accounts.js';
import { notify } from './inbox.js';
import { tidy } from './text.js';

export async function findPerson(env, id) {
  const person = await env.DB.prepare('SELECT * FROM users WHERE id = ? AND handle IS NOT NULL AND suspended = 0').bind(id).first();
  if (!person) throw new Refusal(404, 'no-person', 'That person is not here any more.');
  return person;
}

/** How two people stand to each other. The one place these rules are written. */
export async function between(env, me, other) {
  const row = await env.DB.prepare(`SELECT
      EXISTS (SELECT 1 FROM follows WHERE follower = ?1 AND followed = ?2) AS following,
      EXISTS (SELECT 1 FROM follows WHERE follower = ?2 AND followed = ?1) AS followsMe,
      EXISTS (SELECT 1 FROM blocks WHERE blocker = ?1 AND blocked = ?2) AS blocking,
      EXISTS (SELECT 1 FROM blocks WHERE blocker = ?2 AND blocked = ?1) AS blockedMe`).bind(me, other).first();
  const blocked = Boolean(row.blocking || row.blockedMe);
  return {
    following: Boolean(row.following),
    followsMe: Boolean(row.followsMe),
    blocking: Boolean(row.blocking),
    blocked,
    canMessage: Boolean(row.following && row.followsMe) && !blocked,
  };
}

export async function showPerson(env, me, id) {
  const person = await findPerson(env, id);
  const stand = await between(env, me.id, id);
  // Someone who blocked you looks the same as someone who left.
  if (stand.blocked && !stand.blocking) throw new Refusal(404, 'no-person', 'That person is not here any more.');
  const counts = await env.DB.prepare('SELECT (SELECT COUNT(*) FROM follows WHERE followed = ?1) AS followers, (SELECT COUNT(*) FROM follows WHERE follower = ?1) AS following').bind(id).first();
  return json({ person: publicUser(person), followers: counts.followers, followingCount: counts.following, following: stand.following, followsMe: stand.followsMe, canMessage: stand.canMessage, blocking: stand.blocking });
}

export async function search(env, me, query) {
  const words = tidy(query, 24).replace(/[\\%_]/g, '\\$&');
  if (words.length < 2) return json({ people: [] });
  const { results } = await env.DB.prepare(`SELECT * FROM users WHERE suspended = 0 AND id != ?1 AND (handle LIKE ?2 ESCAPE '\\' OR name LIKE ?2 ESCAPE '\\')
      AND NOT EXISTS (SELECT 1 FROM blocks WHERE (blocker = ?1 AND blocked = users.id) OR (blocker = users.id AND blocked = ?1)) ORDER BY handle LIMIT 20`)
    .bind(me.id, `${words}%`).all();
  return json({ people: results.map(publicUser) });
}

export async function follow(env, me, id) {
  if (id === me.id) throw new Refusal(400, 'yourself', 'You cannot follow yourself.');
  await findPerson(env, id);
  const { blocked } = await between(env, me.id, id);
  if (blocked) throw new Refusal(403, 'blocked', 'You cannot follow this person.');
  const { meta } = await env.DB.prepare('INSERT INTO follows (follower, followed, created) VALUES (?, ?, ?) ON CONFLICT DO NOTHING').bind(me.id, id, Date.now()).run();
  if (meta.changes) await notify(env, id, { kind: 'follow', actor: me });
  return json({ ...(await between(env, me.id, id)) });
}

export async function unfollow(env, me, id) {
  await env.DB.prepare('DELETE FROM follows WHERE follower = ? AND followed = ?').bind(me.id, id).run();
  return json({ ...(await between(env, me.id, id)) });
}

/** Blocking also ends following, both ways. */
export async function block(env, me, id) {
  if (id === me.id) throw new Refusal(400, 'yourself', 'You cannot block yourself.');
  await findPerson(env, id);
  await env.DB.batch([
    env.DB.prepare('INSERT INTO blocks (blocker, blocked, created) VALUES (?, ?, ?) ON CONFLICT DO NOTHING').bind(me.id, id, Date.now()),
    env.DB.prepare('DELETE FROM follows WHERE (follower = ?1 AND followed = ?2) OR (follower = ?2 AND followed = ?1)').bind(me.id, id),
    env.DB.prepare('DELETE FROM notices WHERE user_id = ? AND actor = ?').bind(me.id, id),
  ]);
  return json({ ok: true });
}

export async function unblock(env, me, id) {
  await env.DB.prepare('DELETE FROM blocks WHERE blocker = ? AND blocked = ?').bind(me.id, id).run();
  return json({ ok: true });
}

export async function blockedPeople(env, me) {
  const { results } = await env.DB.prepare('SELECT u.* FROM blocks b JOIN users u ON u.id = b.blocked WHERE b.blocker = ? ORDER BY b.created DESC').bind(me.id).all();
  return json({ people: results.map(publicUser) });
}

const REPORT_KINDS = new Set(['person', 'message', 'room', 'chat']);

export async function report(request, env, me) {
  const body = await readBody(request);
  const kind = REPORT_KINDS.has(body.kind) ? body.kind : null;
  const reason = tidy(body.reason, 300);
  if (!kind || !reason || (!body.person && !body.room)) throw new Refusal(400, 'bad-report', 'Choose what to report and why.');
  let quote = tidy(body.quote, 500) || null;
  // For a private message, the server quotes its own copy, so nobody can invent one.
  if (kind === 'message') {
    const message = await env.DB.prepare('SELECT text FROM messages WHERE id = ? AND recipient = ? AND sender = ?').bind(body.message ?? 0, me.id, body.person ?? '').first();
    if (!message) throw new Refusal(404, 'no-message', 'That message is not here any more.');
    quote = message.text;
  }
  await env.DB.prepare('INSERT INTO reports (reporter, kind, person, room_id, quote, reason, created) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .bind(me.id, kind, body.person ?? null, body.room ?? null, quote, reason, Date.now()).run();
  return json({ ok: true });
}

// ---- for the people who run MorphPad

export function requireAdmin(env, me) {
  const admins = String(env.ADMIN_IDS ?? '').split(',').map((id) => id.trim()).filter(Boolean);
  if (!admins.includes(me.id)) throw new Refusal(404, 'not-found', 'There is nothing here.');
}

export async function openReports(env) {
  const { results } = await env.DB.prepare(`SELECT r.*, u.handle AS personHandle, u.suspended AS personSuspended FROM reports r
      LEFT JOIN users u ON u.id = r.person WHERE r.handled IS NULL ORDER BY r.id LIMIT 100`).all();
  return json({ reports: results });
}

export async function handleReport(request, env, id) {
  const { action } = await readBody(request);
  if (!['dismiss', 'suspend'].includes(action)) throw new Refusal(400, 'bad-action', 'Choose dismiss or suspend.');
  const found = await env.DB.prepare('SELECT * FROM reports WHERE id = ?').bind(id).first();
  if (!found) throw new Refusal(404, 'no-report', 'That report does not exist.');
  const room = found.room_id && await env.DB.prepare('SELECT host FROM rooms WHERE id = ?').bind(found.room_id).first();
  const person = found.person ?? room?.host;
  if (action === 'suspend' && person) {
    const { results } = await env.DB.prepare('SELECT id FROM rooms WHERE host = ? AND ended IS NULL').bind(person).all();
    await env.DB.batch([
      env.DB.prepare('UPDATE users SET suspended = 1 WHERE id = ?').bind(person),
      env.DB.prepare('DELETE FROM sessions WHERE user_id = ?').bind(person),
    ]);
    await Promise.all(results.map((live) => env.ROOM.get(env.ROOM.idFromName(live.id)).end()));
    await env.HUB.get(env.HUB.idFromName(person)).close();
  }
  await env.DB.prepare('UPDATE reports SET handled = ? WHERE id = ?').bind(action, id).run();
  return json({ ok: true });
}
