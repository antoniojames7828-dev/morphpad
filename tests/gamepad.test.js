import { describe, expect, it } from 'vitest';
import { TouchRouter } from '../src/gamepad/TouchRouter.js';
import { stickVector, knobOffset } from '../src/gamepad/stick.js';
import { headingDelta } from '../src/gamepad/Compass.js';
import { SHOOTER_BUTTONS, CAR_BUTTONS } from '../src/gamepad/layout.js';

const router = () => new TouchRouter({ stickRadius: 50, aimButtons: ['fire', 'aim'] });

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
    expect(pad.stickFinger).toBe(1);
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

  it('runs only when pushed well past the ring and forward', () => {
    expect(stickVector(0, -50, 50).sprint).toBe(false);
    expect(stickVector(0, -70, 50).sprint).toBe(true);
    expect(stickVector(0, 70, 50).sprint).toBe(false);
  });

  it('keeps the knob inside the ring', () => {
    const knob = knobOffset(300, 400, 50);
    expect(Math.hypot(knob.x, knob.y)).toBeCloseTo(50);
  });
});

describe('layout', () => {
  it('no two buttons overlap', () => {
    for (const buttons of [SHOOTER_BUTTONS, CAR_BUTTONS]) for (const a of buttons) {
      for (const b of buttons) {
        if (a === b || a.side !== b.side) continue;
        expect(Math.hypot(a.x - b.x, a.y - b.y), `${a.id} and ${b.id}`).toBeGreaterThan((a.size + b.size) / 2);
      }
    }
  });

  it('fire is the largest button and all are big enough on a 360 px high phone', () => {
    const fire = SHOOTER_BUTTONS.find((button) => button.id === 'fire');
    for (const button of SHOOTER_BUTTONS) {
      if (button !== fire) expect(button.size).toBeLessThan(fire.size);
      expect(button.size * 3.6).toBeGreaterThan(44);
    }
  });
});

it('the compass turns the short way round', () => {
  expect(headingDelta(350, 10)).toBe(20);
  expect(headingDelta(10, 350)).toBe(-20);
  expect(headingDelta(0, -90)).toBe(-90);
});
