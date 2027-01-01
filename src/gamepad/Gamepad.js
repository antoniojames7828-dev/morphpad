import './gamepad.css';
import { TouchRouter } from './TouchRouter.js';
import { SHOOTER_BUTTONS } from './layout.js';
import { ICONS } from './icons.js';
import { Compass } from './Compass.js';
import { Minimap } from './Minimap.js';
import { SquadPanel } from './SquadPanel.js';

const el = (className, html = '') => {
  const node = document.createElement('div');
  node.className = className;
  node.innerHTML = html;
  return node;
};

/** 940, 1.4K, 2.1M: short enough for the live badge. */
export function formatCount(value) {
  if (value < 1000) return String(value);
  const [size, unit] = value < 999_950 ? [1000, 'K'] : [1_000_000, 'M'];
  return `${(value / size).toFixed(1).replace(/\.0$/, '')}${unit}`;
}

/**
 * The touch gamepad and its heads-up display.
 *
 *   const pad = new Gamepad({ onMenu });
 *   parent.append(pad.element); pad.resize();
 *   each frame:  const input = pad.read();  pad.show({ health, ammo, ... });
 */
export class Gamepad {
  constructor({ buttons = SHOOTER_BUTTONS, onMenu, haptics = () => {} } = {}) {
    this.haptics = haptics;
    this.router = new TouchRouter({ aimButtons: buttons.filter((button) => button.aims).map((button) => button.id) });
    this.shown = {};
    this.frameNumber = 0;
    this.buttonElements = new Map();
    this.build(buttons, onMenu);
    this.listen();
  }

  build(buttons, onMenu) {
    this.element = el('gamepad');

    // The whole right side looks around; the lower left moves. Buttons sit on top.
    const look = el('gp-zone gp-zone-look');
    look.dataset.control = 'look';
    this.stickZone = el('gp-zone gp-zone-stick');
    this.stickZone.dataset.control = 'stick';
    this.stick = el('gp-stick', '<div class="gp-stick-run">RUN</div><div class="gp-stick-ring"><i></i><i></i><i></i><i></i></div><div class="gp-stick-knob"></div>');
    this.knob = this.stick.querySelector('.gp-stick-knob');
    this.element.append(look, this.stickZone, this.stick);

    for (const button of buttons) {
      const node = el(`gp-button${button.tone ? ` gp-${button.tone}` : ''}`, ICONS[button.icon]);
      node.dataset.control = button.id;
      node.setAttribute('role', 'button');
      node.setAttribute('aria-label', button.label);
      node.style.setProperty(`--${button.side}`, button.x);
      node.style.setProperty('--bottom', button.y);
      node.style.setProperty('--size', button.size);
      node.classList.add(`gp-on-${button.side}`);
      this.buttonElements.set(button.id, node);
      this.element.append(node);
    }

    this.compass = new Compass();
    this.minimap = new Minimap();
    this.squad = new SquadPanel();
    this.badge = el('gp-badge');
    this.menuButton = document.createElement('button');
    this.menuButton.className = 'gp-menu';
    this.menuButton.dataset.ui = '';
    this.menuButton.setAttribute('aria-label', 'Pause');
    this.menuButton.innerHTML = ICONS.menu;
    this.menuButton.addEventListener('click', () => onMenu?.());
    const topLeft = el('gp-top-left');
    topLeft.append(this.squad.element, this.badge);
    this.mic = el('gp-mic', `${ICONS.mic}<span></span>`);

    this.objective = el('gp-objective');
    this.signal = el('gp-signal');
    this.modeNote = el('gp-mode-note');
    this.buttonElements.get('mode')?.append(this.modeNote);
    this.crosshair = el('gp-crosshair', '<i></i><i></i><i></i><i></i>');
    this.vitals = el('gp-vitals', `
      <div class="gp-ammo"><div><b></b><span></span></div><small></small></div>
      <div class="gp-bars"><div>${ICONS.bullets}<i class="gp-bar gp-bar-ammo"><u></u></i></div>
      <div>${ICONS.health}<i class="gp-bar gp-bar-health"><u></u></i></div></div>`);
    this.ammoText = this.vitals.querySelector('.gp-ammo b');
    this.reserveText = this.vitals.querySelector('.gp-ammo span');
    this.ammoNote = this.vitals.querySelector('.gp-ammo small');
    this.ammoBar = this.vitals.querySelector('.gp-bar-ammo u');
    this.healthBar = this.vitals.querySelector('.gp-bar-health u');
    this.element.append(this.compass.canvas, this.objective, this.signal, this.minimap.canvas, topLeft, this.menuButton, this.mic, this.crosshair, this.vitals);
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
      if (control === 'stick') this.placeStick(event.clientX, event.clientY);
      else if (control !== 'look') this.haptics(control === 'fire' ? 'shot' : 'tap');
      this.paintTouches();
    }, options);

    root.addEventListener('pointermove', (event) => {
      // Fast phones bundle several movements into one event; the last is enough.
      this.router.move(event.pointerId, event.clientX, event.clientY);
    }, options);

    for (const type of ['pointerup', 'pointercancel']) {
      root.addEventListener(type, (event) => {
        this.router.up(event.pointerId);
        this.paintTouches();
      }, options);
    }
  }

  placeStick(x, y) {
    const zone = this.element.getBoundingClientRect();
    this.stick.style.left = `${x - zone.left}px`;
    this.stick.style.top = `${y - zone.top}px`;
  }

  paintTouches() {
    for (const [id, node] of this.buttonElements) node.classList.toggle('is-down', this.router.isHeld(id));
    const moving = this.router.stickFinger !== null;
    this.stick.classList.toggle('is-down', moving);
    if (!moving) {
      this.stick.style.left = '';
      this.stick.style.top = '';
      this.stick.classList.remove('is-running');
      this.knob.style.transform = '';
    }
  }

  /** The player's input since the last call. Call once per frame. */
  read() {
    const input = this.router.takeFrame();
    if (this.router.stickFinger !== null) {
      const { x, y } = this.router.knob;
      this.knob.style.transform = `translate(${x}px, ${y}px)`;
      this.stick.classList.toggle('is-running', input.move.sprint);
    }
    return input;
  }

  releaseAll() {
    this.router.releaseAll();
    this.paintTouches();
  }

  resize() {
    this.router.stickRadius = this.stick.offsetWidth * 0.38;
    this.compass.resize();
    this.minimap.resize();
  }

  /** Updates the display. Only touches the page when a value has changed. */
  show(hud) {
    this.frameNumber += 1;
    this.set('health', hud.health, (value) => {
      this.healthBar.style.transform = `scaleX(${value / 100})`;
      this.vitals.classList.toggle('is-hurt', value <= 30);
    });
    this.set('ammo', hud.ammo, (value) => {
      this.ammoText.textContent = value;
      this.ammoBar.style.transform = `scaleX(${hud.magazine ? value / hud.magazine : 0})`;
      this.vitals.classList.toggle('is-empty', value === 0);
    });
    this.set('ammoNote', hud.ammoNote, (value) => { this.ammoNote.textContent = value; });
    this.set('reserve', hud.reserve, (value) => { this.reserveText.textContent = `/ ${value}`; });
    this.set('signal', hud.signal ?? '', (value) => { this.signal.textContent = value; });
    this.set('micNote', hud.micNote ?? '', (value) => { this.mic.querySelector('span').textContent = value; });
    this.set('objectiveText', hud.objective?.text ?? '', (value) => { this.objective.textContent = value; });
    this.set('viewers', hud.viewers ?? null, (value) => {
      this.badge.innerHTML = value === null ? 'NOT LIVE' : `<i></i>${formatCount(value)} LIVE`;
      this.badge.classList.toggle('is-live', value !== null);
    });
    this.set('fireMode', hud.fireMode, (value) => {
      this.modeNote.textContent = value;
    });
    this.set('active', (hud.active ?? []).join(), () => {
      for (const [id, node] of this.buttonElements) node.classList.toggle('is-active', hud.active?.includes(id) ?? false);
    });
    this.set('aiming', hud.aiming ?? false, (value) => this.crosshair.classList.toggle('is-aiming', value));
    if (hud.hit) {
      this.crosshair.classList.remove('is-hit');
      void this.crosshair.offsetWidth;
      this.crosshair.classList.add('is-hit');
    }
    // The small displays look the same at half rate and cost half as much.
    if (this.frameNumber % 2) this.compass.draw(hud);
    else if (hud.map) this.minimap.draw(hud.map);
    if (hud.squad) this.squad.set(hud.squad);
    this.squad.animate(performance.now() / 1000);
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
