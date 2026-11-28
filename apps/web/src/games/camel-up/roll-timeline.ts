import type { CamelGameView } from "@catan/protocol/camel-up";

export const SHAKE_END = 600;
export const ROLL_END = 1200;
export const MOVE_START = 1700;
export const STEP_MS = 420;
export const TILE_PAUSE = 600;
export function rollStage(elapsed: number) {
  return elapsed < SHAKE_END ? "shaking" : elapsed < ROLL_END ? "rolling" : elapsed < MOVE_START ? "result" : "moving";
}
/** Timing follows public endpoints; it never computes a legal move. */
export function playbackDuration(previous: CamelGameView | null, next: CamelGameView) {
  if (next.effect?.type !== "roll") return next.effect?.legEnded ? 3400 : 2200;
  const roll = next.lastRoll;
  if (roll?.movement) return MOVE_START + Math.max(1, Math.abs(roll.movement.landing - roll.from)) * STEP_MS + (roll.movement.tile ? TILE_PAUSE + STEP_MS : 0) + 350;
  let steps = 1;
  for (const [space, stack] of Object.entries(next.stacks)) for (const camel of stack) {
    const from = Object.entries(previous?.stacks ?? {}).find(([, members]) => members.includes(camel))?.[0];
    if (from !== undefined) steps = Math.max(steps, Math.abs(Number(space) - Number(from)));
  }
  return MOVE_START + steps * STEP_MS + 350;
}
