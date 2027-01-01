import './gamebar.css';
import { ICONS } from './icons.js';
import { formatCount } from './count.js';
import { face } from '../social/face.js';

const make = (tag, className, text = '') => {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
};

/**
 * The bar along the top of every game: live status, who is asking to join,
 * invite, voice and settings. Requests never pop up over the game: the host
 * opens them from the bar when there is time.
 *
 * `session` knows who is playing and carries out the host's answers.
 */
export class GameBar {
  constructor({ session, onMenu, haptics }) {
    this.session = session;
    this.haptics = haptics;
    this.shown = {};
    this.element = make('div', 'bar');
    this.live = make('div', 'bar-pill bar-live');
    this.join = this.button('bar-pill bar-join', '', () => this.toggle('request'));
    this.invite = this.button('bar-pill bar-invite', `${ICONS.invite}<span>Invite</span>`, () => this.toggle('invite'));
    this.voice = make('div', 'bar-pill bar-voice');
    this.voice.innerHTML = `${ICONS.mic}<span></span>`;
    this.menu = this.button('bar-pill gp-menu', ICONS.gear, onMenu);
    this.menu.setAttribute('aria-label', 'Pause and settings');
    this.padMark = make('div', 'bar-pill bar-padmark');
    this.padMark.innerHTML = ICONS.pad;
    this.padMark.title = 'Controller connected';
    this.padMark.hidden = true;
    const left = make('div', 'bar-side');
    left.append(this.live, this.padMark, this.join);
    const right = make('div', 'bar-side');
    right.append(this.invite, this.voice, this.menu);
    this.card = make('div', 'bar-card');
    this.card.dataset.ui = '';
    this.card.hidden = true;
    this.element.append(left, right, this.card);
  }

  button(className, html, run) {
    const node = make('button', className);
    node.dataset.ui = '';
    node.innerHTML = html;
    node.addEventListener('click', () => run());
    return node;
  }

  set(key, value, apply) {
    if (this.shown[key] === value) return;
    this.shown[key] = value;
    apply(value);
  }

  show({ viewers = null, signal = '' }) {
    const { players, request, joined, voice } = this.session;
    const count = `${players.length} ${players.length === 1 ? 'player' : 'players'}`;
    this.set('live', [viewers, count, signal].join('|'), () => {
      this.live.classList.toggle('is-live', viewers !== null);
      this.live.replaceChildren(
        make('b', '', viewers === null ? 'NOT LIVE' : `LIVE ${formatCount(viewers)}`),
        make('span', 'bar-count', count),
        make('span', 'bar-signal', signal),
      );
    });
    this.set('join', `${request?.id}|${joined?.id}`, () => {
      this.join.hidden = !request && !joined;
      this.join.classList.toggle('is-asking', Boolean(request));
      this.join.innerHTML = ICONS.people;
      this.join.append(make('span', '', request ? `${request.name} wants to join` : `${joined?.name} joined`));
      if (!request && this.open === 'request') this.close();
    });
    this.set('voice', voice, (value) => { this.voice.querySelector('span').textContent = value; });
  }

  toggle(name) {
    if (this.open === name || (name === 'request' && !this.session.request)) {
      this.close();
      return;
    }
    this.open = name;
    this.card.hidden = false;
    this[`${name}Card`]();
  }

  /** @returns {boolean} whether a card was open */
  close() {
    const wasOpen = Boolean(this.open);
    this.open = null;
    this.card.hidden = true;
    return wasOpen;
  }

  requestCard() {
    const { request, session } = { request: this.session.request, session: this.session };
    const full = session.players.length >= session.most;
    const words = make('p', '', full ? `${request.name} wants to join, but the game is full.` : `Let ${request.name} join your game?`);
    const answer = (accept) => {
      this.haptics('tap');
      if (accept) session.accept();
      else session.decline();
      this.close();
    };
    const row = make('div', 'bar-actions');
    if (!full) row.append(this.button('bar-answer is-yes', 'Accept', () => answer(true)));
    row.append(this.button('bar-answer', 'Decline', () => answer(false)));
    this.card.replaceChildren(face(request), words, row);
  }

  inviteCard() {
    const friends = this.session.friends();
    if (friends.length === 0) {
      this.card.replaceChildren(make('p', '', 'Friends you can invite appear here once you both follow each other.'));
      return;
    }
    const list = make('div', 'bar-friends');
    for (const friend of friends) {
      const done = this.session.invited.has(friend.id);
      const node = this.button('bar-friend', '', () => { this.session.invite(friend.id); this.haptics('tap'); this.inviteCard(); });
      node.disabled = done;
      node.append(face(friend), make('span', '', friend.name.split(' ')[0]), make('small', '', done ? 'Invited' : 'Invite'));
      list.append(node);
    }
    this.card.replaceChildren(list);
  }
}
