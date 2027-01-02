const KEY = 'morphpad.settings';
const DEFAULTS = { lookSpeed: 1, invertLook: false, vibration: true, steering: 'stick', tiltSpeed: 1, showPlayers: true, autoFire: false, bodyView: 'full' };

const between = (value, low, high, fallback) => (value >= low && value <= high ? value : fallback);

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY)) ?? {};
    return {
      lookSpeed: between(saved.lookSpeed, 0.3, 2.5, DEFAULTS.lookSpeed),
      invertLook: saved.invertLook === true,
      vibration: saved.vibration !== false,
      steering: saved.steering === 'tilt' ? 'tilt' : 'stick',
      tiltSpeed: between(saved.tiltSpeed, 0.5, 2, DEFAULTS.tiltSpeed),
      bodyView: saved.bodyView === 'gun' ? 'gun' : 'full',
      autoFire: saved.autoFire === true,
      showPlayers: saved.showPlayers !== false,
    };
  } catch {
    return { ...DEFAULTS };
  }
}

/** Live settings: games read these every frame, so changes apply at once. */
export const settings = load();

export function changeSetting(name, value) {
  settings[name] = value;
  try {
    localStorage.setItem(KEY, JSON.stringify(settings));
  } catch {
    // Storage is full or blocked: the setting still holds until the app closes.
  }
}
