import './inbox.css';
import { PEOPLE, personById } from '../social/people.js';
import { face } from '../social/face.js';
import { social } from '../feed/social.js';
import { LONGEST_MESSAGE } from '../feed/Composer.js';
import { FEED_ICONS } from '../feed/icons.js';
import { showSheet, closeSheet, toast } from '../feed/Sheet.js';
import { INBOX_ICONS } from './icons.js';

const make = (tag, className = '', text = '') => {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
};
const button = (className, label, run) => {
  const node = make('button', className, label);
  node.addEventListener('click', run);
  return node;
};
const iconButton = (className, icon, label, run) => {
  const node = button(className, '', run);
  node.innerHTML = icon;
  node.setAttribute('aria-label', label);
  return node;
};
const badge = (count) => make('span', 'count', count > 99 ? '99+' : String(count));

/** The Inbox tab: notifications on top, private chats below, and the chat screen. */
export class InboxScreen {
  constructor(inbox, { onChatting }) {
    this.inbox = inbox;
    this.onChatting = onChatting;
    this.element = make('div', 'inbox');
    this.view = { name: 'main' };
    inbox.addEventListener('change', () => this.changed());
  }

  start(parent) {
    parent.replaceChildren(this.element);
    this.running = true;
    this.show({ name: 'main' });
  }

  stop() {
    this.running = false;
    closeSheet();
    this.inbox.close();
    this.onChatting(false);
  }

  /** @returns {boolean} whether there was something to go back from */
  back() {
    if (closeSheet()) return true;
    if (this.view.name === 'main') return false;
    this.show({ name: 'main' });
    return true;
  }

  show(view) {
    this.view = view;
    if (view.name !== 'chat') this.inbox.close();
    this.onChatting(view.name === 'chat');
    this.element.replaceChildren();
    this[view.name](view.id);
    this.element.scrollTop = 0;
  }

  /** Something arrived or was read: redraw what is on screen, but keep the typing bar. */
  changed() {
    if (!this.running || this.drawing) return;
    if (this.view.name === 'chat') this.drawMessages();
    else if (this.view.name === 'main') this.show(this.view);
  }

  header(title, { back = false } = {}) {
    const bar = make('header', 'inbox-bar');
    if (back) bar.append(iconButton('bar-button', INBOX_ICONS.back, 'Back', () => this.back()));
    bar.append(make('h1', '', title), make('span', 'preview-chip', 'Preview'));
    return bar;
  }

  // ---- first screen

  main() {
    const { inbox } = this;
    const friends = make('div', 'friends');
    for (const person of inbox.friendsList(PEOPLE)) {
      const friend = button('friend', '', () => this.show({ name: 'chat', id: person.id }));
      friend.append(face(person), make('span', '', person.name.split(' ')[0]));
      friend.setAttribute('aria-label', `Message ${person.name}`);
      friends.append(friend);
    }
    const list = make('div', 'inbox-list');
    for (const section of inbox.data.sections) {
      const items = inbox.items(section);
      const [latest] = items;
      const from = latest?.person ? `${personById(latest.person).name} ` : '';
      const row = this.row({ title: section.title, text: latest ? from + latest.text : 'Nothing new', when: latest?.when, unread: inbox.unreadIn(section) });
      row.classList.add('is-notification');
      const mark = make('span', 'row-icon');
      mark.innerHTML = INBOX_ICONS[section.icon];
      mark.style.background = section.color;
      row.prepend(mark);
      row.addEventListener('click', () => this.show({ name: 'section', id: section.id }));
      list.append(row);
    }
    list.append(make('h2', 'inbox-heading', 'Messages'));
    const chats = inbox.conversations();
    for (const chat of chats) {
      const person = personById(chat.person);
      const last = chat.messages.at(-1);
      const row = this.row({ title: person.name, text: `${last.from === 'me' ? 'You: ' : ''}${last.text}`, when: chat.when, unread: chat.unread });
      row.prepend(face(person, 'row-face'));
      row.addEventListener('click', () => this.show({ name: 'chat', id: chat.person }));
      list.append(row);
    }
    if (chats.length === 0) list.append(make('p', 'inbox-note', 'No messages yet. Tap a friend above to say hello.'));
    this.element.append(this.header('Inbox'));
    if (friends.childElementCount) this.element.append(friends);
    this.element.append(list);
  }

  row({ title, text, when = '', unread }) {
    const row = make('button', `inbox-row${unread ? ' is-unread' : ''}`);
    const words = make('span', 'row-words');
    words.append(make('b', '', title), make('span', 'row-text', text));
    row.append(words, make('small', '', when));
    if (unread) row.append(badge(unread));
    return row;
  }

  // ---- notifications

  section(id) {
    this.drawing = true;
    const section = this.inbox.openSection(id);
    this.drawing = false;
    const list = make('div', 'inbox-list');
    for (const item of this.inbox.items(section)) list.append(this.notice(section, item));
    if (!list.childElementCount) list.append(make('p', 'inbox-note', 'Nothing here yet.'));
    this.element.append(this.header(section.title, { back: true }), list);
  }

  notice(section, item) {
    const row = make('div', 'inbox-row notice');
    const words = make('span', 'row-words');
    if (!item.person) {
      const mark = make('span', 'row-icon');
      mark.innerHTML = INBOX_ICONS[section.icon];
      mark.style.background = section.color;
      words.append(make('span', 'notice-text', item.text), make('small', '', item.when));
      row.append(mark, words);
      return row;
    }
    const person = personById(item.person);
    const line = make('span', 'notice-text');
    line.append(make('b', '', person.name), ` ${item.text}`);
    words.append(line, make('small', '', item.when));
    row.append(face(person, 'row-face'), words);
    const actions = make('span', 'notice-actions');
    if (section.id === 'followers') this.followActions(actions, person);
    if (item.ask) this.askActions(actions, item, person);
    if (actions.childElementCount) row.append(actions);
    return row;
  }

  followActions(actions, person) {
    const draw = () => {
      actions.replaceChildren(this.inbox.canMessage(person.id)
        ? button('small-button', 'Message', () => this.show({ name: 'chat', id: person.id }))
        : button('small-button is-main', 'Follow back', () => {
          social.toggleFollow(person.id);
          toast(`You and ${person.name} follow each other. You can chat now`);
          draw();
        }));
    };
    draw();
  }

  askActions(actions, item, person) {
    const invite = item.ask === 'invite';
    const draw = () => {
      const given = this.inbox.answers.get(item.id);
      if (given) {
        actions.replaceChildren(make('span', 'notice-answer', given === 'yes' ? (invite ? 'Joined' : 'Accepted') : 'Declined'));
        return;
      }
      actions.replaceChildren(
        button('small-button is-main', invite ? 'Join' : 'Accept', () => {
          this.inbox.answer(item.id, true);
          toast(invite ? "In a real room the game would open now. Preview stops here" : `${person.name} can join your game`);
          draw();
        }),
        button('small-button', 'Decline', () => { this.inbox.answer(item.id, false); draw(); }),
      );
    };
    draw();
  }

  // ---- one chat

  chat(id) {
    const person = personById(id);
    this.drawing = true;
    this.inbox.open(id);
    this.drawing = false;
    const bar = make('header', 'inbox-bar chat-bar');
    const who = make('span', 'chat-who');
    who.append(make('b', '', person.name), make('small', '', 'Preview chat'));
    bar.append(
      iconButton('bar-button', INBOX_ICONS.back, 'Back', () => this.back()),
      face(person, 'chat-face'),
      who,
      iconButton('bar-button', INBOX_ICONS.more, `More about ${person.name}`, () => this.menu(person)),
    );
    this.messages = make('div', 'chat-messages');
    this.messages.setAttribute('role', 'log');
    this.messages.setAttribute('aria-label', `Chat with ${person.name}`);
    this.foot = make('div', 'chat-foot');
    this.element.append(bar, this.messages, this.foot);
    this.drawMessages();
    this.drawFoot(person);
  }

  drawMessages() {
    const { messages } = this.inbox.chatWith(this.view.id);
    this.messages.replaceChildren(...messages.map(({ from, text }) => make('p', `bubble is-${from}`, text)));
    this.messages.scrollTop = this.messages.scrollHeight;
  }

  /** The typing bar, or why writing is not possible. */
  drawFoot(person) {
    if (!this.inbox.canMessage(person.id)) {
      const note = make('p', 'chat-locked', 'You can write to each other once you both follow each other.');
      this.foot.replaceChildren(note);
      if (!social.isFollowing(person.id)) {
        this.foot.append(button('button', `Follow ${person.name}`, () => { social.toggleFollow(person.id); this.drawFoot(person); }));
      }
      return;
    }
    const form = make('form', 'composer-bar');
    const input = make('input');
    Object.assign(input, { type: 'text', maxLength: LONGEST_MESSAGE, placeholder: 'Message', enterKeyHint: 'send', autocomplete: 'off' });
    input.setAttribute('aria-label', `Message to ${person.name}`);
    input.addEventListener('focus', () => setTimeout(() => { this.messages.scrollTop = this.messages.scrollHeight; }, 350));
    const send = iconButton('', FEED_ICONS.send, 'Send', () => {});
    // Keeps the keyboard open between messages.
    send.addEventListener('pointerdown', (event) => event.preventDefault());
    form.append(input, send);
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      if (this.inbox.send(person.id, input.value)) input.value = '';
    });
    this.foot.replaceChildren(form);
  }

  menu(person) {
    const following = social.isFollowing(person.id);
    showSheet({
      title: person.name,
      actions: [
        ...(following ? [{ label: 'Unfollow', quiet: true, run: () => { social.toggleFollow(person.id); this.drawFoot(person); } }] : []),
        { label: 'Report', quiet: true, run: () => this.report(person) },
        { label: `Block ${person.name}`, danger: true, run: () => this.block(person) },
        { label: 'Cancel', quiet: true },
      ],
    });
  }

  report(person) {
    const done = () => toast('Thank you. Preview: no report was sent');
    showSheet({
      title: `Why are you reporting ${person.name}?`,
      actions: [...['Rude or threatening', 'Spam or a scam', 'Something else'].map((label) => ({ label, quiet: true, run: done })), { label: 'Cancel' }],
    });
  }

  block(person) {
    social.block(person.name);
    // Their unread messages no longer count.
    this.inbox.save();
    toast(`${person.name} is blocked. You can undo this in Profile`);
    this.show({ name: 'main' });
  }
}
