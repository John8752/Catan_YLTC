import type { DrawGuessPlayerCommand } from "@catan/game-core/draw-guess";
import type { DrawDraftAck, DrawDraftCommand, DrawGuessRoomView, DrawGuessSettings } from "@catan/protocol/draw-guess";
import { request } from "../../http.js";
import { type PlayerSession } from "../../room-session.js";
import type { RoomCommandAck } from "@catan/protocol/platform";
import type { RoomUpdates } from "../../room-updates.js";
import { confirmRoomCommand } from "../../lib/command-confirmation.js";

export interface DrawTransport { updates: RoomUpdates; connected: boolean }
export async function sendDrawCommand(session: PlayerSession, commandId: string, command: DrawGuessPlayerCommand, transport?: DrawTransport): Promise<DrawGuessRoomView> {
  const ack = transport && (command.type === "submit" || command.type === "react");
  const reply = await request<DrawGuessRoomView | RoomCommandAck>(`/api/rooms/${encodeURIComponent(session.roomId)}/draw-guess/commands`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ seatToken: session.seatToken, commandId, command, ...(ack ? { responseMode: "ack" } : {}) }) });
  if ("type" in reply) {
    if (!transport) throw new Error("缺少对局连接");
    await confirmRoomCommand(transport.updates, session, reply, { gameId: "draw-guess", commandId, matchId: command.matchId, connected: transport.connected });
    const room = transport.updates.snapshot;
    if (room?.gameId !== "draw-guess" || room.matchId !== command.matchId || room.game?.you.id !== session.playerId) throw new Error("操作确认的对局已改变");
    return room;
  }
  if (reply.id !== session.roomId || reply.gameId !== "draw-guess" || reply.matchId !== command.matchId || reply.game?.you.id !== session.playerId)
    throw new Error("操作确认的座位或对局不匹配");
  return reply;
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
