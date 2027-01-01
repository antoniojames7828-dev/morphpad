import './checklist.css';
import { ICONS } from '../gamepad/icons.js';

const TOGETHER_SECONDS = 0.6;

/** How long several things have been happening at the same time. */
export class TogetherTimer {
  /** @param {(input:object, seconds:number) => boolean} test */
  constructor(test) {
    this.test = test;
    this.seconds = 0;
    this.done = false;
  }

  update(seconds, input) {
    this.seconds = this.test(input, seconds) ? this.seconds + seconds : 0;
    if (this.seconds >= TOGETHER_SECONDS) this.done = true;
    return this.done;
  }
}

/** Moving, looking and firing at once. */
export function shooterTogether() {
  let sinceLook = Infinity;
  return (input, seconds) => {
    // A thumb that is turning can hold still for a moment between movements.
    sinceLook = Math.hypot(input.look.x, input.look.y) > 0.5 ? 0 : sinceLook + seconds;
    return Math.hypot(input.move.x, input.move.y) > 0.2 && input.held.has('fire') && sinceLook < 0.25;
  };
}

/** Steering, gas and drift at once. */
export const carTogether = (input) => Math.abs(input.steer) > 0.2 && input.held.has('gas') && input.held.has('drift');

/** The panel on a test screen that ticks off each control as it does its job. */
export class Checklist {
  /** @param {{checks:Array<[string,string]>, label:string, together:Function}} options */
  constructor({ checks, label, together }) {
    this.total = checks.length + 1;
    this.done = new Set();
    this.together = new TogetherTimer(together);
    this.mostTouches = 0;
    this.element = document.createElement('div');
    this.element.className = 'checks';
    this.element.innerHTML = `
      <button class="checks-toggle" data-ui aria-expanded="false" aria-label="Checklist">${ICONS.checklist}<span></span></button>
      <div class="checks-body">
        <div class="checks-together">${label}</div>
        <div class="checks-list">${checks.map(([id, name]) => `<span data-check="${id}">${name}</span>`).join('')}</div>
        <div class="checks-numbers"></div>
      </div>`;
    this.toggle = this.element.querySelector('button');
    this.count = this.toggle.querySelector('span');
    this.numbers = this.element.querySelector('.checks-numbers');
    this.toggle.addEventListener('click', () => {
      this.toggle.setAttribute('aria-expanded', this.element.classList.toggle('is-open'));
    });
    this.nextPaint = 0;
    this.paintCount();
  }

  mark(id) {
    if (this.done.has(id)) return;
    this.done.add(id);
    this.element.querySelector(id === 'together' ? '.checks-together' : `[data-check="${id}"]`).classList.add('is-done');
    this.paintCount();
  }

  paintCount() {
    this.count.textContent = `${this.done.size}/${this.total}`;
  }

  update(seconds, input, speed) {
    if (this.together.update(seconds, input)) this.mark('together');
    this.mostTouches = Math.max(this.mostTouches, input.touches);
    this.nextPaint -= seconds;
    if (this.nextPaint > 0) return;
    this.nextPaint = 0.25;
    const fps = speed.fps ? Math.round(speed.fps) : '--';
    this.numbers.textContent = `${input.touches} ${input.touches === 1 ? 'finger' : 'fingers'} (most ${this.mostTouches}) · ${fps} FPS · ${Math.round(speed.scale * 100)}%${speed.simple ? ' · light' : ''}`;
  }
}
