import { GameRunner } from '../engine/GameRunner.js';
import { GAMES } from '../games/index.js';
import { settingsForm } from './settingsForm.js';
import { TAB_ICONS } from './icons.js';
import { LOGO } from './logo.js';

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
    root.innerHTML = `<main class="screen"></main><nav class="tabs" aria-label="Main">${TABS.map((tab) => `
      <button data-tab="${tab.id}">${TAB_ICONS[tab.id]}<span>${tab.label}</span></button>`).join('')}</nav>`;
    this.screen = root.querySelector('.screen');
    root.addEventListener('click', (event) => {
      const target = event.target.closest('[data-tab], [data-play]');
      if (!target) return;
      if (target.dataset.tab) this.open(target.dataset.tab);
      else this.play(target.dataset.play);
    });
    this.open('home');
  }

  open(tab) {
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
    this.screen.innerHTML = `<div class="brand">${LOGO}<span><b>Morph</b>Pad</span></div>${message(
      'Nobody is live yet',
      'Live rooms will fill this screen once accounts and going live are built. Until then, try the controls.',
      '<button class="button" data-play="controller-test">Open controller test</button>',
    )}`;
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
    this.screen.innerHTML = message('You follow nobody yet', 'People you follow will appear here once accounts are built.');
  }

  profile() {
    this.screen.innerHTML = `<h1 class="title">Profile</h1>
      <p class="note">Accounts come in a later version. These settings are saved on this phone.</p>
      <h2 class="subtitle">Controls</h2><div class="panel"></div>
      <p class="version">MorphPad ${__APP_VERSION__}</p>`;
    this.screen.querySelector('.panel').append(settingsForm());
  }

  play(id) {
    const game = GAMES.find((candidate) => candidate.id === id);
    if (!game || this.runner) return;
    this.runner = new GameRunner(game, { onExit: () => { this.runner = null; } });
    this.runner.start(document.body);
  }

  /** @returns {boolean} false when there is nothing left to go back to */
  back() {
    if (this.runner) this.runner.back();
    else if (this.tab !== 'home') this.open('home');
    else return false;
    return true;
  }
}
