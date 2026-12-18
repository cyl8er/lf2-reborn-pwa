export const LOGIC_HZ = 30;
export const LOGIC_DT = 1 / LOGIC_HZ;
// Authentic original Little Fighter 2 gravity (GameItem.GRAVITY = 1.7 px/tick^2 at 30Hz!)
export const GRAVITY = 1.7;
export const Z_HIT_DEPTH = 28;
// Classic LF2 playable viewport (794x550 minus the 128px top HUD header = 794x422)
export const ARENA_VIEW_W = 794;
export const ARENA_VIEW_H = 422;

export function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function distXZ(a, b) {
  const dx = a.x - b.x;
  const dz = (a.z - b.z) * 1.4;
  return Math.hypot(dx, dz);
}

export function boxesOverlap3D(a, b, zTolerance = Z_HIT_DEPTH) {
  if (Math.abs(a.z - b.z) > zTolerance) return false;
  return (
    a.x < b.x + b.w &&
    a.x + a.w > b.x &&
    a.y < b.y + b.h &&
    a.y + a.h > b.y
  );
}
