import { PREVIEW_INBOX } from './previewInbox.js';
import { personById } from '../social/people.js';
import { social } from '../feed/social.js';
import { cleanMessage } from '../feed/Composer.js';

const KEY = 'morphpad.inbox';
const REPLY_MS = 2600;

/**
 * Notifications and private chats. The rules live here, not in the screens:
 * two people can write only while both follow each other and neither is
 * blocked. The server will enforce the same rule.
 */
export class Inbox extends EventTarget {
  constructor({ data = PREVIEW_INBOX, people = personById, friends = social, storage = globalThis.localStorage, later = (run, delay) => setTimeout(run, delay) } = {}) {
    super();
    Object.assign(this, { data, people, friends, storage, later });
    this.openChat = null;
    let saved = {};
    try {
      saved = JSON.parse(storage.getItem(KEY)) ?? {};
    } catch {
      // Nothing saved, or storage is blocked: start fresh.
    }
    const list = (value) => (Array.isArray(value) ? value : []);
    this.read = new Set(list(saved.read));
    this.answers = new Map(list(saved.answers).filter((entry) => Array.isArray(entry) && entry.length === 2));
    this.chats = new Map(data.chats.map((chat) => [chat.person, { ...chat, messages: chat.messages.map(([from, text]) => ({ from, text })) }]));
    for (const entry of list(saved.chats)) {
      if (!this.people(entry?.person)) continue;
      const extra = list(entry.extra).filter((line) => typeof line?.text === 'string' && ['me', 'them'].includes(line.from));
      const chat = this.chatWith(entry.person);
      chat.extra = extra;
      chat.messages.push(...extra);
      chat.unread = Number.isInteger(entry.unread) ? entry.unread : 0;
      if (extra.length) chat.when = 'Earlier';
    }
  }

  save() {
    const chats = [...this.chats.values()].map(({ person, unread, extra = [] }) => ({ person, unread, extra: extra.slice(-100) }));
    try {
      this.storage.setItem(KEY, JSON.stringify({ read: [...this.read], answers: [...this.answers], chats }));
    } catch {
      // Still holds until the app closes.
    }
    this.dispatchEvent(new Event('change'));
  }

  // ---- people

  /** Both follow each other, and this person is not blocked. */
  canMessage(id) {
    const person = this.people(id);
    return Boolean(person?.followsYou) && this.friends.isFollowing(id) && !this.friends.isBlocked(person.name);
  }

  friendsList(everyone) {
    return everyone.filter(({ id }) => this.canMessage(id));
  }

  // ---- notifications

  items(section) {
    return section.items.filter(({ person }) => !person || !this.friends.isBlocked(this.people(person).name));
  }

  unreadIn(section) {
    return this.items(section).filter(({ id }) => !this.read.has(id)).length;
  }

  openSection(id) {
    const section = this.data.sections.find((candidate) => candidate.id === id);
    for (const item of section.items) this.read.add(item.id);
    this.save();
    return section;
  }

  answer(itemId, yes) {
    this.answers.set(itemId, yes ? 'yes' : 'no');
    this.save();
  }

  // ---- chats

  /** The chat with someone, started now if there is none yet. */
  chatWith(id) {
    if (!this.chats.has(id)) this.chats.set(id, { person: id, unread: 0, when: '', messages: [], replies: ['hey!', 'sounds good', 'talk later'] });
    return this.chats.get(id);
  }

  /** Newest first; blocked people and empty chats are left out. */
  conversations() {
    return [...this.chats.values()]
      .filter(({ person, messages }) => messages.length > 0 && !this.friends.isBlocked(this.people(person).name))
      .sort((a, b) => (b.changed ?? 0) - (a.changed ?? 0));
  }

  open(id) {
    this.openChat = id;
    const chat = this.chatWith(id);
    if (chat.unread) {
      chat.unread = 0;
      this.save();
    }
    return chat;
  }

  close() {
    this.openChat = null;
  }

  add(id, from, text) {
    const chat = this.chatWith(id);
    const line = { from, text };
    chat.messages.push(line);
    (chat.extra ??= []).push(line);
    chat.when = 'now';
    this.order = (this.order ?? 0) + 1;
    chat.changed = this.order;
    if (from === 'them' && this.openChat !== id) chat.unread += 1;
    this.save();
  }

  /** @returns {boolean} whether the message was sent */
  send(id, text) {
    const message = cleanMessage(text);
    if (!message || !this.canMessage(id)) return false;
    this.add(id, 'me', message);
    const chat = this.chatWith(id);
    chat.answered = (chat.answered ?? -1) + 1;
    const reply = chat.replies[chat.answered % chat.replies.length];
    this.later(() => { if (this.canMessage(id)) this.add(id, 'them', reply); }, REPLY_MS);
    return true;
  }

  get unread() {
    const chats = this.conversations().reduce((sum, chat) => sum + chat.unread, 0);
    return chats + this.data.sections.reduce((sum, section) => sum + this.unreadIn(section), 0);
  }
}
