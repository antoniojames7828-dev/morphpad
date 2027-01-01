import { Refusal, json, readBody } from './http.js';
import { checkedName } from './text.js';

/** Raised when the terms change; people then accept them again. */
export const TERMS_VERSION = 1;
/** Chatting with strangers is for 16 and over. */
export const YOUNGEST = 16;
const SESSION_DAYS = 90;
const DAY = 86_400_000;

const hex = (bytes) => [...new Uint8Array(bytes)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
/** Only the hash is stored, so a copy of the database cannot sign anyone in. */
const hash = async (token) => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token)));

export const publicUser = ({ id, handle, name, photo }) => ({ id, handle, name, photo });

/** Full years between a birth date (YYYY-MM-DD) and now, or null if it is not a date. */
export function ageOn(birthDate, now = Date.now()) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(birthDate)) return null;
  const born = new Date(`${birthDate}T00:00:00Z`);
  if (Number.isNaN(born.getTime()) || born.toISOString().slice(0, 10) !== birthDate) return null;
  const today = new Date(now);
  let age = today.getUTCFullYear() - born.getUTCFullYear();
  const passed = today.getUTCMonth() - born.getUTCMonth() || today.getUTCDate() - born.getUTCDate();
  if (passed < 0) age -= 1;
  return age;
}

/** @returns the signed-in person, or null */
export async function whoIs(env, token) {
  if (!token) return null;
  return env.DB.prepare('SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND s.expires > ?')
    .bind(await hash(token), Date.now()).first();
}

/** Someone who finished signing up, accepted the terms and is not suspended. */
export function requireMember(user) {
  if (!user) throw new Refusal(401, 'signed-out', 'Please sign in.');
  if (user.suspended) throw new Refusal(403, 'suspended', 'This account is suspended.');
  if (!user.handle || user.terms_version !== TERMS_VERSION) throw new Refusal(403, 'profile-needed', 'Finish signing up first.');
  return user;
}

export async function signIn(request, env, verifyGoogle) {
  const { idToken } = await readBody(request);
  const google = typeof idToken === 'string' ? await verifyGoogle(idToken, env) : null;
  if (!google) throw new Refusal(401, 'bad-sign-in', 'Google did not confirm that sign-in. Please try again.');
  const now = Date.now();
  await env.DB.prepare('INSERT INTO users (id, google_id, created) VALUES (?, ?, ?) ON CONFLICT (google_id) DO NOTHING')
    .bind(crypto.randomUUID(), google.id, now).run();
  const user = await env.DB.prepare('SELECT * FROM users WHERE google_id = ?').bind(google.id).first();
  if (user.suspended) throw new Refusal(403, 'suspended', 'This account is suspended.');
  const token = hex(crypto.getRandomValues(new Uint8Array(32)));
  await env.DB.batch([
    env.DB.prepare('DELETE FROM sessions WHERE expires <= ?').bind(now),
    env.DB.prepare('INSERT INTO sessions (token_hash, user_id, expires) VALUES (?, ?, ?)').bind(await hash(token), user.id, now + SESSION_DAYS * DAY),
  ]);
  return json({ token, profileNeeded: !user.handle || user.terms_version !== TERMS_VERSION, me: user.handle ? publicUser(user) : null });
}

/** The last step of signing up. The birth date is checked and never stored. */
export async function saveProfile(request, env, user) {
  if (!user) throw new Refusal(401, 'signed-out', 'Please sign in.');
  if (user.suspended) throw new Refusal(403, 'suspended', 'This account is suspended.');
  const body = await readBody(request);
  const name = checkedName(body.name, { shortest: 2, longest: 24, what: 'name' });
  const handle = checkedName(body.handle, { shortest: 3, longest: 20, pattern: /^[a-z0-9_]+$/i, what: 'username' }).toLowerCase();
  if (!user.handle) {
    const age = ageOn(String(body.birthDate ?? ''));
    if (age === null || age > 120) throw new Refusal(400, 'bad-date', 'Enter your date of birth.');
    if (age < YOUNGEST) {
      await env.DB.prepare('DELETE FROM users WHERE id = ?').bind(user.id).run();
      throw new Refusal(403, 'too-young', `MorphPad is for people aged ${YOUNGEST} and over.`);
    }
  }
  if (body.acceptTerms !== true && user.terms_version !== TERMS_VERSION) throw new Refusal(400, 'terms-needed', 'Accept the terms of use to continue.');
  try {
    await env.DB.prepare('UPDATE users SET name = ?, handle = ?, terms_version = ? WHERE id = ?').bind(name, handle, TERMS_VERSION, user.id).run();
  } catch (error) {
    if (/UNIQUE/i.test(error.message)) throw new Refusal(409, 'handle-taken', 'That username is taken.');
    throw error;
  }
  return json({ me: publicUser({ ...user, name, handle }) });
}

export async function signOut(env, token) {
  await env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(await hash(token)).run();
  return json({ ok: true });
}

/** Deletes the account and everything that belongs to it, at once. */
export async function deleteAccount(env, user) {
  if (!user) throw new Refusal(401, 'signed-out', 'Please sign in.');
  const { results } = await env.DB.prepare('SELECT id FROM rooms WHERE host = ? AND ended IS NULL').bind(user.id).all();
  await Promise.all(results.map(({ id }) => env.ROOM.get(env.ROOM.idFromName(id)).end()));
  await env.DB.batch([
    env.DB.prepare('UPDATE reports SET reporter = NULL WHERE reporter = ?').bind(user.id),
    env.DB.prepare('DELETE FROM users WHERE id = ?').bind(user.id),
  ]);
  await env.HUB.get(env.HUB.idFromName(user.id)).close();
  return json({ ok: true });
}
