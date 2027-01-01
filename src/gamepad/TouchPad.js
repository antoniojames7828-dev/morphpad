import './gamepad.css';
import { ICONS } from './icons.js';
import { PlayersHud } from './PlayersHud.js';
import { Minimap } from './Minimap.js';
import { formatCount } from './count.js';

export const el = (className, html = '') => {
  const node = document.createElement('div');
  node.className = className;
  node.innerHTML = html;
  return node;
};

/**
 * What every on-screen controller shares: its buttons, touch handling, pause
 * button, live badge, map and the players. Each kind of game extends it.
 *
 *   const pad = new SomePad({ onMenu });
 *   parent.append(pad.element); pad.resize();
 *   each frame:  const input = pad.read();  pad.show({ ... });
 */
export class TouchPad {
  constructor({ buttons, router, onMenu, haptics = () => {}, maxPlayers, mapRange }) {
    this.router = router;
    this.haptics = haptics;
    this.shown = {};
    this.frameNumber = 0;
    this.buttonElements = new Map();
    this.element = el('gamepad');
    for (const button of buttons) this.element.append(this.buildButton(button));

    this.players = new PlayersHud({ most: maxPlayers });
    this.minimap = new Minimap({ range: mapRange });
    this.signal = el('gp-signal');
    this.badge = el('gp-badge');
    this.menuButton = document.createElement('button');
    this.menuButton.className = 'gp-menu';
    this.menuButton.dataset.ui = '';
    this.menuButton.setAttribute('aria-label', 'Pause');
    this.menuButton.innerHTML = ICONS.menu;
    this.menuButton.addEventListener('click', () => onMenu?.());
    this.element.append(this.players.element, this.minimap.canvas, this.signal, this.badge, this.menuButton);
    this.listen();
  }

  buildButton(button) {
    const node = el(`gp-button${button.tone ? ` gp-${button.tone}` : ''}`, ICONS[button.icon]);
    node.dataset.control = button.id;
    node.setAttribute('role', 'button');
    node.setAttribute('aria-label', button.label);
    node.style.setProperty(`--${button.side}`, button.x);
    node.style.setProperty('--bottom', button.y);
    node.style.setProperty('--size', button.size);
    node.classList.add(`gp-on-${button.side}`);
    if (button.caption) node.append(el('gp-caption', button.caption));
    this.buttonElements.set(button.id, node);
    return node;
  }

  listen() {
    const root = this.element;
    this.abort = new AbortController();
    const options = { signal: this.abort.signal, passive: false };
    const isOrdinaryButton = (event) => event.target.closest?.('[data-ui]');

    // Stops scrolling, zooming, text selection and long-press menus from
    // stealing a finger halfway through a game.
    for (const type of ['touchstart', 'touchmove', 'contextmenu']) {
      root.addEventListener(type, (event) => { if (!isOrdinaryButton(event)) event.preventDefault(); }, options);
    }

    root.addEventListener('pointerdown', (event) => {
      if (isOrdinaryButton(event)) return;
      const control = event.target.closest('[data-control]')?.dataset.control;
      if (!control || !this.router.down(event.pointerId, control, event.clientX, event.clientY)) return;
      // Keeps this finger on its control even when it slides over another one.
      root.setPointerCapture?.(event.pointerId);
      this.touched(control, event);
      this.paintTouches();
    }, options);

    root.addEventListener('pointermove', (event) => {
      // Fast phones bundle several movements into one event; the last is enough.
      if (this.router.move(event.pointerId, event.clientX, event.clientY)) {
        this.haptics('tap');
        this.paintTouches();
      }
    }, options);

    for (const type of ['pointerup', 'pointercancel']) {
      root.addEventListener(type, (event) => {
        this.router.up(event.pointerId);
        this.paintTouches();
      }, options);
    }
  }

  /** A finger has just landed on a control. */
  touched() {
    this.haptics('tap');
  }

  paintTouches() {
    for (const [id, node] of this.buttonElements) node.classList.toggle('is-down', this.router.isHeld(id));
  }

  read() {
    return this.router.takeFrame();
  }

  releaseAll() {
    this.router.releaseAll();
    this.paintTouches();
  }

  resize() {
    this.minimap.resize();
  }

  /** Updates the display. Only touches the page when a value has changed. */
  show(hud) {
    this.frameNumber += 1;
    this.set('signal', hud.signal ?? '', (value) => { this.signal.textContent = value; });
    this.set('viewers', hud.viewers ?? null, (value) => {
      this.badge.innerHTML = value === null ? 'NOT LIVE' : `<i></i>${formatCount(value)} LIVE`;
      this.badge.classList.toggle('is-live', value !== null);
    });
    this.set('active', (hud.active ?? []).join(), () => {
      for (const [id, node] of this.buttonElements) node.classList.toggle('is-active', hud.active?.includes(id) ?? false);
    });
    // The map looks the same at half rate and costs half as much.
    if (hud.map && this.frameNumber % 2 === 0) this.minimap.draw(hud.map);
  }

  set(key, value, apply) {
    if (this.shown[key] === value) return;
    this.shown[key] = value;
    apply(value);
  }

  destroy() {
    this.abort.abort();
    this.releaseAll();
    this.element.remove();
  }
}
