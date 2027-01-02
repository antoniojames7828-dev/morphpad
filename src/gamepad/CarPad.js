import { TouchPad, el } from './TouchPad.js';
import { stickVector } from './stick.js';
import { Tilt } from './tilt.js';

/** Without a reading after this long, the phone has no usable tilt sensor. */
const TILT_WAIT_SECONDS = 2;

/** Steering reaches full lock before the stick reaches its edge. */
const FULL_LOCK = 0.85;

/** The controller in car games: left stick or tilt steers, A is gas, RB boosts, LB brakes. */
export class CarPad extends TouchPad {
  constructor({ settings, ...options }) {
    super({ ...options, scheme: 'car', mapRange: 62, slides: { gas: ['drift', 'boost'] } });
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
  }

  read(seconds = 0) {
    this.followSettings();
    const input = super.read(seconds);
    // A real gamepad always steers with its stick.
    if (this.physical.connected) return { ...input, tilting: false };
    if (!this.tilting) {
      // Only left and right count, so a thumb that drifts up still steers fully.
      const steer = stickVector(this.router.offset('stick').x / FULL_LOCK, 0, this.router.radius.stick).x;
      return { ...input, steer, tilting: false };
    }
    if (!this.tilt.heard) {
      this.waited += seconds;
      // No sensor: bring the stick back rather than leave no steering at all.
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
