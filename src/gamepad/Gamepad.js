import { TouchPad, el } from './TouchPad.js';
import { TouchRouter } from './TouchRouter.js';
import { SHOOTER_BUTTONS } from './layout.js';
import { ICONS } from './icons.js';
import { Compass } from './Compass.js';

/** The controller for shooters: stick, look area, weapons and their display. */
export class Gamepad extends TouchPad {
  constructor({ buttons = SHOOTER_BUTTONS, ...options } = {}) {
    super({
      ...options,
      buttons,
      router: new TouchRouter({ aimButtons: buttons.filter((button) => button.aims).map((button) => button.id) }),
    });

    // The whole right side looks around; the lower left moves. Buttons sit on top.
    const look = el('gp-zone gp-zone-look');
    look.dataset.control = 'look';
    this.stickZone = el('gp-zone gp-zone-stick');
    this.stickZone.dataset.control = 'stick';
    this.stick = el('gp-stick', '<div class="gp-stick-run">RUN</div><div class="gp-stick-ring"><i></i><i></i><i></i><i></i></div><div class="gp-stick-knob"></div>');
    this.knob = this.stick.querySelector('.gp-stick-knob');
    this.element.prepend(look, this.stickZone, this.stick);

    this.compass = new Compass();
    this.mic = el('gp-mic', `${ICONS.mic}<span></span>`);
    this.objective = el('gp-objective');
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
    this.element.append(this.compass.canvas, this.objective, this.mic, this.crosshair, this.vitals);
  }

  touched(control, event) {
    if (control === 'stick') this.placeStick(event.clientX, event.clientY);
    else if (control !== 'look') this.haptics(control === 'fire' ? 'shot' : 'tap');
  }

  placeStick(x, y) {
    const zone = this.element.getBoundingClientRect();
    this.stick.style.left = `${x - zone.left}px`;
    this.stick.style.top = `${y - zone.top}px`;
  }

  paintTouches() {
    super.paintTouches();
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
    const input = super.read();
    if (this.router.stickFinger !== null) {
      const { x, y } = this.router.knob;
      this.knob.style.transform = `translate(${x}px, ${y}px)`;
      this.stick.classList.toggle('is-running', input.move.sprint);
    }
    return input;
  }

  resize() {
    super.resize();
    this.router.stickRadius = this.stick.offsetWidth * 0.38;
    this.compass.resize();
  }

  show(hud) {
    super.show(hud);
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
    this.set('micNote', hud.micNote ?? '', (value) => { this.mic.querySelector('span').textContent = value; });
    this.set('objectiveText', hud.objective?.text ?? '', (value) => { this.objective.textContent = value; });
    this.set('fireMode', hud.fireMode, (value) => {
      this.modeNote.textContent = value;
    });
    this.set('aiming', hud.aiming ?? false, (value) => this.crosshair.classList.toggle('is-aiming', value));
    if (hud.hit) {
      this.crosshair.classList.remove('is-hit');
      void this.crosshair.offsetWidth;
      this.crosshair.classList.add('is-hit');
    }
    if (this.frameNumber % 2) this.compass.draw(hud);
  }
}
