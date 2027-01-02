/**
 * The harbour corner as plain boxes, in metres: the houses are at -x, the
 * water at +x, the street runs towards +z. Kept apart from the drawing so that
 * walking and bullets can be tested alone.
 */
const box = (x, z, w, d, h, y = 0, kind = 'cover') => ({ x, z, w, d, h, y, kind });

/** The arcade has five open arches between six stone piers. */
const ARCH = 3.1;
const piers = Array.from({ length: 6 }, (_, k) => {
  const end = k === 0 || k === 5;
  const z = 8.9 - k * ARCH + (k === 0 ? -0.25 : 0) + (k === 5 ? 0.25 : 0);
  return box(-7.31, z, 0.62, end ? 0.5 : 0.86, 4.15, 0, 'wall');
});

export const BOXES = [
  // Under the arcade you can walk behind the piers.
  ...piers, box(-7.31, 1.15, 0.62, 15.5, 9.6, 3.3, 'wall'), box(-10, 1.15, 0.7, 15.5, 9.6, 0, 'wall'),
  box(-8.4, 9, 2.8, 0.2, 9.6, 0, 'wall'), box(-8.4, -6.7, 2.8, 0.2, 9.6, 0, 'wall'),
  // The houses down the street, and the wall that closes this end.
  box(-7.5, 21.5, 1, 25, 9.5, 0, 'wall'), box(-0.6, -7.3, 13.2, 0.6, 5.8, 0, 'wall'),
  // Crates and barrels to hide behind.
  box(-5.6, -5.4, 1.28, 1.1, 1), box(-5.65, -5.42, 1, 0.9, 1.74, 1), box(-4.3, -6.2, 1.25, 1.15, 0.85),
  box(1.9, 0.9, 1.45, 1.25, 0.95), box(2.35, 1.95, 1, 1, 0.72), box(-2.6, 7.6, 1.5, 1.4, 0.95), box(3.6, 9.4, 1.3, 1.15, 1),
  box(-1.5, 8.4, 0.58, 0.58, 0.9), box(4.5, 9.9, 0.58, 0.58, 0.9), box(4.1, -5.9, 0.58, 0.58, 0.9), box(4.75, -5.5, 0.58, 0.58, 0.9), box(-5.9, 9.9, 0.58, 0.58, 0.9),
  box(4.7, -1.9, 1.3, 1, 0.42),
  // The two jeeps.
  box(-3.1, 13.4, 2.1, 4.5, 1.3), box(-3.05, 13.9, 1.7, 2.7, 1.9, 1.3), box(0.9, 16.6, 2.1, 4.5, 1.3), box(0.85, 17.1, 1.7, 2.7, 1.9, 1.3),
  ...[-3.4, 1.6, 8.2, 14].map((z) => box(6.45, z, 0.4, 0.4, 0.5)),
  ...[-1.2, 10.8].map((z) => box(5.75, z, 0.22, 0.22, 4.9)),
  // The moored boats stop bullets too.
  box(8.75, 4.6, 2.6, 8.6, 0.25, -1.3), box(9.7, -5.6, 2.3, 6.8, 0.1, -1.3),
];

const WEST = -9.65;
const EAST = 6.7;
const SOUTH = -7;
const NORTH = 21;

/** Nobody can walk off the edge into the water or out of this corner. */
export const EDGES = [
  box(EAST + 1.5, 7, 3, 32, 4, 0, 'edge'), box(-1, NORTH + 0.5, 18, 1, 4, 0, 'edge'),
];

/** Keeps a body inside, even when it is squeezed between a crate and a wall. */
export function keepInside(position, radius) {
  // Behind the piers there is room only under the arcade.
  const west = position.z > -6.6 + radius && position.z < 8.9 - radius ? WEST : -7;
  position.x = Math.max(west + radius, Math.min(EAST - radius, position.x));
  position.z = Math.max(SOUTH + radius, Math.min(NORTH - radius, position.z));
}

export const START = { x: -0.7, z: -4.2, yaw: Math.PI - 0.16 };

/** Where the soldier stands guard, where he walks, and where he comes back from. */
export const POST = { x: 0.25, z: 0.1, turn: Math.PI };
export const ROUND = [
  { x: 0.25, z: 0.1, wait: 7 },
  { x: -0.3, z: 6, wait: 3 },
  { x: 3.1, z: 6.4, wait: 4 },
  { x: 3.3, z: 2.6, wait: 5, crouch: true, run: true },
  { x: 3.2, z: -1, wait: 2 },
];
export const RETURN = { x: -1.05, z: 20 };
