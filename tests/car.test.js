import { describe, expect, it } from 'vitest';
import { CarRouter, controlsUnder } from '../src/gamepad/CarRouter.js';
import { steerFromTilt } from '../src/gamepad/tilt.js';
import { CAR_BUTTONS } from '../src/gamepad/layout.js';
import { CarBody } from '../src/games/car-test/CarBody.js';
import { carTogether, TogetherTimer } from '../src/engine/Checklist.js';
import { GAMES } from '../src/games/index.js';

const drive = (car, seconds, held = [], steer = 0) => {
  for (let time = 0; time < seconds; time += 1 / 60) car.update(1 / 60, { steer, held: new Set(held) });
  return car;
};

describe('driving', () => {
  it('gas speeds up to a limit and boost goes beyond it', () => {
    const car = drive(new CarBody(), 12, ['gas']);
    expect(car.forward).toBeGreaterThan(45);
    expect(car.forward).toBeLessThanOrEqual(50);
    drive(car, 2, ['gas', 'boost']);
    expect(car.forward).toBeGreaterThan(55);
    expect(car.boost).toBeLessThan(0.3);
  });

  it('an empty boost needs letting go', () => {
    const car = drive(new CarBody(), 3, ['gas']);
    drive(car, 4, ['gas', 'boost']);
    expect(car.boosting).toBe(false);
    drive(car, 1, ['gas']);
    drive(car, 0.1, ['gas', 'boost']);
    expect(car.boosting).toBe(true);
  });

  it('the brake stops, then reverses', () => {
    const car = drive(new CarBody(), 3, ['gas']);
    drive(car, 1.2, ['brake']);
    expect(car.forward).toBeLessThan(2);
    drive(car, 2, ['brake']);
    expect(car.forward).toBeLessThan(-5);
  });

  it('steering right turns right, and the other way in reverse', () => {
    // Heading 0 faces +z, where right is -x.
    const car = drive(new CarBody(), 2, ['gas'], 1);
    expect(car.heading).toBeLessThan(-0.5);
    expect(car.x).toBeLessThan(-1);
    const back = drive(new CarBody(), 2, ['brake'], 1);
    expect(back.heading).toBeGreaterThan(0.2);
  });

  it('a parked car does not spin', () => {
    expect(Math.abs(drive(new CarBody(), 2, [], 1).heading)).toBeLessThan(0.01);
  });

  it('slides sideways when drifting, and hardly at all when not', () => {
    const gripping = drive(drive(new CarBody(), 4, ['gas']), 0.6, ['gas'], 1);
    const drifting = drive(drive(new CarBody(), 4, ['gas']), 0.6, ['gas', 'drift'], 1);
    expect(Math.abs(drifting.sideways)).toBeGreaterThan(Math.abs(gripping.sideways) * 2);
  });

  it('the barrier keeps the car on the road and slows it', () => {
    const car = new CarBody({ x: 7, heading: Math.PI / 4 });
    car.forward = 30;
    const hit = car.stayOn({ x: 0, z: 0, sx: 1, sz: 0, heading: 0 }, 6, 1 / 60);
    expect(hit).toBeGreaterThan(5);
    expect(car.x).toBeCloseTo(6);
    expect(car.forward).toBeLessThan(30);
    const outward = Math.sin(car.heading) * car.forward + Math.cos(car.heading) * car.sideways;
    expect(outward).toBeLessThanOrEqual(0.01);
  });
});

it('gas gets you away from a head-on crash', () => {
  const car = new CarBody({ x: 5.9, heading: Math.PI / 2 });
  for (let i = 0; i < 180; i += 1) {
    car.update(1 / 60, { steer: 0, held: new Set(['gas']) });
    car.stayOn({ x: 0, z: 0, sx: 1, sz: 0, heading: 0 }, 6, 1 / 60);
  }
  expect(Math.abs(car.forward)).toBeGreaterThan(8);
  expect(car.x).toBeLessThanOrEqual(6.001);
});

describe('car touches', () => {
  const pad = () => {
    const router = new CarRouter();
    for (const [id, x] of [['left', 0], ['right', 100], ['brake', 300], ['gas', 400], ['drift', 500], ['horn', 600]]) router.places.set(id, { x, y: 0, r: 40 });
    return router;
  };

  it('steers, drives and drifts with two thumbs', () => {
    const router = pad();
    router.down(1, 'right');
    router.down(2, 'gas');
    router.move(2, 500, 0);
    const input = router.takeFrame();
    expect(input.steer).toBe(1);
    expect([...input.held].sort()).toEqual(['drift', 'gas', 'right']);
    expect(carTogether(input)).toBe(true);
  });

  it('sliding back to gas ends the drift but not the gas', () => {
    const router = pad();
    router.down(1, 'gas');
    router.move(1, 500, 0);
    router.takeFrame();
    router.move(1, 400, 0);
    const input = router.takeFrame();
    expect([...input.held]).toEqual(['gas']);
    expect([...input.released]).toEqual(['drift']);
    expect(input.pressed.size).toBe(0);
  });

  it('a steering thumb can slide across, and never honks by accident', () => {
    expect(controlsUnder('left', 'right')).toEqual(['right']);
    expect(controlsUnder('left', 'horn')).toEqual(['left']);
    expect(controlsUnder('gas', 'brake')).toEqual(['brake']);
    expect(controlsUnder('horn', 'gas')).toEqual(['horn']);
  });

  it('a quick tap is not lost, and a pause lets go', () => {
    const router = pad();
    router.down(1, 'camera');
    router.up(1);
    expect(router.takeFrame().pressed.has('camera')).toBe(true);
    router.down(1, 'gas');
    router.releaseAll();
    expect(router.takeFrame().held.size).toBe(0);
  });
});

describe('tilt steering', () => {
  // A phone held sideways with its top to the left: gravity reads along +x.
  const held = (degrees, lean = 0) => {
    const turn = (degrees * Math.PI) / 180;
    const back = (lean * Math.PI) / 180;
    return { x: 9.8 * Math.cos(turn) * Math.cos(back), y: 9.8 * Math.sin(turn), z: 9.8 * Math.cos(turn) * Math.sin(back) };
  };

  it('is straight when level, and ignores a tiny wobble', () => {
    expect(steerFromTilt(held(0), 90)).toBeCloseTo(0);
    expect(steerFromTilt(held(1), 90)).toBeCloseTo(0);
  });

  it('turning the phone clockwise steers right, whichever way up it is', () => {
    expect(steerFromTilt(held(15), 90)).toBeGreaterThan(0.4);
    expect(steerFromTilt(held(-15), 90)).toBeLessThan(-0.4);
    const upsideDown = ({ x, y, z }) => ({ x: -x, y: -y, z });
    expect(steerFromTilt(upsideDown(held(15)), 270)).toBeCloseTo(steerFromTilt(held(15), 90));
  });

  it('works with the phone leaning back, and sensitivity changes it', () => {
    expect(steerFromTilt(held(15, 50), 90)).toBeCloseTo(steerFromTilt(held(15), 90));
    expect(steerFromTilt(held(8), 90, 2)).toBeGreaterThan(steerFromTilt(held(8), 90, 1));
    expect(steerFromTilt(held(80), 90)).toBe(1);
  });
});

it('the together check needs a moment of all three', () => {
  const timer = new TogetherTimer(carTogether);
  const input = { steer: 1, held: new Set(['gas', 'drift']) };
  expect(timer.update(0.3, input)).toBe(false);
  timer.update(0.1, { steer: 0, held: new Set(['gas']) });
  timer.update(0.3, input);
  expect(timer.update(0.4, input)).toBe(true);
});

it('car buttons are big enough on a 360 px high phone, gas the biggest', () => {
  const gas = CAR_BUTTONS.find(({ id }) => id === 'gas');
  for (const button of CAR_BUTTONS) {
    expect(button.size * 3.6).toBeGreaterThan(44);
    if (button !== gas) expect(button.size).toBeLessThan(gas.size);
  }
});

it('every game names a known controller and at most ten players', () => {
  for (const game of GAMES) {
    expect(['shooter', 'car']).toContain(game.controls);
    expect(game.maxPlayers).toBeGreaterThan(0);
    expect(game.maxPlayers).toBeLessThanOrEqual(10);
  }
});
