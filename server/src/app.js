import { Refusal, corsHeaders, json } from './http.js';
import { deleteAccount, publicUser, requireMember, saveProfile, signIn, signOut, whoIs } from './accounts.js';
import { block, blockedPeople, follow, handleReport, openReports, report, requireAdmin, search, showPerson, unblock, unfollow } from './people.js';
import { readChat, seeNotices, sendMessage, showChat, showInbox } from './inbox.js';
import { enterRoom, inviteTo, listRooms, openRoom } from './rooms.js';

/** A signed-in request carries its token in a header; sockets use the protocol field. */
function tokenOf(request) {
  const header = request.headers.get('Authorization');
  if (header?.startsWith('Bearer ')) return header.slice(7);
  const [name, token] = (request.headers.get('Sec-WebSocket-Protocol') ?? '').split(',').map((part) => part.trim());
  return name === 'morphpad' ? token : null;
}

async function route(request, env, verifyGoogle) {
  const url = new URL(request.url);
  const [version, place, id, more, last] = url.pathname.split('/').filter(Boolean);
  const is = (method, name) => request.method === method && place === name;
  const isSocket = request.headers.get('Upgrade') === 'websocket';
  if (version !== 'v1') throw new Refusal(404, 'not-found', 'There is nothing here.');
  if (is('GET', 'health')) return json({ ok: true });
  if (is('POST', 'signin')) return signIn(request, env, verifyGoogle);

  const token = tokenOf(request);
  const user = await whoIs(env, token);
  if (is('POST', 'profile')) return saveProfile(request, env, user);
  if (is('DELETE', 'me')) return deleteAccount(env, user);
  if (is('POST', 'signout') && token) return signOut(env, token);

  const me = requireMember(user);
  if (is('GET', 'me')) return json({ me: publicUser(me) });
  if (is('GET', 'live') && isSocket) return env.HUB.get(env.HUB.idFromName(me.id)).fetch(request);

  if (is('GET', 'people')) return id ? showPerson(env, me, id) : search(env, me, url.searchParams.get('q') ?? '');
  if (is('PUT', 'follows') && id) return follow(env, me, id);
  if (is('DELETE', 'follows') && id) return unfollow(env, me, id);
  if (is('GET', 'blocks')) return blockedPeople(env, me);
  if (is('PUT', 'blocks') && id) return block(env, me, id);
  if (is('DELETE', 'blocks') && id) return unblock(env, me, id);
  if (is('POST', 'reports')) return report(request, env, me);

  if (is('GET', 'inbox')) return showInbox(env, me);
  if (is('POST', 'inbox') && id === 'seen') return seeNotices(request, env, me);
  if (is('GET', 'chats') && id) return showChat(env, me, id, url.searchParams.get('before'));
  if (is('POST', 'chats') && id && more === 'read') return readChat(env, me, id);
  if (is('POST', 'chats') && id) return sendMessage(request, env, me, id);

  if (is('GET', 'rooms') && id && isSocket) return enterRoom(request, env, me, id);
  if (is('GET', 'rooms')) return listRooms(env, me, url.searchParams.get('following') === '1');
  if (is('POST', 'rooms') && id && more === 'invite' && last) return inviteTo(env, me, id, last);
  if (is('POST', 'rooms')) return openRoom(request, env, me);

  if (place === 'admin') {
    requireAdmin(env, me);
    if (is('GET', 'admin') && id === 'reports') return openReports(env);
    if (is('POST', 'admin') && id === 'reports' && more) return handleReport(request, env, Number(more));
  }
  throw new Refusal(404, 'not-found', 'There is nothing here.');
}

/** @param verifyGoogle checks a Google sign-in and returns {id}, or null */
export function createApp({ verifyGoogle }) {
  return {
    async fetch(request, env) {
      const cors = corsHeaders(request);
      if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
      let response;
      try {
        response = await route(request, env, verifyGoogle);
      } catch (error) {
        if (!(error instanceof Refusal)) console.error(error);
        const known = error instanceof Refusal ? error : new Refusal(500, 'broken', 'Something went wrong. Please try again.');
        response = json({ error: known.code, message: known.message }, known.status);
      }
      if (response.status === 101) return response;
      const answer = new Response(response.body, response);
      for (const [name, value] of Object.entries(cors)) answer.headers.set(name, value);
      return answer;
    },
  };
}
