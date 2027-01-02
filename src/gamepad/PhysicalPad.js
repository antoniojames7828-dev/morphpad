import { stickVector } from './stick.js';
import { turnToLook } from './PadRouter.js';
import { SCHEMES } from './layout.js';

/** The order of buttons in the browser's "standard" gamepad. */
const KEYS = ['a', 'b', 'x', 'y', 'lb', 'rb', 'lt', 'rt', 'view', 'start', 'ls', 'rs', 'up', 'down', 'left', 'right'];
/** The triggers do the same as the shoulder buttons, unless a scheme gives them a job. */
const SAME_AS = { lt: 'lb', rt: 'rb' };
/** Pause and join requests: never part of a game's own input. */
const SYSTEM = new Set(['start', 'view']);
const TRIGGER_DOWN = 0.12;
/** Worn sticks rest a little off centre. */
const STICK_REST = 0.15;
/** Many sticks never quite reach 1. */
const STICK_EDGE = 0.92;
const RUMBLE = { tap: [0, 0.25, 30], shot: [0.25, 0.45, 45], hit: [0.35, 0.6, 90], blast: [1, 0.8, 260] };

const axis = (pad, index) => pad.axes[index] ?? 0;
const stick = (x, y) => (Math.hypot(x, y) < STICK_REST ? { x: 0, y: 0, sprint: false } : stickVector(x, y, STICK_EDGE));

/** Reads one gamepad: which keys are down, how far, and where the sticks are. */
export function readPad(pad) {
  const amount = {};
  KEYS.forEach((key, index) => {
    const button = pad.buttons[index];
    const value = button ? button.value || Number(button.pressed) : 0;
    const needed = key === 'lt' || key === 'rt' ? TRIGGER_DOWN : 0.5;
    if (value >= needed) amount[key] = value;
  });
  // Some pads report the d-pad as two extra axes instead of four buttons.
  if (pad.mapping !== 'standard' && pad.buttons.length < 16 && pad.axes.length >= 8) {
    const [x, y] = [axis(pad, 6), axis(pad, 7)];
    if (x < -0.5) amount.left = 1;
    if (x > 0.5) amount.right = 1;
    if (y < -0.5) amount.up = 1;
    if (y > 0.5) amount.down = 1;
  }
  return { amount, left: [axis(pad, 0), axis(pad, 1)], right: [axis(pad, 2), axis(pad, 3)] };
}

/** "Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e ...)" without the small print. */
export const padName = (id) => id.replace(/\s*\(.*$/, '').replace(/^[0-9a-f]{4}-[0-9a-f]{4}-/i, '').trim() || 'Controller';

/**
 * A Bluetooth or USB gamepad. It gives games exactly what the touch controller
 * gives them, so no game needs to know which one is used.
 *
 * It counts as connected from its first button press: browsers only show a pad
 * then, and some phones list parts that are not gamepads at all.
 *
 * Events: 'change' (connected or not), 'system' (start or view pressed).
 */
export class PhysicalPad extends EventTarget {
  constructor(list = () => navigator.getGamepads?.() ?? []) {
    super();
    this.list = list;
    this.used = new Set();
    this.index = null;
    /** Whether a game wants the input; otherwise it moves through the menus. */
    this.isPlaying = () => false;
    this.forget();
  }

  forget() {
    this.state = { amount: {}, left: [0, 0], right: [0, 0] };
    this.pressed = new Set();
    this.released = new Set();
    this.muted = new Set();
  }

  get connected() {
    return this.index !== null;
  }

  /** Watches for gamepads, and calls `menu` every frame while nothing is being played, `playing` while a game is. */
  start(menu, playing) {
    const tick = () => {
      this.sample();
      if (this.connected) {
        for (const key of SYSTEM) if (this.pressed.delete(key)) this.dispatchEvent(Object.assign(new Event('system'), { key }));
        if (this.isPlaying()) playing();
        else menu(this);
      }
      const any = [...this.list()].some(Boolean);
      this.request = any || this.connected ? requestAnimationFrame(tick) : null;
    };
    const wake = () => {
      // Look at once: on a slow phone a short press is over by the next frame.
      this.sample();
      this.request ??= requestAnimationFrame(tick);
    };
    window.addEventListener('gamepadconnected', wake);
    window.addEventListener('gamepaddisconnected', wake);
    wake();
  }

  /** The pad in use: the one that was pressed last. */
  choose(pads) {
    for (const pad of pads) {
      if (!pad.buttons.some((button) => button.pressed)) continue;
      this.used.add(pad.index);
      if (pad.index !== this.index && !pads.some((other) => other.index === this.index && other.buttons.some((button) => button.pressed))) return pad;
    }
    return pads.find((pad) => pad.index === this.index) ?? pads.find((pad) => this.used.has(pad.index)) ?? null;
  }

  sample() {
    const pads = [...this.list()].filter((pad) => pad?.connected);
    for (const index of this.used) if (!pads.some((pad) => pad.index === index)) this.used.delete(index);
    const pad = this.choose(pads);
    const index = pad?.index ?? null;
    if (index !== this.index) {
      this.index = index;
      this.name = pad ? padName(pad.id) : null;
      this.pad = pad;
      this.forget();
      // The press that woke the pad up should not also fire a shot.
      if (pad) this.muted = new Set(Object.keys(readPad(pad).amount));
      this.dispatchEvent(new Event('change'));
    }
    if (!pad) return;
    this.pad = pad;
    const playing = this.isPlaying();
    const next = readPad(pad);
    if (playing !== this.wasPlaying) {
      // A button held while a menu opens or closes does nothing until let go.
      this.wasPlaying = playing;
      this.pressed.clear();
      this.released.clear();
      this.muted = new Set(Object.keys(next.amount));
    }
    for (const key of this.muted) {
      if (key in next.amount) delete next.amount[key];
      else this.muted.delete(key);
    }
    for (const key in next.amount) if (!(key in this.state.amount)) this.pressed.add(key);
    for (const key in this.state.amount) if (!(key in next.amount)) this.released.add(key);
    this.state = next;
  }

  /** The same kind of frame as PadRouter.takeFrame, in the words of one scheme. */
  takeFrame(scheme, seconds = 0) {
    this.sample();
    const words = SCHEMES[scheme];
    const action = (key) => (words[key] ?? words[SAME_AS[key]])?.[0];
    const amount = {};
    for (const key in this.state.amount) {
      const name = action(key);
      if (name) amount[name] = Math.max(amount[name] ?? 0, this.state.amount[key]);
    }
    const held = new Set(Object.keys(amount));
    const list = (keys) => new Set([...keys].filter((key) => !SYSTEM.has(key)).map(action).filter(Boolean));
    const turn = stick(...this.state.right);
    const frame = {
      move: stick(...this.state.left),
      steer: stick(this.state.left[0], 0).x,
      turn: { x: turn.x, y: turn.y },
      look: turnToLook(turn, seconds),
      held,
      amount,
      pressed: list(this.pressed),
      // Letting go of the trigger while the shoulder button is down is no release.
      released: new Set([...list(this.released)].filter((name) => !held.has(name))),
      touches: 0,
    };
    this.pressed = new Set([...this.pressed].filter((key) => SYSTEM.has(key)));
    this.released.clear();
    return frame;
  }

  /** Presses since the last call, for the menus. */
  takePresses() {
    const presses = this.pressed;
    this.pressed = new Set();
    this.released.clear();
    return presses;
  }

  rumble(kind) {
    const [strongMagnitude, weakMagnitude, duration] = RUMBLE[kind] ?? RUMBLE.tap;
    this.pad?.vibrationActuator?.playEffect?.('dual-rumble', { duration, strongMagnitude, weakMagnitude }).catch(() => {});
  }
}

/** The one the whole app shares. */
export const physicalPad = new PhysicalPad();
