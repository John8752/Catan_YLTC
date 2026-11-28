import { MOVE_START, STEP_MS, TILE_PAUSE } from "../roll-timeline.js";
/** Presentation timing only; all endpoints, including the tile landing, come from the room view. */
export function movementFrame(from: number, to: number, elapsed: number, reduced = false, delay = MOVE_START, landing = to, tile = false) {
  const mainSteps = Math.max(1, Math.abs(landing - from));
  const mainDuration = mainSteps * STEP_MS;
  const total = mainDuration + (tile ? TILE_PAUSE + STEP_MS : 0);
  const time = Math.max(0, elapsed - delay);
  const progress = reduced ? 1 : Math.min(1, time / total);
  if (reduced || time >= total) return { space: to, progress: 1, hop: 0, tileActive: false, stackProgress: 1 };
  const onTile = tile && time >= mainDuration;
  if (onTile && time < mainDuration + TILE_PAUSE) return { space: landing, progress, hop: 0, tileActive: true, stackProgress: 0 };
  const segmentFrom = onTile ? landing : from, segmentTo = onTile ? to : landing;
  const steps = onTile ? 1 : mainSteps;
  const travelled = onTile ? (time - mainDuration - TILE_PAUSE) / STEP_MS : time / STEP_MS;
  const segment = Math.min(steps - 1, Math.floor(travelled)), local = travelled - segment;
  const eased = local * local * (3 - 2 * local);
  return { space: segmentFrom + (segmentTo - segmentFrom) * (segment + eased) / steps,
    progress, hop: Math.sin(local * Math.PI) * .42, tileActive: onTile,
    stackProgress: onTile || !tile && segment === steps - 1 ? eased : 0 };
}
