import './gamepad.css';
import { PAD_BUTTONS, SCHEMES } from './layout.js';
import { PadRouter } from './PadRouter.js';
import { physicalPad } from './PhysicalPad.js';
import { GameBar } from './GameBar.js';
import { PlayersHud } from './PlayersHud.js';
import { Minimap } from './Minimap.js';

export const el = (className, html = '') => {
  const node = document.createElement('div');
  node.className = className;
  node.innerHTML = html;
  return node;
};

const LETTERS = { lb: 'LB', rb: 'RB', a: 'A', b: 'B', x: 'X', y: 'Y' };

/** How far the left stick's knob travels, and how far that reaches from its centre, as parts of the ring's width. */
const STICK_TRAVEL = 0.34;
const STICK_REACH = STICK_TRAVEL + 0.26 + 0.05;

const STILL = { move: { x: 0, y: 0, sprint: false }, steer: 0, turn: { x: 0, y: 0 }, look: { x: 0, y: 0 }, amount: {} };

/**
 * The MorphPad controller on screen: LB, RB, two sticks, d-pad, A B X Y, the
 * bar along the top, the players and the map. Each kind of game extends it
 * with its own display and says what the buttons do (see SCHEMES).
 *
 *   const pad = new SomePad({ session, onMenu });
 *   parent.append(pad.element); pad.resize();
 *   each frame:  const input = pad.read(seconds);  pad.show({ ... });
 */
export class TouchPad {
  constructor({ scheme, session, onMenu, haptics = () => {}, maxPlayers, mapRange, aimButtons, slides, physical = physicalPad }) {
    this.scheme = scheme;
    this.physical = physical;
    this.router = new PadRouter({ aimButtons, slides });
    this.haptics = haptics;
    this.shown = {};
    this.frameNumber = 0;
    this.buttonElements = new Map();
    this.element = el('gamepad');

    const words = SCHEMES[scheme];
    // The lower left is for the left stick: it appears wherever the thumb lands.
    this.stickZone = el('gp-zone gp-zone-stick');
    this.stickZone.dataset.control = 'stick';
    this.sticks = {
      stick: this.buildStick('stick', 'gp-stick-left', words.leftStick),
      turn: this.buildStick('turn', 'gp-stick-right', words.rightStick),
    };
    this.sticks.turn.element.dataset.control = 'turn';
    this.element.append(this.stickZone, this.sticks.stick.element, this.sticks.turn.element);
    for (const button of PAD_BUTTONS) this.element.append(this.buildButton(button, ...words[button.key]));

    this.players = new PlayersHud({ most: maxPlayers });
    this.minimap = new Minimap({ range: mapRange });
    this.bar = new GameBar({ session, onMenu, haptics });
    this.element.append(this.players.element, this.minimap.canvas, this.bar.element);
    this.listen();
    physical.addEventListener('change', () => this.switchPad(), { signal: this.abort.signal });
    this.switchPad();
  }

  /** Hides the touch buttons while a real gamepad is connected, and brings them back after. */
  switchPad() {
    this.releaseAll();
    this.element.classList.toggle('is-physical', this.physical.connected);
    this.bar.padMark.hidden = !this.physical.connected;
    // Hidden buttons have no size, so measure them again when they return.
    if (this.element.isConnected) this.resize();
  }

  buildStick(name, className, word) {
    const element = el(`gp-stick ${className}`, `<div class="gp-stick-note">${word}</div><div class="gp-stick-ring"><i></i><i></i><i></i><i></i></div><div class="gp-stick-knob"></div>`);
    return { name, element, knob: element.querySelector('.gp-stick-knob'), note: element.querySelector('.gp-stick-note'), word };
  }

  buildButton({ key, side, x, y, width, height }, action, word) {
    const node = el(`gp-button gp-on-${side} gp-key-${key}`);
    const top = el('gp-letter', LETTERS[key] ?? '');
    node.append(top, el('gp-word', word));
    node.dataset.control = action;
    node.dataset.key = key;
    node.setAttribute('role', 'button');
    node.setAttribute('aria-label', `${LETTERS[key] ?? `D-pad ${key}`}: ${word}`);
    for (const [name, value] of Object.entries({ [side]: x, bottom: y, width, height })) node.style.setProperty(`--${name}`, value);
    this.buttonElements.set(action, node);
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
      const slid = this.router.move(event.pointerId, event.clientX, event.clientY);
      if (slid === 'added') this.haptics('tap');
      if (slid) this.paintTouches();
    }, options);

    for (const type of ['pointerup', 'pointercancel']) {
      root.addEventListener(type, (event) => {
        this.router.up(event.pointerId);
        this.paintTouches();
      }, options);
    }
  }

  /** A finger has just landed on a control. */
  touched(control, event) {
    // Playing on puts away the card under the bar.
    this.bar.close();
    if (control === 'stick') {
      const zone = this.element.getBoundingClientRect();
      const { style } = this.sticks.stick.element;
      style.left = `${event.clientX - zone.left}px`;
      // However high the thumb lands, the ring and its knob stay clear of LB.
      style.top = `${Math.max(this.stickTop(zone), event.clientY - zone.top)}px`;
    } else if (control !== 'turn' && control !== 'look') {
      this.haptics(control === 'fire' ? 'shot' : 'tap');
    }
  }

  /** The highest place for the left stick's centre: even pushed all the way up it stays under LB. */
  stickTop(zone) {
    const above = this.buttonElements.get('lb') ?? this.element.querySelector('.gp-key-lb');
    return above.getBoundingClientRect().bottom - zone.top + this.sticks.stick.element.offsetHeight * STICK_REACH;
  }

  paintTouches() {
    for (const [id, node] of this.buttonElements) node.classList.toggle('is-down', this.router.isHeld(id));
    for (const { name, element, knob, note, word } of Object.values(this.sticks)) {
      const down = this.router.fingerOn(name) !== null;
      element.classList.toggle('is-down', down);
      if (down) continue;
      element.style.left = '';
      element.style.top = '';
      knob.style.transform = '';
      note.textContent = word;
    }
  }

  /** The player's input since the last call. Call once per frame. */
  read(seconds = 0) {
    if (this.physical.connected) {
      const frame = this.physical.takeFrame(this.scheme, seconds);
      // While the host answers a request, the buttons belong to that card.
      return this.bar.open ? { ...frame, ...STILL, held: new Set(), pressed: new Set(), released: new Set() } : frame;
    }
    for (const { name, element, knob } of Object.values(this.sticks)) {
      if (!element.classList.contains('is-down')) continue;
      const { x, y } = this.router.knob(name);
      knob.style.transform = `translate(${x}px, ${y}px)`;
    }
    return this.router.takeFrame(seconds);
  }

  releaseAll() {
    this.router.releaseAll();
    this.paintTouches();
  }

  resize() {
    this.minimap.resize();
    for (const { name, element } of Object.values(this.sticks)) this.router.radius[name] = element.offsetWidth * STICK_TRAVEL || this.router.radius[name];
    this.router.places.clear();
    for (const [id, node] of this.buttonElements) {
      const box = node.getBoundingClientRect();
      this.router.places.set(id, { x: box.x + box.width / 2, y: box.y + box.height / 2, r: box.width * 0.56 });
    }
  }

  /** Updates the display. Only touches the page when a value has changed. */
  show(hud) {
    this.frameNumber += 1;
    this.bar.show(hud);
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
