import { stickVector, knobOffset } from './stick.js';

/** Pixels a thumb may wobble on a button before the drag starts to aim. */
export const BUTTON_DRAG_SLOP = 8;

/**
 * Gives every finger its own job, so moving, looking and firing never
 * interrupt each other. It knows nothing about the page, so it can be tested
 * without a phone.
 *
 * Controls: 'stick' moves, 'look' aims, any other name is a button. Buttons
 * named in `aimButtons` also aim when the finger drags, so the thumb that
 * fires can steer the shot.
 */
export class TouchRouter {
  constructor({ stickRadius = 60, aimButtons = [] } = {}) {
    this.stickRadius = stickRadius;
    this.aimButtons = new Set(aimButtons);
    this.fingers = new Map();
    this.stickFinger = null;
    this.look = { x: 0, y: 0 };
    this.pressed = new Set();
    this.released = new Set();
  }

  /** @returns {boolean} whether this finger was given a job */
  down(id, control, x, y) {
    if (this.fingers.has(id)) this.up(id);
    if (control === 'stick') {
      if (this.stickFinger !== null) return false;
      this.stickFinger = id;
    } else if (control !== 'look' && !this.isHeld(control)) {
      this.pressed.add(control);
    }
    this.fingers.set(id, { control, startX: x, startY: y, x, y, aiming: control === 'look' });
    return true;
  }

  move(id, x, y) {
    const finger = this.fingers.get(id);
    if (!finger) return;
    if (!finger.aiming && this.aimButtons.has(finger.control)
      && Math.hypot(x - finger.startX, y - finger.startY) > BUTTON_DRAG_SLOP) {
      finger.aiming = true;
      finger.x = x;
      finger.y = y;
      return;
    }
    if (finger.aiming) {
      this.look.x += x - finger.x;
      this.look.y += y - finger.y;
    }
    finger.x = x;
    finger.y = y;
  }

  up(id) {
    const finger = this.fingers.get(id);
    if (!finger) return;
    this.fingers.delete(id);
    if (this.stickFinger === id) this.stickFinger = null;
    else if (finger.control !== 'look' && !this.isHeld(finger.control)) this.released.add(finger.control);
  }

  /** Lets go of everything, for a pause or when Android takes the touches away. */
  releaseAll() {
    for (const id of [...this.fingers.keys()]) this.up(id);
    this.look.x = 0;
    this.look.y = 0;
    this.pressed.clear();
  }

  isHeld(control) {
    for (const finger of this.fingers.values()) if (finger.control === control) return true;
    return false;
  }

  get touchCount() {
    return this.fingers.size;
  }

  get stickOffset() {
    const finger = this.fingers.get(this.stickFinger);
    return finger ? { x: finger.x - finger.startX, y: finger.y - finger.startY } : { x: 0, y: 0 };
  }

  get knob() {
    const { x, y } = this.stickOffset;
    return knobOffset(x, y, this.stickRadius);
  }

  /**
   * Everything that happened since the last call. A tap shorter than one frame
   * still shows up in `pressed`, so quick shots are never lost.
   */
  takeFrame() {
    const offset = this.stickOffset;
    const held = new Set();
    for (const finger of this.fingers.values()) {
      if (finger.control !== 'stick' && finger.control !== 'look') held.add(finger.control);
    }
    const frame = {
      move: stickVector(offset.x, offset.y, this.stickRadius),
      look: { x: this.look.x, y: this.look.y },
      held,
      pressed: this.pressed,
      released: this.released,
      touches: this.fingers.size,
    };
    this.look.x = 0;
    this.look.y = 0;
    this.pressed = new Set();
    this.released = new Set();
    return frame;
  }
}
