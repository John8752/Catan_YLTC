import { expect, it, vi } from "vitest";
import type { ManilaAction } from "@catan/game-core/manila";
import type { RoomBase } from "../../room-base.js";
import { ManilaRoomGame } from "./room-game.js";
import { manilaCommandSchema } from "./routes.js";

it("deduplicates rolls, settles once, and starts a fresh match in the same seats", () => {
  const members: RoomBase["members"] = ["a", "b", "c"].map((id, i) => ({
    id,
    name: id,
    color: (["ocean", "coral", "wheat"] as const)[i]!,
    accountId: "account-" + id,
    seatToken: "seat-" + id,
  }));
  const pick = vi.fn((n: number) => n - 1),
    adapter = new ManilaRoomGame(
      () => 100,
      () => {},
      pick,
    );
  const save = vi.fn();
  adapter.repository = { save, history: () => ({ matches: [], nextOffset: null }) };
  const room = adapter.create({
    id: "ABCDEF",
    matchId: null,
    startedAt: 0,
    lastActiveAt: 0,
    seed: 1,
    hostPlayerId: "a",
    revision: 0,
    members,
    appliedCommands: new Set(),
  });
  adapter.start(room);
  const first = room.matchId;
  for (let i = 0; i < 200; i++) {
    const s = room.game!,
      phase = s.phase;
    if (phase.kind === "finished") break;
    let action: ManilaAction;
    switch (phase.kind) {
      case "auction":
        action = { type: "bid", amount: null };
        break;
      case "outfit":
        action = {
          type: "launch",
          purchase: null,
          courses: [
            { ware: "jade", position: 3 },
            { ware: "silk", position: 3 },
            { ware: "ginseng", position: 3 },
          ],
        };
        break;
      case "place":
        action = { type: "place", target: null };
        break;
      case "roll":
        action = { type: "roll" };
        break;
      case "settle":
        action = { type: "settle" };
        break;
      default:
        throw Error(phase.kind);
    }
    const command = { matchId: s.id, expectedRevision: s.revision, action };
    const ack = adapter.command(room, phase.actor, "once-" + i, command);
    const draws = pick.mock.calls.length;
    expect(adapter.command(room, phase.actor, "once-" + i, command)).toEqual(ack);
    expect(pick.mock.calls.length).toBe(draws);
    expect(() => adapter.command(room, phase.actor, "stale-" + i, command)).toThrow();
  }
  expect(room.game!.phase.kind).toBe("finished");
  expect(save).toHaveBeenCalledTimes(1);
  const [record, owners] = save.mock.calls[0]!;
  expect(record).toMatchObject({ gameId: "manila", matchId: first, dataVersion: 1, data: { voyages: 4 } });
  expect(record.data.standings).toHaveLength(3);
  expect(JSON.stringify(record)).not.toContain("shares");
  expect(owners).toHaveLength(3);
  adapter.reset(room);
  adapter.start(room);
  expect(room.game!.id).not.toBe(first);
  expect(room.members).toEqual(members);
});
it("accepts a roll intent and rejects client dice", () => {
  const payload = {
    seatToken: "token",
    commandId: "roll",
    command: { matchId: "match", expectedRevision: 1, action: { type: "roll" } },
  };
  expect(manilaCommandSchema.safeParse(payload).success).toBe(true);
  expect(
    manilaCommandSchema.safeParse({
      ...payload,
      command: { ...payload.command, action: { type: "roll", faces: [6, 6, 6] } },
    }).success,
  ).toBe(false);
});
