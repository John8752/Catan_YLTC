/** Rendering coordinates only. Legality and unwrapped positions remain server-owned. */
export const RACE_TRACK = Array.from({ length: 16 }, (_, i) => {
  const angle = 2.25 - i * Math.PI / 8;
  return { x: Math.cos(angle) * 5.48, z: Math.sin(angle) * 6.25, angle };
});
export function finishBoundary(track = RACE_TRACK) {
  const first = track[0]!, last = track[15]!;
  const dx = first.x - last.x, dz = first.z - last.z, length = Math.hypot(dx, dz);
  // Local X spans across the track, perpendicular to the 16 -> 1 crossing.
  const axis = { x: -dz / length, z: dx / length };
  return { x: (first.x + last.x) / 2, z: (first.z + last.z) / 2,
    yaw: Math.atan2(-axis.z, axis.x), axis, direction: { x: dx / length, z: dz / length } };
}
