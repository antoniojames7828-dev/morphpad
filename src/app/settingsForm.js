import { settings, changeSetting } from './settings.js';
import { vibrate } from './haptics.js';

const slider = (name, label, min, max) => `
  <label class="setting"><span>${label}</span><output></output>
    <input type="range" name="${name}" min="${min}" max="${max}" step="0.1" /></label>`;
const tick = (name, label) => `
  <label class="setting"><span>${label}</span><input type="checkbox" name="${name}" /></label>`;
const heading = (text) => `<h3 class="settings-heading">${text}</h3>`;

const SHOOTER = slider('lookSpeed', 'Look speed', 0.3, 2.5) + tick('invertLook', 'Flip up and down when looking')
  + tick('autoFire', 'Auto-fire when aimed at a target');
const CAR = `
  <div class="setting" role="radiogroup" aria-label="Steering"><span>Steering</span>
    <span class="choice"><label><input type="radio" name="steering" value="stick" /><b>Stick</b></label>
    <label><input type="radio" name="steering" value="tilt" /><b>Tilt phone</b></label></span></div>
  ${slider('tiltSpeed', 'Tilt sensitivity', 0.5, 2)}`;
const SHARED = tick('showPlayers', 'Show players on screen') + tick('vibration', 'Vibration');

let count = 0;

/**
 * Control settings. The pause menu shows what the game's controller uses;
 * Profile shows everything.
 * @param {'shooter'|'car'} [controls]
 */
export function settingsForm(controls) {
  const form = document.createElement('form');
  form.className = 'settings';
  const parts = { shooter: SHOOTER + SHARED, car: CAR + SHARED };
  form.innerHTML = parts[controls]
    ?? `${heading('Shooters')}${SHOOTER}${heading('Car games')}${CAR}${heading('All games')}${SHARED}`;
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
