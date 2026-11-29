import {
  copyPhase,
  copyPunts,
  fortune,
  merchant,
  placementOptions,
  type ManilaAction,
  type ManilaState,
} from "@catan/game-core/manila";
import type { RoomBaseView } from "../platform/room-base.js";
export type { VoyageEvent, Assignment, Course, ManilaAction, Ware } from "@catan/game-core/manila";
export { wares, cargoTerms, shoreTerms, manilaPlayerLimits } from "@catan/game-core/manila";
export interface ManilaCommand {
  matchId: string;
  expectedRevision: number;
  action: ManilaAction;
}
export interface ManilaSettlementV1 {
  voyages: number;
  standings: { id: string; name: string; wealth: number }[];
}
export function projectManila(s: ManilaState, viewer: string) {
  const own = merchant(s, viewer);
  const proceeds = s.lastVoyage?.proceeds.find((p) => p.id === viewer);
  return {
    lastVoyage:
      s.lastVoyage && proceeds
        ? {
            number: s.lastVoyage.number,
            cargo: s.lastVoyage.cargo.map((p) => ({ ...p })),
            cashChange: proceeds.cashChange,
            newLoans: proceeds.newLoans,
          }
        : null,
    // A credit action can advance the game revision inside the same decision.
    // Placement rounds and pirate queues can give one seat two consecutive choices.
    decisionId: s.phase.kind !== "finished" && s.phase.actor === viewer
      ? String(s.decisionRevision ?? s.revision) : null,
    lastEvent: s.lastEvent,
    id: s.id,
    revision: s.revision,
    voyage: s.voyage,
    phase: copyPhase(s.phase),
    master: s.master,
    rolls: s.rolls,
    dice: [...s.dice],
    prices: { ...s.prices },
    supply: { ...s.supply },
    punts: copyPunts(s.punts),
    posts: { ...s.posts },
    pirates: [...s.pirates],
    withdrawn: [...s.withdrawn],
    players: s.players.map((p) => ({
      id: p.id,
      shareCount: p.shares.length,
      wealth: s.phase.kind === "finished" ? fortune(s, p) : null,
    })),
    you: { id: viewer, cash: own.cash, loans: own.loans, shares: [...own.shares] },
    placements: placementOptions(s, viewer),
  };
}
export type ManilaView = ReturnType<typeof projectManila>;
export interface ManilaRoomView extends RoomBaseView {
  gameId: "manila";
  game: ManilaView | null;
}
