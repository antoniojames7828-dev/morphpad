import { describe, expect, it } from 'vitest';
import { pickQuality } from '../src/engine/quality.js';
import { DynamicResolution } from '../src/engine/DynamicResolution.js';
import { AutoFire } from '../src/engine/AutoFire.js';
import { Weapon } from '../src/games/controller-test/Weapon.js';

describe('starting at the right quality', () => {
  it('a fast phone starts sharp, a slower one less sharp, a slow one simpler', () => {
    expect(pickQuality(8)).toEqual({ scale: 1, simple: false });
    expect(pickQuality(22)).toEqual({ scale: 0.85, simple: false });
    // 13 to 29 FPS, as measured on the owner's phone.
    expect(pickQuality(1000 / 29)).toMatchObject({ scale: 0.65 });
    expect(pickQuality(1000 / 20)).toEqual({ scale: 0.65, simple: true });
    expect(pickQuality(0)).toEqual({ scale: 1, simple: false });
  });

  it('a game that is far too slow is fixed within two seconds', () => {
    const resolution = new DynamicResolution();
    let time = 0;
    while (resolution.scale > 0.66 && time < 10) {
      resolution.update(1 / 20);
      time += 1 / 20;
    }
    expect(time).toBeLessThan(2);
  });

  it('starts from what worked last time', () => {
    expect(new DynamicResolution({ scale: 0.7 }).scale).toBe(0.7);
    expect(new DynamicResolution({ scale: undefined }).scale).toBe(1);
  });
});

describe('auto-fire', () => {
  const run = (auto, frames, input) => { let fired = 0; for (let i = 0; i < frames; i += 1) fired += auto.update(1 / 60, input); return fired; };
  it('fires only when switched on and resting on a target', () => {
    expect(run(new AutoFire(), 60, { on: false, onTarget: true })).toBe(0);
    expect(run(new AutoFire(), 60, { on: true, onTarget: false })).toBe(0);
    expect(run(new AutoFire(), 60, { on: true, onTarget: true })).toBeGreaterThan(45);
  });
  it('sweeping past a target does not fire', () => {
    const auto = new AutoFire();
    expect(run(auto, 5, { on: true, onTarget: true })).toBe(0);
    run(auto, 1, { on: true, onTarget: false });
    expect(run(auto, 5, { on: true, onTarget: true })).toBe(0);
  });
  it('works for a pistol that needs a press for each shot', () => {
    const pistol = new Weapon({ magazine: 12, reserve: 12, interval: 0.14, reloadTime: 1, modes: ['single'], kick: 0 });
    let shots = 0;
    for (let i = 0; i < 60; i += 1) shots += pistol.update(1 / 60, { held: true, pressed: true });
    expect(shots).toBeGreaterThan(5);
    expect(shots).toBeLessThan(9);
  });
});
