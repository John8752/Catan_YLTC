import type { DrawGuessPlayerCommand } from "@catan/game-core/draw-guess";
import type { DrawDraftAck, DrawDraftCommand, DrawGuessRoomView, DrawGuessSettings } from "@catan/protocol/draw-guess";
import { request } from "../../http.js";
import { type PlayerSession } from "../../room-session.js";
export function sendDrawCommand(session: PlayerSession, commandId: string, command: DrawGuessPlayerCommand): Promise<DrawGuessRoomView> {
  return request(`/api/rooms/${encodeURIComponent(session.roomId)}/draw-guess/commands`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ seatToken: session.seatToken, commandId, command }) });
}
export async function saveDrawDraft(session: PlayerSession, commandId: string, command: DrawDraftCommand) {
  const reply = await request<DrawDraftAck | DrawGuessRoomView>(`/api/rooms/${encodeURIComponent(session.roomId)}/draw-guess/commands`, {
    method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ seatToken: session.seatToken, commandId, command, responseMode: "draft_ack" }),
  });
  if ("type" in reply) {
    if (reply.type !== "draft_ack" || reply.roomId !== session.roomId || reply.gameId !== "draw-guess"
      || reply.playerId !== session.playerId || reply.matchId !== command.matchId || reply.taskId !== command.taskId
      || reply.commandId !== commandId || reply.sequence !== command.sequence
      || !Number.isSafeInteger(reply.roomRevision) || reply.roomRevision < 1
      || !Number.isSafeInteger(reply.gameRevision) || reply.gameRevision < 1) throw new Error("草稿确认不匹配");
    return null;
  }
  if (reply.id !== session.roomId || reply.gameId !== "draw-guess" || reply.matchId !== command.matchId
    || reply.game?.you.id !== session.playerId || reply.game.task?.id !== command.taskId) throw new Error("草稿快照不匹配");
  return reply;
}
export function saveDrawSettings(session: PlayerSession, revision: number, settings: DrawGuessSettings): Promise<DrawGuessRoomView> {
  return request(`/api/rooms/${encodeURIComponent(session.roomId)}/draw-guess/settings`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ seatToken: session.seatToken, expectedRevision: revision, ...settings }) });
}
