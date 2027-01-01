import './checklist.css';
import { ICONS } from '../../gamepad/icons.js';

export const CHECKS = [
  ['move', 'Move'], ['look', 'Look'], ['run', 'Run'], ['fire', 'Fire'], ['aim', 'Aim'],
  ['jump', 'Jump'], ['crouch', 'Crouch'], ['kneel', 'Kneel'], ['stand', 'Stand'], ['reload', 'Reload'],
  ['mode', 'Fire mode'], ['grenade', 'Grenade'], ['swap', 'Swap'],
];
const TOGETHER_SECONDS = 0.6;

/** How long the player has been moving, looking and firing all at once. */
export class TogetherTimer {
  constructor() {
    this.seconds = 0;
    this.sinceLook = Infinity;
    this.done = false;
  }

  update(seconds, input) {
    // A thumb that is turning can hold still for a moment between movements.
    this.sinceLook = Math.hypot(input.look.x, input.look.y) > 0.5 ? 0 : this.sinceLook + seconds;
    const all = Math.hypot(input.move.x, input.move.y) > 0.2 && input.held.has('fire') && this.sinceLook < 0.25;
    this.seconds = all ? this.seconds + seconds : 0;
    if (this.seconds >= TOGETHER_SECONDS) this.done = true;
    return this.done;
  }
}

/** The panel that ticks off each control as it really does its job. */
export class Checklist {
  constructor() {
    this.done = new Set();
    this.together = new TogetherTimer();
    this.mostTouches = 0;
    this.element = document.createElement('div');
    this.element.className = 'checks is-open';
    this.element.innerHTML = `
      <button class="checks-toggle" data-ui aria-expanded="true">${ICONS.checklist}<span></span></button>
      <div class="checks-body">
        <div class="checks-together">Move, look and fire together</div>
        <div class="checks-list">${CHECKS.map(([id, label]) => `<span data-check="${id}">${label}</span>`).join('')}</div>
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
    this.count.textContent = `${this.done.size}/${CHECKS.length + 1}`;
  }

  update(seconds, input, performanceNow) {
    if (this.together.update(seconds, input)) this.mark('together');
    this.mostTouches = Math.max(this.mostTouches, input.touches);
    this.nextPaint -= seconds;
    if (this.nextPaint > 0) return;
    this.nextPaint = 0.25;
    const fps = performanceNow.fps ? Math.round(performanceNow.fps) : '--';
    this.numbers.textContent = `${input.touches} ${input.touches === 1 ? 'finger' : 'fingers'} (most ${this.mostTouches}) · ${fps} FPS · ${Math.round(performanceNow.scale * 100)}%${performanceNow.simple ? ' · light' : ''}`;
  }
}
