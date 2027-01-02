import { describe, expect, it } from 'vitest';
import { Player } from '../src/games/last-don/Player.js';
import { BOXES, SOLDIER, START } from '../src/games/last-don/map.js';

const input = ({ x = 0, y = 0, sprint = false, pressed = [], held = [] } = {}) => ({ move: { x, y, sprint }, pressed: new Set(pressed), held: new Set(held) });
const walk = (player, seconds, controls) => {
  let steps = 0;
  for (let i = 0; i < seconds * 60; i += 1) steps += player.update(1 / 60, input(controls), 0).steps;
  return steps;
};

describe('Last Don: the harbour corner', () => {
  it('starts on open ground, in sight of the soldier', () => {
    for (const place of [START, SOLDIER]) {
      expect(BOXES.some((box) => Math.abs(place.x - box.x) < box.w / 2 + 0.34 && Math.abs(place.z - box.z) < box.d / 2 + 0.34)).toBe(false);
    }
    expect(Math.hypot(START.x - SOLDIER.x, START.z - SOLDIER.z)).toBeGreaterThan(4);
  });

  it('walks, runs faster, and takes steps', () => {
    const slow = new Player();
    const steps = walk(slow, 1, { y: 1 });
    const fast = new Player();
    walk(fast, 1, { y: 1, sprint: true });
    expect(steps).toBeGreaterThan(2);
    expect(START.z - fast.position.z).toBeGreaterThan((START.z - slow.position.z) * 1.4);
  });

  it('nobody can leave the corner or fall into the water, whichever way they run', () => {
    for (let turn = 0; turn < 16; turn += 1) {
      const player = new Player();
      player.yaw = (turn / 16) * Math.PI * 2;
      for (let i = 0; i < 900; i += 1) player.update(1 / 20, input({ y: 1, sprint: true, x: Math.sin(i / 40), pressed: i % 25 === 0 ? ['jump'] : [] }), 0);
      const { x, y, z } = player.position;
      expect(x).toBeGreaterThan(-6.9);
      expect(x).toBeLessThan(6.8);
      expect(z).toBeGreaterThan(-8.2);
      expect(z).toBeLessThan(12.3);
      expect(y).toBeGreaterThanOrEqual(0);
    }
  });

  it('crouching lowers the eyes, and jumping stands up again', () => {
    const player = new Player();
    player.update(1 / 60, input({ pressed: ['crouch'] }), 0);
    walk(player, 1, {});
    expect(player.eye).toBeLessThan(1.25);
    player.update(1 / 60, input({ pressed: ['jump'] }), 0);
    walk(player, 1, {});
    expect(player.eye).toBeGreaterThan(1.65);
  });
});
