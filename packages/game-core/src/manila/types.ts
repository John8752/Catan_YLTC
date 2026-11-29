import type { PlayerId } from "../primitives/index.js";

export const manilaPlayerLimits = { min: 3, max: 5 } as const;
export const wares = ["jade", "silk", "ginseng", "nutmeg"] as const;
export type Ware = (typeof wares)[number];
export interface Merchant {
  id: PlayerId;
  cash: number;
  shares: Ware[];
  // Certificates have the same collateral and redemption value regardless of cargo.
  loans: number;
}
export interface Course {
  ware: Ware;
  position: number;
}
export interface Punt extends Course {
  crew: PlayerId[];
  destination: "sea" | "port" | "yard";
  plundered: boolean;
}
export type ManilaPhase =
  | { kind: "auction"; actor: PlayerId; highest: number; leader: PlayerId | null; passed: PlayerId[] }
  | { kind: "outfit" | "roll" | "settle"; actor: PlayerId }
  | { kind: "place"; actor: PlayerId; remaining: PlayerId[] }
  | { kind: "pilot"; actor: PlayerId; size: 1 | 2 }
  | { kind: "board"; actor: PlayerId; remaining: PlayerId[] }
  | { kind: "plunder"; actor: PlayerId }
  | { kind: "finished" };
export type VoyageEvent =
  | "bid"
  | "launch"
  | "assignment"
  | "roll"
  | "roll-arrival"
  | "arrival"
  | "boarding"
  | "plunder"
  | "settlement"
  | "finish";
export interface ManilaState {
  lastEvent: VoyageEvent | null;
  id: string;
  revision: number;
  decisionRevision: number;
  players: Merchant[];
  supply: Record<Ware, number>;
  prices: Record<Ware, number>;
  master: PlayerId;
  phase: ManilaPhase;
  lastVoyage: {
    number: number;
    cargo: { ware: Ware; destination: "port" | "yard"; plundered: boolean }[];
    proceeds: { id: PlayerId; cashChange: number; newLoans: number }[];
  } | null;
  voyage: number;
  rolls: number;
  placements: number;
  punts: Punt[];
  withdrawn: PlayerId[];
  posts: Partial<Record<ShorePost, PlayerId>>;
  pirates: PlayerId[];
  dice: number[];
}
export type ShorePost =
  | "portA"
  | "portB"
  | "portC"
  | "yardA"
  | "yardB"
  | "yardC"
  | "smallPilot"
  | "largePilot"
  | "insurance";
export function requireRule(condition: unknown, reason: string): asserts condition {
  if (!condition) throw new Error(reason);
}
export function merchant(s: ManilaState, id: PlayerId) {
  const p = s.players.find((player) => player.id === id);
  requireRule(p, "未知座位");
  return p;
}
export function clockwise(s: ManilaState, first: PlayerId) {
  const ids = s.players.map((p) => p.id);
  const start = ids.indexOf(first);
  return ids.slice(start).concat(ids.slice(0, start));
}
export function copyPhase(phase: ManilaPhase): ManilaPhase {
  switch (phase.kind) {
    case "auction":
      return { ...phase, passed: [...phase.passed] };
    case "place":
    case "board":
      return { ...phase, remaining: [...phase.remaining] };
    default:
      return { ...phase };
  }
}
export function copyPunts(punts: Punt[]) {
  return punts.map((p) => ({ ...p, crew: [...p.crew] }));
}
export function copyState(s: ManilaState): ManilaState {
  return {
    ...s,
    phase: copyPhase(s.phase),
    players: s.players.map((p) => ({ ...p, shares: [...p.shares] })),
    punts: copyPunts(s.punts),
    prices: { ...s.prices },
    supply: { ...s.supply },
    posts: { ...s.posts },
    pirates: [...s.pirates],
    withdrawn: [...s.withdrawn],
    dice: [...s.dice],
  };
}
