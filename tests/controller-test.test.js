import { describe, expect, it } from 'vitest';
import { Weapon } from '../src/games/controller-test/Weapon.js';
import { pushOut, groundUnder } from '../src/games/controller-test/physics.js';
import { DynamicResolution } from '../src/engine/DynamicResolution.js';

const rifle = () => new Weapon({ name: 'Rifle', magazine: 30, reserve: 40, interval: 0.1, reloadTime: 1, modes: ['auto', 'burst', 'single'], kick: 0 });
const run = (weapon, seconds, trigger) => {
  let shots = 0;
  for (let time = 0; time < seconds - 1e-9; time += 0.02) shots += weapon.update(0.02, { held: trigger, pressed: trigger && time === 0 });
  return shots;
};

describe('weapon', () => {
  it('auto fires at once, then every 0.1 s while held', () => expect(run(rifle(), 1, true)).toBe(11));

  it('burst fires three and single fires one', () => {
    const weapon = rifle();
    weapon.nextMode();
    expect(run(weapon, 1, true)).toBe(3);
    weapon.nextMode();
    run(weapon, 1, false);
    expect(run(weapon, 1, true)).toBe(1);
  });

  it('a tap shorter than a frame still fires', () => {
    expect(rifle().update(0.016, { held: false, pressed: true })).toBe(1);
  });

  it('reloads from the reserve, and by itself when empty', () => {
    const weapon = rifle();
    weapon.ammo = 0;
    weapon.update(0.02, { held: true, pressed: true });
    expect(weapon.reloading).toBeGreaterThan(0);
    run(weapon, 1.1, false);
    expect([weapon.ammo, weapon.reserve]).toEqual([30, 10]);
  });
});

describe('solid boxes', () => {
  const boxes = [{ x: 0, z: 0, w: 2, d: 2, h: 1 }];

  it('stop the player at the side', () => {
    const position = { x: 1.2, y: 0, z: 0 };
    pushOut(position, 0.4, boxes);
    expect(position.x).toBeCloseTo(1.4);
  });

  it('can be stood on', () => {
    const position = { x: 0.5, y: 1, z: 0 };
    pushOut(position, 0.4, boxes);
    expect(position.x).toBe(0.5);
    expect(groundUnder(0.5, 0, 1, boxes)).toBe(1);
    expect(groundUnder(0.5, 0, 0, boxes)).toBe(0);
  });
});

describe('dynamic resolution', () => {
  const play = (resolution, fps, seconds) => {
    for (let i = 0; i < fps * seconds; i += 1) resolution.update(1.0001 / fps);
  };

  it('drops to 0.65 when slow and recovers when fast', () => {
    const resolution = new DynamicResolution();
    play(resolution, 30, 10);
    expect(resolution.scale).toBeCloseTo(0.65);
    play(resolution, 60, 60);
    expect(resolution.scale).toBe(1);
  });
});
