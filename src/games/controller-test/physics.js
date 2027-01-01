/** Solid boxes: {x, z, w, d, h, y}. `h` is the top, `y` the bottom (0 if left out). */
const STEP_UP = 0.35;
const BODY_HEIGHT = 1.8;

/** Pushes a round body out of any box it overlaps, unless it is above the box. */
export function pushOut(position, radius, boxes, height = BODY_HEIGHT) {
  for (const box of boxes) {
    if (position.y >= box.h - STEP_UP || (box.y ?? 0) >= position.y + height) continue;
    const halfW = box.w / 2;
    const halfD = box.d / 2;
    const dx = position.x - box.x;
    const dz = position.z - box.z;
    const nearX = Math.max(-halfW, Math.min(halfW, dx));
    const nearZ = Math.max(-halfD, Math.min(halfD, dz));
    const gapX = dx - nearX;
    const gapZ = dz - nearZ;
    const distance = Math.hypot(gapX, gapZ);
    if (distance >= radius) continue;
    if (distance > 1e-6) {
      position.x = box.x + nearX + (gapX / distance) * radius;
      position.z = box.z + nearZ + (gapZ / distance) * radius;
    } else if (halfW - Math.abs(dx) < halfD - Math.abs(dz)) {
      position.x = box.x + (dx < 0 ? -1 : 1) * (halfW + radius);
    } else {
      position.z = box.z + (dz < 0 ? -1 : 1) * (halfD + radius);
    }
  }
}

/** Height of whatever is under a point for a body at `feet`. */
export function groundUnder(x, z, feet, boxes) {
  let ground = 0;
  for (const box of boxes) {
    if (Math.abs(x - box.x) <= box.w / 2 && Math.abs(z - box.z) <= box.d / 2
      && feet >= box.h - STEP_UP) ground = Math.max(ground, box.h);
  }
  return ground;
}
