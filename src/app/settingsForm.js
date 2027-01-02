import { settings, changeSetting } from './settings.js';
import { vibrate } from './haptics.js';

const slider = (name, label, min, max) => `
  <label class="setting"><span>${label}</span><output></output>
    <input type="range" name="${name}" min="${min}" max="${max}" step="0.1" /></label>`;
const tick = (name, label) => `
  <label class="setting"><span>${label}</span><input type="checkbox" name="${name}" /></label>`;
const choice = (name, label, options) => `
  <div class="setting" role="radiogroup" aria-label="${label}"><span>${label}</span>
    <span class="choice">${options.map(([value, word]) => `<label><input type="radio" name="${name}" value="${value}" /><b>${word}</b></label>`).join('')}</span></div>`;
const heading = (text) => `<h3 class="settings-heading">${text}</h3>`;

const SHOOTER = slider('lookSpeed', 'Look speed', 0.3, 2.5) + tick('invertLook', 'Flip up and down when looking')
  + tick('autoFire', 'Auto-fire when aimed at a target');
const BODY = choice('bodyView', 'Your view', [['full', 'Full body'], ['gun', 'Gun only']]);
const CAR = `
  ${choice('steering', 'Steering', [['stick', 'Stick'], ['tilt', 'Tilt phone']])}
  ${slider('tiltSpeed', 'Tilt sensitivity', 0.5, 2)}`;
const SHARED = tick('showPlayers', 'Show players on screen') + tick('vibration', 'Vibration');

let count = 0;

/**
 * Control settings. The pause menu shows what the game's controller uses;
 * Profile shows everything.
 * @param {'shooter'|'car'} [controls]
 * @param {boolean} [body] whether this game can show your own body
 */
export function settingsForm(controls, body = !controls) {
  const form = document.createElement('form');
  form.className = 'settings';
  const parts = { shooter: (body ? BODY : '') + SHOOTER + SHARED, car: CAR + SHARED };
  form.innerHTML = parts[controls]
    ?? `${heading('Shooters')}${BODY}${SHOOTER}${heading('Car games')}${CAR}${heading('All games')}${SHARED}`;
  count += 1;
  // Only counts while the phone steers, so it is dimmed for the stick.
  const tilt = form.querySelector('[name=tiltSpeed]');
  const dimTilt = () => {
    if (!tilt) return;
    tilt.disabled = settings.steering !== 'tilt';
    tilt.closest('.setting').classList.toggle('is-off', tilt.disabled);
  };
  dimTilt();
  for (const range of form.querySelectorAll('input[type=range]')) {
    const output = range.parentElement.querySelector('output');
    const show = () => { output.textContent = `${Number(range.value).toFixed(1)}×`; };
    range.value = settings[range.name];
    show();
    range.addEventListener('input', () => { changeSetting(range.name, Number(range.value)); show(); });
  }
  for (const box of form.querySelectorAll('input[type=checkbox]')) {
    box.checked = settings[box.name];
    box.addEventListener('change', () => { changeSetting(box.name, box.checked); vibrate('tap'); });
  }
  for (const choice of form.querySelectorAll('input[type=radio]')) {
    const { name } = choice;
    choice.name = `${name}-${count}`;
    choice.checked = settings[name] === choice.value;
    choice.addEventListener('change', () => { changeSetting(name, choice.value); dimTilt(); vibrate('tap'); });
  }
  return form;
}
