import { formatCount } from '../gamepad/count.js';
import { vibrate } from '../app/haptics.js';
import { DoubleTap, floatLike } from './likes.js';
import { JoinRequest } from './JoinRequest.js';
import { FEED_ICONS } from './icons.js';
import { showSheet, toast } from './Sheet.js';
import { shareRoom } from './share.js';
import { social } from './social.js';
import { face } from '../social/face.js';
import { personById, personNamed } from '../social/people.js';

const MOST_MESSAGES = 30;
const HOLD_MS = 480;
const JOIN_LABELS = { none: 'Request to join', waiting: 'Waiting...', accepted: 'Accepted', declined: 'Ask again' };

const make = (tag, className, text = '') => {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
};

/** One full-screen room: the picture behind, everything else floating on top. */
export class RoomView {
  constructor(room, { onCompose }) {
    this.room = room;
    this.likes = room.likes;
    this.nextLine = 0;
    this.timers = new Set();
    this.element = make('section', 'room');
    this.element.setAttribute('aria-label', `${room.host}, ${room.game}, preview room`);
    this.element.innerHTML = `
      <img class="room-poster" src="${room.poster}" alt="" draggable="false" />
      <div class="room-stage"></div>
      <div class="room-shade"></div>
      <div class="room-touch"></div>
      <header class="room-top">
        <div class="room-row">
          <div class="room-host"><span class="room-who"><b></b><small></small></span><button class="room-follow"></button></div>
          <div class="room-viewers"><span class="room-crowd"></span><span class="room-count"></span></div>
        </div>
        <div class="room-row room-facts"><span class="room-preview">Preview</span><span class="room-title"></span></div>
      </header>
      <div class="room-chat" role="log" aria-label="Chat"></div>
      <div class="room-likes" aria-hidden="true"></div>
      <div class="room-foot">
        <button class="room-say">Say something</button>
        <button class="room-join"><span></span></button>
        <button class="room-action room-like" aria-label="Like">${FEED_ICONS.like}</button>
        <button class="room-action room-share" aria-label="Share">${FEED_ICONS.share}</button>
      </div>`;
    const find = (selector) => this.element.querySelector(selector);
    this.stage = find('.room-stage');
    this.chat = find('.room-chat');
    this.layer = find('.room-likes');
    this.followButton = find('.room-follow');
    this.joinButton = find('.room-join');
    this.likeButton = find('.room-like');
    find('.room-host').prepend(face(personById(room.id), 'room-face'));
    find('.room-who b').textContent = room.host;
    this.likesText = find('.room-who small');
    const crowd = [...new Set(room.chat.map(([name]) => name))].filter((name) => name !== room.host).slice(0, 3);
    find('.room-crowd').append(...crowd.map((name) => face(personNamed(name))));
    find('.room-count').textContent = formatCount(room.viewers);
    find('.room-viewers').setAttribute('aria-label', `${room.viewers} sample viewers`);
    find('.room-title').textContent = `${room.game}: ${room.title}`;

    this.request = new JoinRequest({
      answer: (reply) => {
        const timer = this.after(3500, () => reply(room.answer === 'accept'));
        return () => clearTimeout(timer);
      },
      onChange: (state) => this.showJoin(state),
    });
    this.followButton.addEventListener('click', () => this.follow());
    this.joinButton.addEventListener('click', () => this.askToJoin());
    this.likeButton.addEventListener('click', () => {
      const box = this.likeButton.getBoundingClientRect();
      const frame = this.element.getBoundingClientRect();
      this.like(box.left - frame.left + box.width / 2, box.top - frame.top);
    });
    find('.room-share').addEventListener('click', () => shareRoom(room));
    find('.room-say').addEventListener('click', () => onCompose(this));
    // Chat floats over the picture, so a double tap on it counts too.
    this.listenForDoubleTap([find('.room-touch'), this.chat]);
    this.listenForHold();
    this.showFollow();
    this.showLikes();
    this.showJoin('none', { quiet: true });
    for (let i = 0; i < 4; i += 1) this.sayNext();
  }

  after(delay, run) {
    const timer = setTimeout(() => { this.timers.delete(timer); run(); }, delay);
    this.timers.add(timer);
    return timer;
  }

  /** The person is looking at this room: let its chat run. */
  enter() {
    if (this.active) return;
    this.active = true;
    this.showFollow();
    const talk = () => {
      this.talkTimer = setTimeout(() => {
        this.sayNext();
        if (Math.random() < 0.6) this.drift();
        talk();
      }, 1800 + Math.random() * 2600);
    };
    talk();
  }

  leave() {
    this.active = false;
    clearTimeout(this.talkTimer);
  }

  destroy() {
    this.leave();
    for (const timer of this.timers) clearTimeout(timer);
  }

  // ---- likes

  listenForDoubleTap(targets) {
    const taps = new DoubleTap();
    let start = null;
    const down = (event) => { start = { x: event.clientX, y: event.clientY }; };
    const up = (event) => {
      if (!start || Math.hypot(event.clientX - start.x, event.clientY - start.y) > 12) return;
      if (!taps.tap(event.clientX, event.clientY, event.timeStamp)) return;
      const frame = this.element.getBoundingClientRect();
      this.like(event.clientX - frame.left, event.clientY - frame.top, true);
    };
    for (const target of targets) {
      target.addEventListener('pointerdown', down);
      target.addEventListener('pointerup', up);
    }
  }

  like(x, y, big = false) {
    this.likes += 1;
    this.showLikes();
    vibrate('tap');
    floatLike(this.layer, x, y, { big });
    this.likeButton.classList.add('is-liked');
    if (big) this.after(90, () => this.drift());
  }

  /** A like from elsewhere in the sample audience: only the shape, no count. */
  drift() {
    const { clientWidth: width, clientHeight: height } = this.element;
    floatLike(this.layer, width - 84 + Math.random() * 20, height - 140);
  }

  showLikes() {
    // The full number, so each tap is seen to count.
    this.likesText.textContent = `${this.likes < 100_000 ? this.likes.toLocaleString('en') : formatCount(this.likes)} likes`;
  }

  // ---- follow

  follow() {
    const following = social.toggleFollow(this.room.id);
    vibrate('tap');
    this.showFollow();
    toast(following ? `You follow ${this.room.host}` : `You no longer follow ${this.room.host}`);
  }

  showFollow() {
    const following = social.isFollowing(this.room.id);
    this.followButton.textContent = following ? 'Following' : 'Follow';
    this.followButton.setAttribute('aria-pressed', following);
  }

  // ---- joining

  askToJoin() {
    const { host, players, maxPlayers, game } = this.room;
    const { state } = this.request;
    if (state === 'waiting') {
      showSheet({
        title: 'Waiting for the host',
        text: `${host} has not answered yet.`,
        actions: [{ label: 'Keep waiting' }, { label: 'Cancel request', quiet: true, run: () => this.request.cancel() }],
      });
    } else if (state === 'accepted') {
      showSheet({
        title: `${host} accepted`,
        text: 'In a real room your game would start now. Preview rooms stop here.',
        actions: [{ label: 'OK' }, { label: 'Leave the game', quiet: true, run: () => this.request.cancel() }],
      });
    } else {
      showSheet({
        title: `Play with ${host}?`,
        text: `${game}, ${players} of ${maxPlayers} players. You join only if ${host.split(' ')[0]} accepts.`,
        actions: [{ label: 'Send request', run: () => this.request.send() }, { label: 'Not now', quiet: true }],
      });
    }
  }

  showJoin(state, { quiet = false } = {}) {
    this.joinButton.querySelector('span').textContent = JOIN_LABELS[state];
    this.joinButton.dataset.state = state;
    if (quiet) return;
    if (state === 'waiting') toast(`Request sent to ${this.room.host}`);
    if (state === 'accepted') {
      vibrate('hit');
      toast(`${this.room.host} accepted your request`);
    }
    if (state === 'declined') toast(`${this.room.host} can't add you right now`);
  }

  // ---- chat

  sayNext() {
    const [name, text] = this.room.chat[this.nextLine % this.room.chat.length];
    this.nextLine += 1;
    this.say(name, text);
  }

  say(name, text, { own = false } = {}) {
    if (!own && social.isBlocked(name)) return;
    const line = make('div', `chat-line${own ? ' is-own' : ''}${name === this.room.host ? ' is-host' : ''}`);
    line.dataset.name = name;
    if (own) line.dataset.own = '';
    line.dataset.text = text;
    const words = make('span', 'chat-words');
    words.append(make('b', '', name));
    if (name === this.room.host) words.append(make('i', 'chat-host', 'Host'));
    words.append(make('span', '', text));
    line.append(face(own ? { name, color: '#0e8fa3' } : personNamed(name), 'chat-photo'), words);
    this.chat.append(line);
    while (this.chat.childElementCount > MOST_MESSAGES) this.chat.firstElementChild.remove();
  }

  /** Holding someone else's message opens report and block. */
  listenForHold() {
    let timer;
    const stop = () => clearTimeout(timer);
    this.chat.addEventListener('pointerdown', (event) => {
      const line = event.target.closest('.chat-line');
      if (!line || 'own' in line.dataset) return;
      timer = setTimeout(() => {
        vibrate('hit');
        this.messageMenu(line);
      }, HOLD_MS);
    });
    for (const type of ['pointerup', 'pointercancel', 'pointerleave']) this.chat.addEventListener(type, stop);
    this.chat.addEventListener('pointermove', (event) => { if (Math.abs(event.movementX) + Math.abs(event.movementY) > 6) stop(); });
    this.chat.addEventListener('contextmenu', (event) => event.preventDefault());
  }

  messageMenu(line) {
    const { name } = line.dataset;
    const block = () => {
      social.block(name);
      for (const other of [...this.chat.children]) if (other.dataset.name === name) other.remove();
      toast(`You won't see messages from ${name}`);
    };
    showSheet({
      title: name,
      text: line.dataset.text,
      actions: [
        { label: 'Report message', run: () => { line.remove(); toast('Message hidden. Preview: no report was sent'); } },
        { label: `Block ${name}`, danger: true, run: block },
        { label: 'Cancel', quiet: true },
      ],
    });
  }
}
