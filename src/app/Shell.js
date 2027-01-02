import { GameRunner } from '../engine/GameRunner.js';
import { GAMES } from '../games/index.js';
import { settingsForm } from './settingsForm.js';
import { TAB_ICONS } from './icons.js';
import { Feed } from '../feed/Feed.js';
import { Inbox } from '../inbox/Inbox.js';
import { InboxScreen } from '../inbox/InboxScreen.js';
import { social } from '../feed/social.js';
import { toast } from '../feed/Sheet.js';
import { physicalPad } from '../gamepad/PhysicalPad.js';
import { PadMenu } from '../gamepad/PadMenu.js';
import { padHelp } from './padHelp.js';

const TABS = [
  { id: 'home', label: 'Home' },
  { id: 'games', label: 'Games' },
  { id: 'live', label: 'Go Live' },
  { id: 'inbox', label: 'Inbox' },
  { id: 'profile', label: 'Profile' },
];

const message = (title, text, button = '') => `
  <div class="empty"><h1>${title}</h1><p>${text}</p>${button}</div>`;

/** The app around the games: five tabs, and one game at a time on top. */
export class Shell {
  constructor(root) {
    this.root = root;
    this.tab = 'home';
    this.runner = null;
    this.feed = new Feed();
    this.inboxData = new Inbox();
    this.inboxScreen = new InboxScreen(this.inboxData, { onChatting: (on) => root.classList.toggle('is-chatting', on) });
    root.innerHTML = `<main class="screen"></main><nav class="tabs" aria-label="Main">${TABS.map((tab) => `
      <button data-tab="${tab.id}">${TAB_ICONS[tab.id]}<span>${tab.label}</span></button>`).join('')}</nav>`;
    this.screen = root.querySelector('.screen');
    root.addEventListener('click', (event) => {
      const target = event.target.closest('button[data-tab], [data-play], [data-unblock]');
      if (!target) return;
      if (target.dataset.tab) this.open(target.dataset.tab);
      else if (target.dataset.play) this.play(target.dataset.play);
      else {
        social.unblock(target.dataset.unblock);
        this.profile();
        this.countInbox();
      }
    });
    this.inboxData.addEventListener('change', () => this.countInbox());
    this.countInbox();
    this.open('home');
    this.followPad();
  }

  /** A Bluetooth or USB gamepad plays the games and moves through the app. */
  followPad() {
    const menu = new PadMenu({
      back: () => this.back(),
      tab: (step) => {
        const index = TABS.findIndex(({ id }) => id === this.tab) + step;
        if (TABS[index] && !this.root.classList.contains('is-chatting')) this.open(TABS[index].id);
      },
      room: (step) => { if (this.tab === 'home') this.feed.step(step); },
    });
    physicalPad.isPlaying = () => Boolean(this.runner?.playing);
    physicalPad.addEventListener('system', ({ key }) => this.runner?.system(key));
    let name = null;
    physicalPad.addEventListener('change', () => {
      if (physicalPad.connected) toast(`${physicalPad.name} connected`);
      else {
        menu.clear();
        toast(`${name} disconnected`);
      }
      name = physicalPad.name ?? name;
    });
    physicalPad.start((pad) => menu.update(pad), () => menu.clear());
  }

  /** The red number on the Inbox tab. */
  countInbox() {
    const button = this.root.querySelector('.tabs [data-tab=inbox]');
    button.querySelector('.tab-count')?.remove();
    const { unread } = this.inboxData;
    button.setAttribute('aria-label', unread ? `Inbox, ${unread} unread` : 'Inbox');
    if (unread) button.insertAdjacentHTML('beforeend', `<span class="tab-count">${unread > 99 ? '99+' : unread}</span>`);
  }

  open(tab) {
    if (tab === 'home' && this.feed.running) return;
    if (this.tab === 'home') this.feed.stop();
    if (this.tab === 'inbox') this.inboxScreen.stop();
    this.help?.stop();
    this.tab = tab;
    for (const button of this.root.querySelectorAll('.tabs [data-tab]')) {
      if (button.dataset.tab === tab) button.setAttribute('aria-current', 'page');
      else button.removeAttribute('aria-current');
    }
    this.screen.dataset.tab = tab;
    this[tab]();
    this.screen.scrollTop = 0;
  }

  home() {
    this.feed.start(this.screen);
  }

  games() {
    const card = (game) => `
      <button class="game-card" data-play="${game.id}">${game.cover}
        <span class="game-card-text">${game.controlTest ? '<span class="test-chip">Control test</span>' : ''}${game.firstLook ? '<span class="look-chip">First look</span>' : ''}<strong>${game.name}</strong><span>${game.description}</span></span>
      </button>`;
    const real = GAMES.filter((game) => !game.controlTest);
    const tests = GAMES.filter((game) => game.controlTest);
    this.screen.innerHTML = `<h1 class="title">Games</h1>
      ${real.length ? `<div class="game-list">${real.map(card).join('')}</div>` : '<p class="note">The first games are still being made.</p>'}
      <h2 class="subtitle">Control tests</h2><p class="note test-note">Not games: they are for trying the buttons.</p>
      <div class="game-list">${tests.map(card).join('')}</div>`;
  }

  live() {
    this.screen.innerHTML = message('Going live comes later', 'You will start a room here and choose who joins your game.');
  }

  inbox() {
    this.inboxScreen.start(this.screen);
  }

  profile() {
    this.screen.innerHTML = `<h1 class="title">Profile</h1>
      <p class="note">Accounts come in a later version. These settings are saved on this phone.</p>
      <h2 class="subtitle">Bluetooth or USB controller</h2><div class="panel pad-status"></div>
      <h2 class="subtitle">Controls</h2><div class="panel control-settings"></div>
      ${social.blocked.size ? `<h2 class="subtitle">Blocked people</h2><div class="follow-list">${[...social.blocked].map((name) => `
        <div class="follow-row"><span><b>${name}</b></span><button class="button button-quiet" data-unblock="${name}">Unblock</button></div>`).join('')}</div>` : ''}
      <p class="version">MorphPad ${__APP_VERSION__}</p>`;
    this.screen.querySelector('.control-settings').append(settingsForm());
    this.help = padHelp(this.screen.querySelector('.pad-status'));
  }

  play(id) {
    const game = GAMES.find((candidate) => candidate.id === id);
    if (!game || this.runner) return;
    this.feed.release();
    this.runner = new GameRunner(game, { onExit: () => {
      this.runner = null;
      if (this.tab === 'home') this.feed.start(this.screen);
    } });
    this.runner.start(document.body);
  }

  /** @returns {boolean} false when there is nothing left to go back to */
  back() {
    if (this.runner) this.runner.back();
    else if (this.tab === 'home' && this.feed.back()) return true;
    else if (this.tab === 'inbox' && this.inboxScreen.back()) return true;
    else if (this.tab !== 'home') this.open('home');
    else return false;
    return true;
  }
}
