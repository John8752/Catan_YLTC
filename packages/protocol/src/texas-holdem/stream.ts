import { applyEntities, changedFields, entityDelta, sameValue, type EntityDelta } from "../platform/delta.js";
import { pokerHistoryReader, type PokerRoomView, type PokerView } from "./index.js";

export interface PokerDelta {
  type: "poker_delta"; roomId: string; matchId: string; viewerId: string; baseRevision: number; revision: number;
  room: Partial<Pick<PokerRoomView, "members" | "hostPlayerId" | "settings">>;
  game: Partial<Omit<PokerView, "history" | "id" | "players">>;
  players?: EntityDelta<PokerView["players"][number]>;
  history?: { from: number; records: PokerView["history"] };
}

export function pokerDelta(before: PokerRoomView, after: PokerRoomView): PokerDelta {
  const previous = before.game!, current = after.game!;
  const delta: PokerDelta = { type: "poker_delta", roomId: after.id, matchId: current.id, viewerId: current.you.id,
    baseRevision: before.revision, revision: after.revision,
    room: changedFields({ members: before.members, hostPlayerId: before.hostPlayerId, settings: before.settings },
      { members: after.members, hostPlayerId: after.hostPlayerId, settings: after.settings }),
    game: changedFields(previous, current, ["history", "id", "players"]),
  };
  const players = entityDelta(previous.players, current.players, p => p.id);
  if (players) delta.players = players;
  if (previous.revision === current.revision || (previous.handNumber === current.handNumber && current.phase.kind === "betting")) return delta;
  const old = pokerHistoryReader(previous), next = pokerHistoryReader(current);
  // Only the last previously settled hand can acquire a voluntary reveal.
  let from = old.length;
  if (from && previous.phase.kind !== "betting" && !sameValue(old.from(from - 1)[0], next.from(from - 1)[0])) from--;
  if (from < next.length) delta.history = { from, records: next.from(from) };
  return delta;
}

export function applyPokerDelta(before: PokerRoomView, delta: PokerDelta): PokerRoomView {
  const game = before.game!;
  let history = game.history;
  if (delta.history) {
    const { from, records } = delta.history;
    if (!Number.isInteger(from) || from < Math.max(0, history.length - 1) || from > history.length || !records.length
      || records.some((hand, index) => hand.handNumber !== from + index + 1)) throw Error("Invalid poker history interval");
    history = [...history.slice(0, from), ...records];
  }
  const players = delta.players ? [...applyEntities(game.players, delta.players, p => p.id)] : game.players;
  return { ...before, ...delta.room, revision: delta.revision, game: { ...game, ...delta.game, history, players } };
}
