import { copyState } from "./types.js";
import type { ManilaState, Ware, Course, VoyageEvent } from "./types.js";
import { requireRule } from "./types.js";
import { adjustCredit, bid, launch } from "./opening.js";
import { board, pilot, resolveDice, routePrize, type PilotMove } from "./navigation.js";
import { place, settle, type Assignment } from "./voyage.js";

export * from "./types.js";
export { createManila, fortune, creditLimit } from "./opening.js";
export { cargoTerms, shoreTerms, placementOptions, type Assignment } from "./voyage.js";
export type ManilaAction =
  | { type: "bid"; amount: number | null }
  | { type: "credit"; operation: "borrow" | "repay" }
  | { type: "launch"; purchase: Ware | null; courses: readonly Course[] }
  | { type: "place"; target: Assignment | null }
  | { type: "pilot"; moves: readonly PilotMove[] }
  | { type: "board"; ware: Ware | null }
  | { type: "plunder"; ware: Ware; destination: "port" | "yard" }
  | { type: "roll" | "settle" };

function applyAction(
  state: ManilaState,
  actor: string,
  action: ManilaAction,
  faces: readonly number[] = [],
): ManilaState {
  if (action.type === "credit") return adjustCredit(state, actor, action.operation);
  requireRule(state.phase.kind !== "finished" && state.phase.actor === actor, "请等待自己的回合");
  switch (action.type) {
    case "bid":
      return bid(state, actor, action.amount);
    case "launch":
      return launch(state, actor, action.purchase, action.courses);
  }
  const s = copyState(state);
  switch (action.type) {
    case "place":
      place(s, actor, action.target);
      break;
    case "pilot":
      pilot(s, actor, action.moves);
      break;
    case "board":
      board(s, actor, action.ware);
      break;
    case "plunder":
      routePrize(s, actor, action.ware, action.destination);
      break;
    case "roll":
      resolveDice(s, faces);
      break;
    case "settle":
      settle(s);
      break;
    default:
      throw Error("未知航运动作");
  }
  return s;
}

function publicEvent(action: ManilaAction, previous: ManilaState, next: ManilaState): VoyageEvent | null {
  const arrivals = () =>
    next.punts.some((p, i) => p.destination === "port" && previous.punts[i]?.destination === "sea");
  switch (action.type) {
    case "credit":
      return null;
    case "bid":
      return action.amount !== null ? "bid" : null;
    case "launch":
      return "launch";
    case "place":
      return action.target !== null ? "assignment" : null;
    case "roll":
      return arrivals() ? "roll-arrival" : "roll";
    case "pilot":
      return arrivals() ? "arrival" : null;
    case "board":
      return action.ware !== null ? "boarding" : null;
    case "plunder":
      return "plunder";
    case "settle":
      return next.phase.kind === "finished" ? "finish" : "settlement";
  }
}
export function executeManila(
  state: ManilaState,
  actor: string,
  action: ManilaAction,
  faces: readonly number[] = [],
) {
  const next = applyAction(state, actor, action, faces);
  next.lastEvent = publicEvent(action, state, next);
  next.revision++;
  next.decisionRevision = action.type === "credit" ? state.decisionRevision ?? state.revision : next.revision;
  return next;
}
