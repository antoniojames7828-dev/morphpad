import './operators.css';
import { OPERATORS } from './operators.js';

const TURN_PER_PIXEL = 0.01;
const back = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
/** For soldiers who have no portrait yet. */
const outline = '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M32 12c-8 0-13 6-13 14 0 9 6 16 13 16s13-7 13-16c0-8-5-14-13-14zM10 64c1-13 9-19 22-19s21 6 22 19z" fill="currentColor"/></svg>';

/** The screen to choose a soldier. The soldier himself stands in the real harbour behind it. */
export class OperatorScreen {
  constructor({ onPlay, onLeave, onTurn }) {
    this.onPlay = onPlay;
    this.element = document.createElement('div');
    this.element.className = 'operators';
    this.element.innerHTML = `
      <header><button class="operators-back" data-do="leave" aria-label="Back to games">${back}</button><h2>Choose your soldier</h2></header>
      <section class="operators-card" aria-live="polite"><p class="operators-role"></p><h3></h3><p class="operators-about"></p>
        <button class="button" data-do="play">Play</button></section>
      <nav class="operators-list">${OPERATORS.map(({ id, name, role, face, ready }) => `
        <button data-operator="${id}" class="${ready ? '' : 'is-locked'}"><span class="operators-face">${face ? `<img src="${face}" alt="">` : outline}</span>
          <b>${name}</b><small>${ready ? role : 'Coming soon'}</small></button>`).join('')}</nav>`;
    for (const button of this.element.querySelectorAll('[data-operator]')) button.addEventListener('click', () => this.show(button.dataset.operator));
    this.play = this.element.querySelector('[data-do=play]');
    this.play.addEventListener('click', () => this.onPlay(this.chosen));
    this.element.querySelector('[data-do=leave]').addEventListener('click', () => onLeave());
    let from = null;
    this.element.addEventListener('pointerdown', (event) => { if (!event.target.closest('button, nav')) from = event.clientX; });
    this.element.addEventListener('pointermove', (event) => {
      if (from === null) return;
      onTurn((event.clientX - from) * TURN_PER_PIXEL);
      from = event.clientX;
    });
    for (const end of ['pointerup', 'pointercancel', 'pointerleave']) this.element.addEventListener(end, () => { from = null; });
    this.show('apex');
  }

  show(id) {
    const { name, role, about, ready } = OPERATORS.find((one) => one.id === id);
    this.chosen = id;
    const card = this.element.querySelector('.operators-card');
    card.querySelector('h3').textContent = name;
    card.querySelector('.operators-role').textContent = role;
    card.querySelector('.operators-about').textContent = ready ? about : `${about} You can play as ${name} in a later version.`;
    this.play.disabled = !ready;
    this.play.textContent = ready ? `Play as ${name}` : 'Coming soon';
    for (const button of this.element.querySelectorAll('[data-operator]')) button.setAttribute('aria-pressed', String(button.dataset.operator === id));
  }
}
