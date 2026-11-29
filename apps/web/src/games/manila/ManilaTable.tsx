import { ManilaGuide } from "./ManilaGuide.js";
import { type ManilaAction, type ManilaCommand, type ManilaRoomView } from "@catan/protocol/manila";
import type { WaitingProps } from "../../components/lobby/RoomLobby.js";
import type { RoomUpdates } from "../../room-updates.js";
import type { RoomCommandAck } from "@catan/protocol/platform";
import { getRoom } from "../../api.js";
import { request } from "../../http.js";
import { confirmRoomCommand } from "../../lib/command-confirmation.js";
import { useCommandId } from "../../hooks/use-command-id.js";
import { DisbandRoomControl } from "../../components/DisbandRoomControl.js";
import { useLayoutEffect, useRef } from "react";
import { TableSurface } from "./TableSurface.js";

type Props = WaitingProps<ManilaRoomView> & {
  snapshotEpoch: number;
  updates: RoomUpdates;
  onReturnToLobby: () => Promise<void>;
};
export function ManilaTable({
  room,
  session,
  snapshotEpoch,
  updates,
  onReturnToLobby,
  runBusy,
  setRoom,
  busy,
  error,
  connectionState,
  accountControl,
  handleLeave,
  handleDisband,
}: Props) {
  const idFor = useCommandId(session.playerId);
  const g = room.game!;
  const finished = g.phase.kind === "finished",
    host = session.playerId === room.hostPlayerId;
  // Settled matches retain their pieces and standings after a merchant leaves the room.
  const seats = finished
    ? g.players.map(
        (p, i) =>
          room.members.find((m) => m.id === p.id) ?? {
            id: p.id,
            name: `第 ${i + 1} 席（已离房）`,
            color: "charcoal" as const,
            isHost: false,
          },
      )
    : room.members;
  // A reopened socket can precede its authoritative seat snapshot.
  const disconnectedEpoch = useRef<number | null>(null);
  useLayoutEffect(() => {
    if (connectionState !== "live") disconnectedEpoch.current = snapshotEpoch;
  }, [connectionState, snapshotEpoch]);
  const live = connectionState === "live" && snapshotEpoch !== disconnectedEpoch.current;
  function send(action: ManilaAction) {
    void runBusy(async () => {
      const command: ManilaCommand = { matchId: g.id, expectedRevision: g.revision, action };
      const commandId = idFor(command);
      try {
        const ack = await request<RoomCommandAck>(
          `/api/rooms/${encodeURIComponent(room.id)}/manila/commands`,
          {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ seatToken: session.seatToken, commandId, command }),
          },
        );
        await confirmRoomCommand(updates, session, ack, {
          gameId: "manila",
          matchId: g.id,
          commandId,
          submittedRevision: command.expectedRevision,
          connected: live,
        });
      } catch (e) {
        setRoom(await getRoom(session));
        throw e;
      }
    });
  }
  return (
    <TableSurface
      g={g}
      seats={seats}
      roomId={room.id}
      live={live}
      snapshotEpoch={snapshotEpoch}
      busy={busy}
      error={error}
      host={host}
      send={send}
      handleLeave={handleLeave}
      onReturnToLobby={onReturnToLobby}
      help={(turn) => <ManilaGuide phase={g.phase.kind} turn={turn} />}
      roomControls={
        <>
          {accountControl}
          {host && <DisbandRoomControl room={room} busy={busy} onDisband={handleDisband} />}
        </>
      }
    />
  );
}
