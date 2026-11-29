import {
  createManila,
  executeManila,
  wares,
  type ManilaState,
  type ManilaAction,
} from "@catan/game-core/manila";

export const learner = "练习商人";
const rival = "林船长";
const rolls = [
  [4, 2, 3],
  [6, 3, 2],
  [2, 5, 1],
] as const;

export function firstVoyage() {
  const state = createManila(
    [rival, learner, "陆商人", "陈商人"],
    [...wares, ...wares, ...wares],
    rival,
    "practice",
  );
  return executeManila(state, rival, { type: "bid", amount: 2 });
}

// Synthetic seats stop at decisions the learner needs to see. Only their routine
// auction and placement turns advance automatically.
export function practiceMove(state: ManilaState, action: ManilaAction) {
  if (state.phase.kind === "finished" || state.lastVoyage) return state;
  let next = executeManila(state, state.phase.actor, action, rolls[state.rolls]);
  while (
    (next.phase.kind === "auction" || next.phase.kind === "place") &&
    next.phase.actor !== learner &&
    !next.lastVoyage
  ) {
    const actor = next.phase.actor;
    if (next.phase.kind === "auction") next = executeManila(next, actor, { type: "bid", amount: null });
    else {
      const boat = next.punts.find((p) => p.destination === "sea" && !p.crew.length);
      next = executeManila(next, actor, { type: "place", target: boat?.ware ?? null });
    }
  }
  return next;
}
