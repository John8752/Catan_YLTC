import { randomInt, randomUUID } from "node:crypto";
import { createManila, executeManila, fortune, manilaPlayerLimits, wares } from "@catan/game-core/manila";
import {
  projectManila,
  type ManilaRoomView,
  type ManilaCommand,
  type ManilaSettlementV1,
} from "@catan/protocol/manila";
import type { RoomBase } from "../../room-base.js";
import type { ManilaRoomRecord } from "./room-types.js";
import type { MatchRepository } from "../../database/match-repository.js";
import { RoomError } from "../../room-errors.js";
import { commandAck } from "../../platform/command-ack.js";
export class ManilaRoomGame {
  repository: MatchRepository | null = null;
  constructor(
    private readonly now: () => number,
    private readonly notify: (room: ManilaRoomRecord) => void,
    private readonly pick: (n: number) => number = randomInt,
  ) {}
  create(base: RoomBase): ManilaRoomRecord {
    return { ...base, gameId: "manila", game: null };
  }
  capacity() {
    return manilaPlayerLimits.max;
  }
  project(room: ManilaRoomRecord, viewer: string): ManilaRoomView {
    return {
      id: room.id,
      gameId: "manila",
      hostPlayerId: room.hostPlayerId,
      revision: room.revision,
      matchId: room.matchId,
      members: room.members.map(({ id, name, color }) => ({
        id,
        name,
        color,
        isHost: id === room.hostPlayerId,
      })),
      game: room.game ? projectManila(room.game, viewer) : null,
    };
  }
  start(room: ManilaRoomRecord) {
    const ids = room.members.map((m) => m.id);
    if (ids.length < manilaPlayerLimits.min || ids.length > this.capacity())
      throw new RoomError("NOT_ENOUGH_PLAYERS", "马尼拉需要 3–5 人");
    const deck = [...wares, ...wares, ...wares];
    for (let i = deck.length - 1; i > 0; i--) {
      const j = this.pick(i + 1);
      [deck[i], deck[j]] = [deck[j]!, deck[i]!];
    }
    const id = randomUUID();
    room.game = createManila(ids, deck, ids[this.pick(ids.length)]!, id);
    room.matchId = id;
    room.startedAt = this.now();
  }
  reset(room: ManilaRoomRecord) {
    room.game = null;
    room.matchId = null;
    room.startedAt = 0;
    room.appliedCommands.clear();
  }
  command(room: ManilaRoomRecord, actor: string, commandId: string, command: ManilaCommand) {
    const s = room.game;
    if (!s) throw new RoomError("GAME_NOT_STARTED", "尚未开航");
    if (command.matchId !== s.id) throw new RoomError("STALE_MATCH", "对局已更换");
    const key = actor + ":" + commandId;
    if (room.appliedCommands.has(key)) return commandAck(room, commandId, s);
    if (command.expectedRevision !== s.revision)
      throw new RoomError("STALE_REVISION", "航况已更新，请重新操作");
    let next;
    try {
      const faces = command.action.type === "roll" ? Array.from({ length: 3 }, () => 1 + this.pick(6)) : [];
      next = executeManila(s, actor, command.action, faces);
    } catch (error) {
      throw new RoomError("INVALID_REQUEST", error instanceof Error ? error.message : "操作无效");
    }
    if (next.phase.kind === "finished" && this.repository) {
      const data: ManilaSettlementV1 = {
        voyages: next.voyage,
        standings: next.players
          .map((p) => ({
            id: p.id,
            name: room.members.find((m) => m.id === p.id)!.name,
            wealth: fortune(next, p),
          }))
          .sort((a, b) => b.wealth - a.wealth),
      };
      this.repository.save(
        {
          gameId: "manila",
          matchId: s.id,
          dataVersion: 1,
          startedAt: room.startedAt,
          finishedAt: this.now(),
          data,
        },
        room.members.flatMap((m) =>
          m.accountId === null ? [] : [{ accountId: m.accountId, playerId: m.id }],
        ),
      );
    }
    room.game = next;
    room.revision++;
    room.appliedCommands.add(key);
    this.notify(room);
    return commandAck(room, commandId, next);
  }
}
