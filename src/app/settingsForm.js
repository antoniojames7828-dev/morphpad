import { settings, changeSetting } from './settings.js';
import { vibrate } from './haptics.js';

/** Control settings, used in Profile and in the pause menu. */
export function settingsForm() {
  const form = document.createElement('div');
  form.className = 'settings';
  form.innerHTML = `
    <label class="setting"><span>Look speed</span><output></output>
      <input type="range" name="lookSpeed" min="0.3" max="2.5" step="0.1" /></label>
    <label class="setting"><span>Flip up and down when looking</span><input type="checkbox" name="invertLook" /></label>
    <label class="setting"><span>Vibration</span><input type="checkbox" name="vibration" /></label>`;
  const speed = form.querySelector('[name=lookSpeed]');
  const output = form.querySelector('output');
  const showSpeed = () => { output.textContent = `${Number(speed.value).toFixed(1)}×`; };
  speed.value = settings.lookSpeed;
  showSpeed();
  speed.addEventListener('input', () => { changeSetting('lookSpeed', Number(speed.value)); showSpeed(); });
  for (const name of ['invertLook', 'vibration']) {
    const box = form.querySelector(`[name=${name}]`);
    box.checked = settings[name];
    box.addEventListener('change', () => { changeSetting(name, box.checked); vibrate('tap'); });
  }
  return form;
}
