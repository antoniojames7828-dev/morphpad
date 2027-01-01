import { settings } from './settings.js';
import { physicalPad } from '../gamepad/PhysicalPad.js';

const PATTERNS = { tap: 12, shot: 18, hit: 28, blast: [40, 30, 70] };

/** A short buzz, if the player has vibration on: in the gamepad when one is used, else in the phone. */
export function vibrate(kind) {
  if (!settings.vibration) return;
  if (physicalPad.connected) physicalPad.rumble(kind);
  else navigator.vibrate?.(PATTERNS[kind] ?? PATTERNS.tap);
}
