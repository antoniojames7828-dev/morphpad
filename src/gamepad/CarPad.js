import { TouchPad, el } from './TouchPad.js';
import { CarRouter } from './CarRouter.js';
import { CAR_BUTTONS } from './layout.js';
import { Tilt } from './tilt.js';

/** Without a reading after this long, the phone has no usable tilt sensor. */
const TILT_WAIT_SECONDS = 2;

/** The controller for car games: steering by buttons or tilt, pedals and extras. */
export class CarPad extends TouchPad {
  constructor({ buttons = CAR_BUTTONS, settings, ...options }) {
    super({ ...options, buttons, router: new CarRouter(), mapRange: 62 });
    this.settings = settings;
    this.tilt = new Tilt();
    this.lap = el('car-lap', '<span></span><small></small>');
    this.dash = el('car-dash', `<div class="car-speed"><i></i><b></b><small>km/h</small></div>
      <div class="car-boost"><u></u></div><div class="car-wheel"><u></u></div>`);
    const find = (selector) => this.dash.querySelector(selector);
    this.gear = find('.car-speed i');
    this.speed = find('.car-speed b');
    this.boost = find('.car-boost u');
    this.wheel = find('.car-wheel u');
    this.element.append(this.lap, this.dash);
    this.waited = 0;
    this.followSettings();
  }

  /** Steering can be changed in the pause menu in the middle of a race. */
  followSettings() {
    const wantsTilt = this.settings.steering === 'tilt' && !this.noSensor;
    this.tilt.sensitivity = this.settings.tiltSpeed;
    if (wantsTilt === this.tilting) return;
    this.tilting = wantsTilt;
    this.waited = 0;
    if (wantsTilt) this.tilt.start();
    else this.tilt.stop();
    this.releaseAll();
    this.element.classList.toggle('is-tilting', wantsTilt);
    this.findPlaces();
  }

  findPlaces() {
    this.router.places.clear();
    for (const [id, node] of this.buttonElements) {
      const box = node.getBoundingClientRect();
      if (box.width) this.router.places.set(id, { x: box.x + box.width / 2, y: box.y + box.height / 2, r: box.width * 0.55 });
    }
  }

  resize() {
    super.resize();
    this.findPlaces();
  }

  read(seconds = 0) {
    this.followSettings();
    const input = super.read();
    if (!this.tilting) return { ...input, tilting: false };
    if (!this.tilt.heard) {
      this.waited += seconds;
      // No sensor: bring the buttons back rather than leave no steering at all.
      if (this.waited > TILT_WAIT_SECONDS) this.noSensor = true;
    }
    return { ...input, steer: this.tilt.value, tilting: true };
  }

  show(hud) {
    super.show(hud);
    this.set('speed', hud.speed, (value) => { this.speed.textContent = value; });
    this.set('gear', hud.gear, (value) => {
      this.gear.textContent = value;
      this.gear.classList.toggle('is-back', value === 'R');
    });
    this.set('boost', Math.round(hud.boost * 50) / 50, (value) => { this.boost.style.transform = `scaleX(${value})`; });
    this.set('wheel', Math.round(hud.wheel * 40) / 40, (value) => { this.wheel.style.left = `${50 + value * 42}%`; });
    this.set('lap', hud.lap ?? '', (value) => { this.lap.firstElementChild.textContent = value; });
    this.set('lapNote', hud.lapNote ?? '', (value) => { this.lap.lastElementChild.textContent = value; });
  }

  destroy() {
    this.tilt.stop();
    super.destroy();
  }
}
