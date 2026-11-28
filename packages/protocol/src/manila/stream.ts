import { changedFields } from "../platform/delta.js";
import type { ManilaRoomView } from "./index.js";
export function manilaDelta(before: ManilaRoomView, after: ManilaRoomView) {
  return {
    type: "manila_delta" as const,
    roomId: after.id,
    matchId: after.matchId!,
    viewerId: after.game!.you.id,
    baseRevision: before.revision,
    revision: after.revision,
    room: changedFields(
      { members: before.members, hostPlayerId: before.hostPlayerId },
      { members: after.members, hostPlayerId: after.hostPlayerId },
    ),
    game: changedFields(before.game!, after.game!),
  };
}
export type ManilaDelta = ReturnType<typeof manilaDelta>;
export function applyManilaDelta(before: ManilaRoomView, delta: ManilaDelta): ManilaRoomView {
  return { ...before, ...delta.room, revision: delta.revision, game: { ...before.game!, ...delta.game } };
}
