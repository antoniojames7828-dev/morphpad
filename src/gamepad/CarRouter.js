const STEER = new Set(['left', 'right']);
const PEDALS = new Set(['gas', 'brake']);
const WITH_PEDAL = new Set(['drift', 'boost']);

/**
 * What one finger holds, from where it started and where it is now. Sliding
 * swaps left and right, or gas and brake. Sliding from a pedal onto drift or
 * boost adds it and keeps the pedal down, so one thumb can do both.
 */
export function controlsUnder(start, over) {
  if (STEER.has(start)) return STEER.has(over) ? [over] : [start];
  if (PEDALS.has(start)) {
    if (PEDALS.has(over)) return [over];
    if (WITH_PEDAL.has(over)) return [start, over];
  }
  return [start];
}

/** Touches for the car controller. Like TouchRouter, it knows nothing about the page. */
export class CarRouter {
  constructor() {
    this.fingers = new Map();
    this.pressed = new Set();
    this.released = new Set();
    /** Where each button is: id to {x, y, r}. Set by the controller. */
    this.places = new Map();
  }

  down(id, control) {
    this.up(id);
    if (!this.isHeld(control)) this.pressed.add(control);
    this.fingers.set(id, { start: control, holds: [control] });
    return true;
  }

  /** @returns {boolean} whether the finger slid onto something new */
  move(id, x, y) {
    const finger = this.fingers.get(id);
    if (!finger) return false;
    let over = null;
    for (const [control, place] of this.places) {
      if (Math.hypot(x - place.x, y - place.y) <= place.r) over = control;
    }
    // Between two pedals or arrows, the finger keeps the last one it was on.
    if (over === null) {
      const main = finger.holds[0];
      if (finger.holds.length === 1) return false;
      this.change(finger, [main]);
      return false;
    }
    const holds = controlsUnder(finger.holds[0], over);
    if (holds.join() === finger.holds.join()) return false;
    const added = holds.some((control) => !finger.holds.includes(control));
    this.change(finger, holds);
    return added;
  }

  change(finger, holds) {
    const before = finger.holds;
    for (const control of holds) if (!this.isHeld(control)) this.pressed.add(control);
    finger.holds = holds;
    for (const control of before) if (!this.isHeld(control)) this.released.add(control);
  }

  up(id) {
    const finger = this.fingers.get(id);
    if (!finger) return;
    this.fingers.delete(id);
    for (const control of finger.holds) if (!this.isHeld(control)) this.released.add(control);
  }

  releaseAll() {
    for (const id of [...this.fingers.keys()]) this.up(id);
    this.pressed.clear();
  }

  isHeld(control) {
    for (const finger of this.fingers.values()) if (finger.holds.includes(control)) return true;
    return false;
  }

  takeFrame() {
    const held = new Set();
    for (const finger of this.fingers.values()) for (const control of finger.holds) held.add(control);
    const frame = {
      steer: (held.has('right') ? 1 : 0) - (held.has('left') ? 1 : 0),
      held,
      pressed: this.pressed,
      released: this.released,
      touches: this.fingers.size,
    };
    this.pressed = new Set();
    this.released = new Set();
    return frame;
  }
}
