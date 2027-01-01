import { expect, it } from 'vitest';
import { BOXES, TARGET_SPOTS } from '../src/games/controller-test/map.js';
import { pushOut } from '../src/games/controller-test/physics.js';
import { formatCount } from '../src/gamepad/Gamepad.js';

it('the start and every target stand clear of the walls', () => {
  for (const spot of [{ x: -1, z: 10 }, ...TARGET_SPOTS]) {
    const place = { x: spot.x, y: 0, z: spot.z };
    pushOut(place, 0.4, BOXES);
    expect(place, JSON.stringify(spot)).toEqual({ x: spot.x, y: 0, z: spot.z });
  }
});

it('players walk under a hanging wall but not through a solid one', () => {
  const hanging = [{ x: 0, z: 0, w: 4, d: 0.5, h: 4.4, y: 3.1 }];
  const place = { x: 0, y: 0, z: 0.1 };
  pushOut(place, 0.4, hanging);
  expect(place.z).toBe(0.1);
  pushOut(place, 0.4, [{ ...hanging[0], y: 0 }]);
  expect(place.z).toBeCloseTo(0.65);
});

it('the live badge shortens big numbers', () => {
  expect([940, 1000, 1400, 2_100_000].map(formatCount)).toEqual(['940', '1K', '1.4K', '2.1M']);
});
