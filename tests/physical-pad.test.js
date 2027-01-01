import { beforeEach, describe, expect, it } from 'vitest';
import { PhysicalPad, padName, readPad } from '../src/gamepad/PhysicalPad.js';
import { nextIn } from '../src/gamepad/PadMenu.js';
import { CarBody } from '../src/games/car-test/CarBody.js';

const ORDER = ['a', 'b', 'x', 'y', 'lb', 'rb', 'lt', 'rt', 'view', 'start', 'ls', 'rs', 'up', 'down', 'left', 'right', 'home'];
const fake = (index = 0, id = 'Test pad (STANDARD GAMEPAD Vendor: 045e Product: 02fd)') => ({
  index, id, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: ORDER.map(() => ({ pressed: false, value: 0 })),
});
const press = (pad, key, value = 1) => { pad.buttons[ORDER.indexOf(key)] = { pressed: value > 0.1, value }; };

let pads;
let physical;
let playing;
beforeEach(() => {
  pads = [null, null];
  playing = true;
  physical = new PhysicalPad(() => pads);
  physical.isPlaying = () => playing;
});
/** Plugs a pad in and wakes it up with a press. */
const wake = (pad = fake()) => {
  pads[pad.index] = pad;
  press(pad, 'a');
  physical.sample();
  press(pad, 'a', 0);
  physical.takeFrame('shooter');
  return pad;
};

describe('connecting', () => {
  it('counts from the first press, and that press does nothing else', () => {
    const changes = [];
    physical.addEventListener('change', () => changes.push(physical.connected));
    const pad = fake();
    pads[0] = pad;
    physical.sample();
    expect(physical.connected).toBe(false);
    press(pad, 'rb');
    expect(physical.takeFrame('shooter').held.size).toBe(0);
    expect(physical.connected).toBe(true);
    expect(physical.name).toBe('Test pad');
    press(pad, 'rb', 0);
    physical.sample();
    press(pad, 'rb');
    expect(physical.takeFrame('shooter').pressed.has('fire')).toBe(true);
    pads[0] = null;
    physical.sample();
    expect(changes).toEqual([true, false]);
    expect(physical.takeFrame('shooter').held.size).toBe(0);
  });

  it('with two pads, the one pressed last is used, and it falls back to the other', () => {
    const first = wake(fake(0, 'First'));
    const second = fake(1, 'Second');
    pads[1] = second;
    physical.sample();
    expect(physical.name).toBe('First');
    press(second, 'x');
    physical.sample();
    expect(physical.name).toBe('Second');
    pads[1] = null;
    physical.sample();
    expect(physical.name).toBe('First');
    expect(first.connected).toBe(true);
  });

  it('names are shown without the small print', () => {
    expect(padName('Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b13)')).toBe('Xbox Wireless Controller');
    expect(padName('054c-0ce6-DualSense Wireless Controller')).toBe('DualSense Wireless Controller');
    expect(padName('')).toBe('Controller');
  });
});

describe('same actions as the touch buttons', () => {
  it('in the shooter', () => {
    const pad = wake();
    const jobs = { rb: 'fire', rt: 'fire', lb: 'aim', lt: 'aim', a: 'jump', b: 'crouch', x: 'reload', y: 'swap', up: 'stand', down: 'kneel', left: 'mode', right: 'grenade' };
    for (const [key, action] of Object.entries(jobs)) {
      press(pad, key);
      const frame = physical.takeFrame('shooter');
      expect([...frame.pressed], key).toEqual([action]);
      expect([...frame.held], key).toEqual([action]);
      press(pad, key, 0);
      expect([...physical.takeFrame('shooter').released], key).toEqual([action]);
    }
  });

  it('in the car', () => {
    const pad = wake();
    for (const [key, action] of Object.entries({ rb: 'gas', rt: 'gas', lb: 'brake', lt: 'brake', a: 'boost', b: 'drift', x: 'horn', y: 'camera' })) {
      press(pad, key);
      expect([...physical.takeFrame('car').held], key).toEqual([action]);
      press(pad, key, 0);
      physical.takeFrame('car');
    }
  });

  it('sticks move, run, look and steer, and a worn stick does not drift', () => {
    const pad = wake();
    pad.axes = [0.1, -0.08, 0.09, 0.05];
    let frame = physical.takeFrame('shooter', 1 / 60);
    expect([frame.move.x, frame.move.y, frame.look.x, frame.look.y]).toEqual([0, 0, 0, 0]);
    pad.axes = [0, -0.95, 0.9, 0];
    frame = physical.takeFrame('shooter', 1 / 60);
    expect(frame.move.y).toBeCloseTo(1);
    expect(frame.move.sprint).toBe(true);
    expect(frame.look.x).toBeGreaterThan(5);
    pad.axes = [0, -0.5, 0, 0];
    expect(physical.takeFrame('shooter').move.sprint).toBe(false);
    pad.axes = [-1, 0.3, 0, 0];
    expect(physical.takeFrame('car').steer).toBeCloseTo(-1);
  });

  it('everything works at once', () => {
    const pad = wake();
    pad.axes = [0, -1, 1, 0];
    for (const key of ['rt', 'lt', 'a']) press(pad, key);
    const frame = physical.takeFrame('shooter', 1 / 60);
    expect([...frame.held].sort()).toEqual(['aim', 'fire', 'jump']);
    expect(frame.move.y).toBeCloseTo(1);
    expect(frame.look.x).toBeGreaterThan(0);
  });

  it('a half-pulled trigger drives slower', () => {
    const pad = wake();
    press(pad, 'rt', 0.5);
    const { held, amount } = physical.takeFrame('car');
    expect(amount.gas).toBe(0.5);
    const drive = (input) => { const car = new CarBody(); for (let i = 0; i < 900; i += 1) car.update(1 / 60, { steer: 0, ...input }); return car.forward; };
    const half = drive({ held, amount });
    expect(half).toBeGreaterThan(15);
    expect(half).toBeLessThan(drive({ held }) * 0.65);
  });

  it('pads that report the d-pad as axes work too', () => {
    const pad = { ...fake(), mapping: '', buttons: ORDER.slice(0, 12).map(() => ({ pressed: false, value: 0 })), axes: [0, 0, 0, 0, 0, 0, -1, 1] };
    expect(Object.keys(readPad(pad).amount).sort()).toEqual(['down', 'left']);
  });
});

describe('games and menus', () => {
  it('a button held while a menu closes does nothing until let go', () => {
    const pad = wake();
    playing = false;
    physical.sample();
    press(pad, 'a');
    physical.sample();
    expect([...physical.takePresses()]).toEqual(['a']);
    playing = true;
    expect(physical.takeFrame('shooter').held.size).toBe(0);
    press(pad, 'a', 0);
    physical.takeFrame('shooter');
    press(pad, 'a');
    expect(physical.takeFrame('shooter').pressed.has('jump')).toBe(true);
  });

  it('a game never swallows Start', () => {
    const pad = wake();
    press(pad, 'start');
    expect(physical.takeFrame('shooter').pressed.size).toBe(0);
    expect(physical.pressed.has('start')).toBe(true);
  });

  it('moving picks the nearest thing in that direction', () => {
    const boxes = [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 0, y: 60 }, { x: 210, y: 4 }];
    expect(nextIn(boxes[0], boxes, 'right')).toBe(1);
    expect(nextIn(boxes[1], boxes, 'right')).toBe(3);
    expect(nextIn(boxes[0], boxes, 'down')).toBe(2);
    expect(nextIn(boxes[0], boxes, 'up')).toBe(-1);
    // From the last button of a row, right does not jump to a tick-box rows above.
    expect(nextIn({ x: 300, y: 300 }, [{ x: 360, y: 100 }], 'right')).toBe(-1);
  });
});
