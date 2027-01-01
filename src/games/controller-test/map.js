/**
 * The practice ruin as plain boxes, metres, +z towards the player's start.
 * `h` is the top; `y` lifts the bottom off the ground (for the pieces above
 * windows). Kept apart from the drawing so collisions can be tested alone.
 */
export const HALF = 27;

const wall = (x, z, w, d, h, y = 0) => ({ x, z, w, d, h, y, kind: 'wall' });
const cover = (x, z, w, d, h) => ({ x, z, w, d, h, y: 0, kind: 'cover' });

export const BOXES = [
  // Broken outer walls.
  wall(0, -HALF, HALF * 2, 0.8, 2.6), wall(0, HALF, HALF * 2, 0.8, 4.4),
  wall(-HALF, 0, 0.8, HALF * 2, 3.4), wall(HALF, 0, 0.8, HALF * 2, 3),
  // The building the player starts in: piers, sills and lintels around gaps.
  wall(-11, 5, 1, 1, 4.4), wall(-4.6, 5, 1, 1, 4.4), wall(4.6, 5, 1, 1, 4.4), wall(11, 5, 1, 1, 4.4),
  wall(-7.8, 5, 5.4, 0.5, 1.05), wall(-7.8, 5, 5.4, 0.5, 4.4, 3.1), wall(7.8, 5, 5.4, 0.5, 4.4, 3.2),
  wall(-13, 11.5, 0.6, 13, 4.4), wall(13, 9, 0.6, 8, 4.4), wall(-4.6, 14, 1, 1, 4.4), wall(4.6, 14, 1, 1, 4.4),
  // A second ruin across the street.
  wall(-17, -12, 8, 0.6, 3.6), wall(-20.7, -8, 0.6, 8, 3.2), wall(-13.3, -10.2, 0.6, 3, 2.9),
  wall(16, -11, 7, 0.6, 3.8), wall(19.2, -7, 0.6, 7.6, 3.4),
  // Cover.
  cover(1.9, 1.2, 3.2, 1.1, 1.1), cover(-7.5, -3, 4.2, 1, 1.05), cover(8.5, -3.4, 2.2, 2.2, 1.1),
  cover(0, -11.5, 5, 1.1, 1.1), cover(-8.5, -17, 2.4, 2, 1.1), cover(9.5, -18, 2.6, 1.8, 1.1),
  cover(18.5, 4, 3, 1.4, 1.1), cover(-18.5, 3, 2.4, 2.4, 1.1), cover(8, 10.5, 1.6, 1.6, 1.05),
];

/** The floor slab still hanging over the start. */
export const CEILING = { minX: -13, maxX: 13, minZ: 5, maxZ: 19, y: 4.4 };

export const TARGET_SPOTS = [
  { x: 0.4, z: -6 }, { x: -7.6, z: -6.5 }, { x: 8.3, z: -7.5 }, { x: 1.5, z: -19 }, { x: -17, z: -9 },
  { x: 15.5, z: -7.5 }, { x: 20.5, z: 8 }, { x: -19, z: 8 }, { x: -4, z: -23 },
];
