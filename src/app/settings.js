const KEY = 'morphpad.settings';
const DEFAULTS = { lookSpeed: 1, invertLook: false, vibration: true };

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY)) ?? {};
    return {
      lookSpeed: saved.lookSpeed >= 0.3 && saved.lookSpeed <= 2.5 ? saved.lookSpeed : DEFAULTS.lookSpeed,
      invertLook: saved.invertLook === true,
      vibration: saved.vibration !== false,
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
