/** Turns a finger offset from the stick's centre into a movement vector. */
export const STICK_DEAD_ZONE = 0.12;
/** Pushed this far, the player runs. */
export const SPRINT_DISTANCE = 0.96;

/**
 * @param {number} dx pixels right of the centre
 * @param {number} dy pixels below the centre
 * @param {number} radius pixels from the centre to full speed
 * @returns {{x:number, y:number, sprint:boolean}} x is right, y is forward, length 0..1
 */
export function stickVector(dx, dy, radius) {
  const raw = Math.hypot(dx, dy) / radius;
  if (raw <= STICK_DEAD_ZONE) return { x: 0, y: 0, sprint: false };
  const strength = Math.min(1, (raw - STICK_DEAD_ZONE) / (1 - STICK_DEAD_ZONE));
  const x = (dx / radius / raw) * strength;
  const y = (-dy / radius / raw) * strength;
  return { x, y, sprint: raw >= SPRINT_DISTANCE && y > 0.7 };
}

/** Where to draw the knob: follows the finger but never leaves the ring. */
export function knobOffset(dx, dy, radius) {
  const distance = Math.hypot(dx, dy);
  const scale = distance > radius ? radius / distance : 1;
  return { x: dx * scale, y: dy * scale };
}
