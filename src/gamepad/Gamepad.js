import { TouchPad, el } from './TouchPad.js';
import { ICONS } from './icons.js';
import { Compass } from './Compass.js';

/** The controller in shooters, with the compass, crosshair, ammo and health. */
export class Gamepad extends TouchPad {
  constructor(options = {}) {
    // Dragging off Fire or Aim also turns the view, so one thumb can do both.
    super({ ...options, scheme: 'shooter', aimButtons: ['fire', 'aim'] });

    // Besides the right stick, swiping anywhere free on the right looks around.
    const look = el('gp-zone gp-zone-look');
    look.dataset.control = 'look';
    this.element.prepend(look);

    this.compass = new Compass();
    this.objective = el('gp-objective');
    this.crosshair = el('gp-crosshair', '<i></i><i></i><i></i><i></i><svg class="gp-hit" viewBox="-20 -20 40 40" aria-hidden="true"><path d="M7 7l9 9M-7 7l-9 9M7-7l9-9M-7-7l-9-9"/></svg>');
    this.vitals = el('gp-vitals', `
      <div class="gp-ammo"><div><b></b><span></span></div><small></small></div>
      <div class="gp-bars"><div>${ICONS.bullets}<i class="gp-bar gp-bar-ammo"><u></u></i></div>
      <div>${ICONS.health}<i class="gp-bar gp-bar-health"><u></u></i></div></div>`);
    this.ammoText = this.vitals.querySelector('.gp-ammo b');
    this.reserveText = this.vitals.querySelector('.gp-ammo span');
    this.ammoNote = this.vitals.querySelector('.gp-ammo small');
    this.ammoBar = this.vitals.querySelector('.gp-bar-ammo u');
    this.healthBar = this.vitals.querySelector('.gp-bar-health u');
    this.element.append(this.compass.canvas, this.objective, this.crosshair, this.vitals);
  }

  read(seconds) {
    const input = super.read(seconds);
    const { element, note } = this.sticks.stick;
    if (this.router.fingerOn('stick')) {
      note.textContent = input.move.sprint ? 'Run' : 'Move';
      element.classList.toggle('is-running', input.move.sprint);
    } else element.classList.remove('is-running');
    return input;
  }

  resize() {
    super.resize();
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
    this.set('ammoNote', `${hud.ammoNote} · ${hud.fireMode}`, (value) => { this.ammoNote.textContent = value; });
    this.set('reserve', hud.reserve, (value) => { this.reserveText.textContent = `/ ${value}`; });
    this.set('objectiveText', hud.objective?.text ?? '', (value) => { this.objective.textContent = value; });
    this.set('aiming', hud.aiming ?? false, (value) => this.crosshair.classList.toggle('is-aiming', value));
    if (hud.hit) {
      this.crosshair.classList.remove('is-hit');
      void this.crosshair.offsetWidth;
      this.crosshair.classList.add('is-hit');
    }
    if (this.frameNumber % 2) this.compass.draw(hud);
  }
}
