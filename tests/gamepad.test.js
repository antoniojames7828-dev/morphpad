import { describe, expect, it } from 'vitest';
import { PadRouter } from '../src/gamepad/PadRouter.js';
import { stickVector, knobOffset } from '../src/gamepad/stick.js';
import { headingDelta } from '../src/gamepad/Compass.js';
import { PAD_BUTTONS, SCHEMES } from '../src/gamepad/layout.js';

const router = () => Object.assign(new PadRouter({ aimButtons: ['fire', 'aim'] }), { radius: { stick: 50, turn: 50 } });

describe('move, look and fire together', () => {
  it('keeps three fingers independent', () => {
    const pad = router();
    pad.down(1, 'stick', 100, 300);
    pad.down(2, 'look', 500, 200);
    pad.down(3, 'fire', 700, 300);
    pad.move(1, 100, 250);
    pad.move(2, 520, 190);
    const frame = pad.takeFrame();
    expect(frame.move.y).toBeCloseTo(1);
    expect(frame.look).toEqual({ x: 20, y: -10 });
    expect(frame.held.has('fire')).toBe(true);
    expect(frame.touches).toBe(3);
  });

  it('works with two thumbs: dragging the fire button aims', () => {
    const pad = router();
    pad.down(1, 'stick', 100, 300);
    pad.move(1, 150, 300);
    pad.down(2, 'fire', 700, 300);
    pad.move(2, 690, 300);
    pad.move(2, 660, 295);
    const frame = pad.takeFrame();
    expect(frame.move.x).toBeCloseTo(1);
    expect(frame.look).toEqual({ x: -30, y: -5 });
    expect(frame.held.has('fire')).toBe(true);
  });

  it('lifting one finger leaves the others alone', () => {
    const pad = router();
    pad.down(1, 'stick', 100, 300);
    pad.move(1, 100, 250);
    pad.down(2, 'look', 500, 200);
    pad.down(3, 'fire', 700, 300);
    pad.up(2);
    const frame = pad.takeFrame();
    expect(frame.move.y).toBeCloseTo(1);
    expect(frame.held.has('fire')).toBe(true);
  });
});

describe('buttons', () => {
  it('does not lose a tap shorter than a frame', () => {
    const pad = router();
    pad.down(1, 'jump', 0, 0);
    pad.up(1);
    const frame = pad.takeFrame();
    expect([...frame.pressed]).toEqual(['jump']);
    expect([...frame.released]).toEqual(['jump']);
    expect(pad.takeFrame().pressed.size).toBe(0);
  });

  it('a wobbling thumb does not disturb the aim', () => {
    const pad = router();
    pad.down(1, 'fire', 700, 300);
    pad.move(1, 704, 303);
    expect(pad.takeFrame().look).toEqual({ x: 0, y: 0 });
  });

  it('buttons that do not aim never turn the view', () => {
    const pad = router();
    pad.down(1, 'jump', 700, 300);
    pad.move(1, 600, 200);
    expect(pad.takeFrame().look).toEqual({ x: 0, y: 0 });
  });

  it('a second finger cannot steal the stick', () => {
    const pad = router();
    pad.down(1, 'stick', 100, 300);
    expect(pad.down(2, 'stick', 150, 300)).toBe(false);
    pad.up(2);
    expect(pad.fingerOn('stick')).not.toBeNull();
  });

  it('a pause lets go of everything', () => {
    const pad = router();
    pad.down(1, 'stick', 100, 300);
    pad.move(1, 100, 250);
    pad.down(2, 'fire', 700, 300);
    pad.releaseAll();
    const frame = pad.takeFrame();
    expect(frame.move).toMatchObject({ x: 0, y: 0 });
    expect(frame.held.size).toBe(0);
    expect(frame.pressed.size).toBe(0);
  });
});

describe('stick', () => {
  it('ignores the dead zone and never goes past full speed', () => {
    expect(stickVector(3, 3, 50)).toEqual({ x: 0, y: 0, sprint: false });
    const far = stickVector(200, -200, 50);
    expect(Math.hypot(far.x, far.y)).toBeCloseTo(1);
  });

  it('runs at full push forward, and walks below that', () => {
    expect(stickVector(0, -50, 50).sprint).toBe(true);
    expect(stickVector(0, -40, 50).sprint).toBe(false);
    expect(stickVector(0, 50, 50).sprint).toBe(false);
  });

  it('keeps the knob inside the ring', () => {
    const knob = knobOffset(300, 400, 50);
    expect(Math.hypot(knob.x, knob.y)).toBeCloseTo(50);
  });
});

describe('right stick', () => {
  it('turns the view for as long as it is held, and quicker at the edge', () => {
    const pad = router();
    pad.down(1, 'turn', 600, 300);
    pad.move(1, 625, 300);
    const half = pad.takeFrame(1 / 60).look.x;
    expect(half).toBeGreaterThan(0);
    expect(pad.takeFrame(1 / 60).look.x).toBeCloseTo(half);
    pad.move(1, 650, 300);
    expect(pad.takeFrame(1 / 60).look.x).toBeGreaterThan(half * 2);
    pad.up(1);
    expect(pad.takeFrame(1 / 60).look.x).toBe(0);
  });

  it('works with the left stick, LB and RB at the same time', () => {
    const pad = router();
    pad.down(1, 'stick', 100, 300);
    pad.move(1, 100, 250);
    pad.down(2, 'turn', 600, 300);
    pad.move(2, 600, 260);
    pad.down(3, 'fire', 700, 60);
    pad.down(4, 'aim', 40, 60);
    const frame = pad.takeFrame(1 / 60);
    expect(frame.move.y).toBeCloseTo(1);
    expect(frame.look.y).toBeLessThan(0);
    expect([...frame.held].sort()).toEqual(['aim', 'fire']);
    expect(frame.touches).toBe(4);
  });
});

describe('layout', () => {
  it('no two buttons overlap', () => {
    for (const a of PAD_BUTTONS) {
      for (const b of PAD_BUTTONS) {
        if (a === b || a.side !== b.side) continue;
        const beside = Math.abs(a.x - b.x) >= (a.width + b.width) / 2;
        const above = Math.abs(a.y - b.y) >= (a.height + b.height) / 2;
        const round = Math.hypot(a.x - b.x, a.y - b.y) >= (a.width + b.width) / 2;
        expect(beside || above || round, `${a.key} and ${b.key}`).toBe(true);
      }
    }
  });

  it('every button is big enough on a 360 px high phone', () => {
    for (const { key, width, height } of PAD_BUTTONS) {
      expect(width * 3.6, key).toBeGreaterThan(44);
      expect(height * 3.6, key).toBeGreaterThan(44);
    }
  });

  it('every kind of game gives every button its own job and word', () => {
    for (const scheme of Object.values(SCHEMES)) {
      const actions = PAD_BUTTONS.map(({ key }) => scheme[key][0]);
      expect(new Set(actions).size).toBe(PAD_BUTTONS.length);
      for (const { key } of PAD_BUTTONS) expect(scheme[key][1].length).toBeGreaterThan(2);
    }
  });

  it('the buttons do what was asked for', () => {
    const jobs = (scheme) => Object.fromEntries(Object.entries(SCHEMES[scheme]).map(([key, job]) => [key, Array.isArray(job) ? job[0] : job]));
    expect(jobs('shooter')).toMatchObject({ rb: 'fire', lb: 'aim', a: 'jump', b: 'crouch', x: 'reload', y: 'swap' });
    expect(jobs('car')).toMatchObject({ rb: 'gas', lb: 'brake', a: 'boost', b: 'drift', x: 'horn', y: 'camera' });
  });
});

it('the compass turns the short way round', () => {
  expect(headingDelta(350, 10)).toBe(20);
  expect(headingDelta(10, 350)).toBe(-20);
  expect(headingDelta(0, -90)).toBe(-90);
});
