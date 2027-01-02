import { describe, expect, it } from 'vitest';
import { Player } from '../src/games/last-don/Player.js';
import { Patrol } from '../src/games/last-don/Patrol.js';
import { OPERATORS } from '../src/games/last-don/operators.js';
import { BOXES, POST, RETURN, ROUND, START } from '../src/games/last-don/map.js';

const input = ({ x = 0, y = 0, sprint = false, pressed = [], held = [] } = {}) => ({ move: { x, y, sprint }, pressed: new Set(pressed), held: new Set(held) });
const walk = (player, seconds, controls) => {
  let steps = 0;
  for (let i = 0; i < seconds * 60; i += 1) steps += player.update(1 / 60, input(controls), 0).steps;
  return steps;
};

describe('Last Don: the harbour corner', () => {
  it('starts on open ground, in sight of the soldier', () => {
    for (const place of [START, POST, RETURN]) {
      expect(BOXES.some((box) => Math.abs(place.x - box.x) < box.w / 2 + 0.34 && Math.abs(place.z - box.z) < box.d / 2 + 0.34 && (box.y ?? 0) < 1.8)).toBe(false);
    }
    expect(Math.hypot(START.x - POST.x, START.z - POST.z)).toBeGreaterThan(4);
  });

  it('walks, runs faster, and takes steps', () => {
    const slow = new Player();
    const steps = walk(slow, 1, { y: 1 });
    const fast = new Player();
    walk(fast, 1, { y: 1, sprint: true });
    expect(steps).toBeGreaterThan(2);
    expect(fast.position.z - START.z).toBeGreaterThan((slow.position.z - START.z) * 1.4);
  });

  it('nobody can leave the corner or fall into the water, whichever way they run', () => {
    for (let turn = 0; turn < 16; turn += 1) {
      const player = new Player();
      player.yaw = (turn / 16) * Math.PI * 2;
      for (let i = 0; i < 900; i += 1) player.update(1 / 20, input({ y: 1, sprint: true, x: Math.sin(i / 40), pressed: i % 25 === 0 ? ['jump'] : [] }), 0);
      const { x, y, z } = player.position;
      expect(x).toBeGreaterThan(-9.66);
      expect(x).toBeLessThan(6.8);
      expect(z).toBeGreaterThan(-7.01);
      expect(z).toBeLessThan(21.01);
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

  it('crouching while running slides on, then stays low', () => {
    const player = new Player();
    walk(player, 0.6, { y: 1, sprint: true });
    const before = player.position.z;
    player.update(1 / 60, input({ y: 1, sprint: true, pressed: ['crouch'] }), 0);
    expect(player.sliding).toBeGreaterThan(0);
    walk(player, 0.7, { y: 1, sprint: true });
    expect(player.position.z - before).toBeGreaterThan(3);
    expect(player.eye).toBeLessThan(1);
    walk(player, 0.5, {});
    expect(player.sliding).toBe(0);
    expect(player.stance).toBe('crouch');
  });
});

describe('Last Don: the soldier on watch', () => {
  const far = { x: -6, z: -6 };
  const run = (patrol, seconds, player, each = () => {}) => {
    for (let i = 0; i < seconds * 30; i += 1) { patrol.update(1 / 30, player); each(patrol); }
  };

  it('walks his whole round without going through a crate', () => {
    const patrol = new Patrol();
    const seen = new Set();
    run(patrol, 120, far, ({ x, z, stop }) => {
      seen.add(stop);
      for (const box of BOXES) if ((box.y ?? 0) < 1.8 && box.h > 0.3) expect(Math.abs(x - box.x) < box.w / 2 + 0.2 && Math.abs(z - box.z) < box.d / 2 + 0.2).toBe(false);
    });
    expect(seen.size).toBe(ROUND.length);
  });

  it('falls after enough hits, and comes back up the street', () => {
    const patrol = new Patrol();
    expect([1, 2, 3, 4].some(() => patrol.hit(false))).toBe(false);
    expect(patrol.hit(false)).toBe(true);
    expect(patrol.hit(true)).toBe(false);
    run(patrol, 4, far);
    expect(patrol.dead).toBe(true);
    run(patrol, 1, far);
    expect(patrol.dead).toBe(false);
    expect(patrol.health).toBe(100);
    expect(patrol.z).toBeGreaterThan(15);
    run(patrol, 9, far, ({ x, z }) => {
      for (const box of BOXES) if ((box.y ?? 0) < 1.8 && box.h > 0.3) expect(Math.abs(x - box.x) < box.w / 2 + 0.2 && Math.abs(z - box.z) < box.d / 2 + 0.2).toBe(false);
    });
    expect(patrol.z).toBeLessThan(7);
  });

  it('stops for whoever stands in his way', () => {
    const patrol = new Patrol();
    patrol.wait = 0;
    patrol.stop = 1;
    run(patrol, 5, { x: 0, z: 2.5 });
    expect(Math.hypot(patrol.x, patrol.z - 2.5)).toBeGreaterThan(0.8);
  });
});

describe('Last Don: the soldiers', () => {
  it('has ten with names of their own, and only Apex can be played yet', () => {
    expect(OPERATORS).toHaveLength(10);
    expect(new Set(OPERATORS.map(({ name }) => name)).size).toBe(10);
    expect(OPERATORS.filter(({ ready }) => ready).map(({ name }) => name)).toEqual(['Apex']);
  });
});
