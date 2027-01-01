import { GameRunner } from '../engine/GameRunner.js';
import { GAMES } from '../games/index.js';
import { settingsForm } from './settingsForm.js';
import { TAB_ICONS } from './icons.js';
import { Feed } from '../feed/Feed.js';
import { PREVIEW_ROOMS } from '../feed/previewRooms.js';
import { social } from '../feed/social.js';

const TABS = [
  { id: 'home', label: 'Home' },
  { id: 'games', label: 'Games' },
  { id: 'live', label: 'Go Live' },
  { id: 'following', label: 'Following' },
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
    root.innerHTML = `<main class="screen"></main><nav class="tabs" aria-label="Main">${TABS.map((tab) => `
      <button data-tab="${tab.id}">${TAB_ICONS[tab.id]}<span>${tab.label}</span></button>`).join('')}</nav>`;
    this.screen = root.querySelector('.screen');
    root.addEventListener('click', (event) => {
      const target = event.target.closest('[data-tab], [data-play], [data-unfollow], [data-unblock]');
      if (!target) return;
      if (target.dataset.tab) this.open(target.dataset.tab);
      else if (target.dataset.play) this.play(target.dataset.play);
      else if (target.dataset.unfollow) {
        social.toggleFollow(target.dataset.unfollow);
        this.following();
      } else {
        social.unblock(target.dataset.unblock);
        this.profile();
      }
    });
    this.open('home');
  }

  open(tab) {
    if (tab === 'home' && this.feed.running) return;
    if (this.tab === 'home') this.feed.stop();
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
    this.screen.innerHTML = `<h1 class="title">Games</h1><div class="game-list">${GAMES.map((game) => `
      <button class="game-card" data-play="${game.id}">${game.cover}
        <span class="game-card-text"><strong>${game.name}</strong><span>${game.description}</span></span>
      </button>`).join('')}</div>`;
  }

  live() {
    this.screen.innerHTML = message('Going live comes later', 'You will start a room here and choose who joins your game.');
  }

  following() {
    const rooms = PREVIEW_ROOMS.filter((room) => social.isFollowing(room.id));
    if (rooms.length === 0) {
      this.screen.innerHTML = message('You follow nobody yet', 'Tap Follow in a room and the host appears here.');
      return;
    }
    this.screen.innerHTML = `<h1 class="title">Following</h1>
      <p class="note">These are preview hosts, saved on this phone only.</p><div class="follow-list">${rooms.map((room) => `
      <div class="follow-row"><span class="room-face" style="background:${room.color}">${room.host.split(' ').map((word) => word[0]).join('')}</span>
        <span><b>${room.host}</b><small>${room.game}</small></span>
        <button class="button button-quiet" data-unfollow="${room.id}">Unfollow</button></div>`).join('')}</div>`;
  }

  profile() {
    this.screen.innerHTML = `<h1 class="title">Profile</h1>
      <p class="note">Accounts come in a later version. These settings are saved on this phone.</p>
      <h2 class="subtitle">Controls</h2><div class="panel"></div>
      ${social.blocked.size ? `<h2 class="subtitle">Blocked people</h2><div class="follow-list">${[...social.blocked].map((name) => `
        <div class="follow-row"><span><b>${name}</b></span><button class="button button-quiet" data-unblock="${name}">Unblock</button></div>`).join('')}</div>` : ''}
      <p class="version">MorphPad ${__APP_VERSION__}</p>`;
    this.screen.querySelector('.panel').append(settingsForm());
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
    else if (this.feed.back()) return true;
    else if (this.tab !== 'home') this.open('home');
    else return false;
    return true;
  }
}
