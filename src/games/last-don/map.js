/**
 * The harbour corner as plain boxes, in metres: the warehouse is at -x, the
 * water at +x, the player starts at +z. Kept apart from the drawing so that
 * walking and bullets can be tested alone.
 */
const box = (x, z, w, d, h, y = 0, kind = 'cover') => ({ x, z, w, d, h, y, kind });

export const BOXES = [
  // The warehouse front and the store at the end of the quay.
  box(-7.4, 0, 1, 30, 6.6, 0, 'wall'), box(-3, -7.3, 9, 0.7, 5.2, 0, 'wall'),
  // Containers, one on top of another.
  box(-0.4, 8.9, 3, 6.3, 2.59, 0, 'wall'), box(3.4, 10.2, 2.6, 6.2, 2.59, 0, 'wall'), box(-0.1, 9.2, 2.6, 6.2, 5.19, 2.6, 'wall'),
  // Crates, barrels and the rest to hide behind.
  box(-5.9, -4.7, 1.3, 1.15, 1.02), box(-5.95, -4.72, 1.05, 0.95, 1.76, 1.02), box(-4.7, -5.9, 1.25, 1.15, 0.87),
  box(1.9, -1.7, 1.45, 1.3, 0.97), box(2.2, -2.75, 1, 1, 0.74), box(1.2, -5.8, 1.15, 0.95, 0.85),
  box(-6.35, 7.5, 0.56, 0.56, 0.9), box(-6.3, 8.2, 0.56, 0.56, 0.9), box(-5.72, 7.9, 0.56, 0.56, 0.9), box(3.5, -5.9, 0.56, 0.56, 0.9),
  box(6.25, 4.6, 0.46, 0.46, 0.55), box(6.25, -3.2, 0.46, 0.46, 0.55), box(4.5, 1.1, 1.3, 1, 0.42),
  box(5.55, 1.7, 0.2, 0.2, 4.6), box(5.55, -6.6, 0.2, 0.2, 4.6),
  // The moored boat stops bullets too.
  box(10.2, 1, 2.3, 7.4, -0.55, -1.9), box(10.1, 2.45, 1.4, 1.7, 0.8, -1),
];

/** Nobody can walk off the edge into the water or out of this corner. */
export const EDGES = [
  box(8.2, 0, 3, 30, 4, 0, 'edge'), box(0, 12.6, 30, 1, 4, 0, 'edge'), box(4, -8.3, 6, 1, 4, 0, 'edge'),
];

/** Keeps a body inside, even when it is squeezed between a crate and a wall. */
export function keepInside(position, radius) {
  const back = position.x < 1.5 + radius ? -6.95 : -7.8;
  position.x = Math.max(-6.9 + radius, Math.min(6.7 - radius, position.x));
  position.z = Math.max(back + radius, Math.min(12.1 - radius, position.z));
}

export const START = { x: -2.35, z: 5.2, yaw: -0.06 };
export const SOLDIER = { x: -1.7, z: -2.3, turn: 0.12 };
