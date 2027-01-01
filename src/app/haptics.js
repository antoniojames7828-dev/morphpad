import { settings } from './settings.js';

const PATTERNS = { tap: 12, shot: 18, hit: 28, blast: [40, 30, 70] };

/** A short buzz, if the player has vibration on. */
export function vibrate(kind) {
  if (settings.vibration) navigator.vibrate?.(PATTERNS[kind] ?? PATTERNS.tap);
}
