import { stickVector, knobOffset } from './stick.js';

/** Pixels a thumb may wobble on a button before the drag starts to aim. */
export const BUTTON_DRAG_SLOP = 8;
/** How fast the right stick turns the view at its edge, as pixels of swiping a second. */
const TURN_SPEED = 620;
const LONGEST_STEP = 0.05;

/** Turns the right stick into the same thing as swiping: gentle near the middle, quick at the edge. */
export function turnToLook(turn, seconds) {
  const push = Math.hypot(turn.x, turn.y) * TURN_SPEED * Math.min(seconds, LONGEST_STEP);
  return { x: turn.x * push, y: 0 - turn.y * push };
}

const STICKS = new Set(['stick', 'turn']);

/**
 * Gives every finger its own job, so moving, looking and firing never
 * interrupt each other. It knows nothing about the page, so it can be tested
 * without a phone.
 *
 * Controls: 'stick' is the left stick, 'turn' the right stick, 'look' is the
 * free area for swiping to look. Any other name is a button's action.
 */
export class PadRouter {
  /**
   * @param {{aimButtons?:string[], slides?:Record<string,string[]>}} options
   *   `aimButtons` also turn the view when the finger drags.
   *   `slides` lists what a held button can add: with {gas: ['drift']}, a thumb
   *   sliding from gas onto drift holds both.
   */
  constructor({ aimButtons = [], slides = {} } = {}) {
    this.radius = { stick: 60, turn: 45 };
    this.aimButtons = new Set(aimButtons);
    this.slides = slides;
    /** Where each button is: action to {x, y, r}. Only needed for sliding. */
    this.places = new Map();
    this.fingers = new Map();
    this.look = { x: 0, y: 0 };
    this.pressed = new Set();
    this.released = new Set();
  }

  /** @returns {boolean} whether this finger was given a job */
  down(id, control, x, y) {
    if (this.fingers.has(id)) this.up(id);
    const ofPage = STICKS.has(control) || control === 'look';
    if (STICKS.has(control) && this.fingerOn(control)) return false;
    if (!ofPage && !this.isHeld(control)) this.pressed.add(control);
    this.fingers.set(id, { control, holds: ofPage ? [] : [control], startX: x, startY: y, x, y, aiming: control === 'look' });
    return true;
  }

  /** @returns {boolean} whether the finger slid onto another button */
  move(id, x, y) {
    const finger = this.fingers.get(id);
    if (!finger) return false;
    if (!finger.aiming && this.aimButtons.has(finger.control)
      && Math.hypot(x - finger.startX, y - finger.startY) > BUTTON_DRAG_SLOP) {
      finger.aiming = true;
      finger.x = x;
      finger.y = y;
      return false;
    }
    if (finger.aiming) {
      this.look.x += x - finger.x;
      this.look.y += y - finger.y;
    }
    finger.x = x;
    finger.y = y;
    return this.slide(finger);
  }

  slide(finger) {
    const extras = this.slides[finger.control];
    if (!extras) return false;
    const added = extras.find((control) => {
      const place = this.places.get(control);
      return place && Math.hypot(finger.x - place.x, finger.y - place.y) <= place.r;
    });
    const before = finger.holds;
    const holds = added ? [finger.control, added] : [finger.control];
    if (holds.join() === before.join()) return false;
    for (const control of holds) if (!this.isHeld(control)) this.pressed.add(control);
    finger.holds = holds;
    for (const control of before) if (!this.isHeld(control)) this.released.add(control);
    return added ? 'added' : 'removed';
  }

  up(id) {
    const finger = this.fingers.get(id);
    if (!finger) return;
    this.fingers.delete(id);
    for (const control of finger.holds) if (!this.isHeld(control)) this.released.add(control);
  }

  /** Lets go of everything, for a pause or when Android takes the touches away. */
  releaseAll() {
    for (const id of [...this.fingers.keys()]) this.up(id);
    this.look = { x: 0, y: 0 };
    this.pressed.clear();
  }

  isHeld(control) {
    for (const finger of this.fingers.values()) if (finger.holds.includes(control)) return true;
    return false;
  }

  /** The finger on a stick, if there is one. */
  fingerOn(stick) {
    for (const finger of this.fingers.values()) if (finger.control === stick) return finger;
    return null;
  }

  offset(stick) {
    const finger = this.fingerOn(stick);
    return finger ? { x: finger.x - finger.startX, y: finger.y - finger.startY } : { x: 0, y: 0 };
  }

  /** Where to draw a stick's knob. */
  knob(stick) {
    const { x, y } = this.offset(stick);
    return knobOffset(x, y, this.radius[stick]);
  }

  /**
   * Everything that happened since the last call. A tap shorter than one frame
   * still shows up in `pressed`, so quick shots are never lost.
   */
  takeFrame(seconds = 0) {
    const left = this.offset('stick');
    const right = this.offset('turn');
    const turn = stickVector(right.x, right.y, this.radius.turn);
    const turned = turnToLook(turn, seconds);
    const held = new Set();
    for (const finger of this.fingers.values()) for (const control of finger.holds) held.add(control);
    const frame = {
      move: stickVector(left.x, left.y, this.radius.stick),
      turn: { x: turn.x, y: turn.y },
      look: { x: this.look.x + turned.x, y: this.look.y + turned.y },
      held,
      amount: {},
      pressed: this.pressed,
      released: this.released,
      touches: this.fingers.size,
    };
    this.look = { x: 0, y: 0 };
    this.pressed = new Set();
    this.released = new Set();
    return frame;
  }
}
