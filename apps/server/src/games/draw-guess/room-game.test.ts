import { afterEach, describe, expect, it, vi } from "vitest";
import type { AnyRoomView, RoomSession, MatchRecord } from "@catan/protocol/platform";
import { REVEAL_INTERVAL_MS, REVEAL_INTRO_MS, type DrawGuessRoomView } from "@catan/protocol/draw-guess";
import { RoomRegistry } from "../../rooms.js";
import { buildApp } from "../../app.js";

const registries: RoomRegistry[] = [];
afterEach(() => { for (const registry of registries.splice(0)) registry.dispose(); vi.useRealTimers(); });
function setup(count = 6, accountId: string | null = "account-a") {
  let seed = 40;
  const registry = new RoomRegistry({ nextSeed: () => ++seed }); registries.push(registry);
  const host = registry.createRoom("甲", accountId, "draw-guess");
  const sessions = [host, ...Array.from({ length: count - 1 }, (_, i) => registry.joinRoom(host.roomId, `朋友${i}`))];
  registry.startRoom(host.roomId, host.seatToken);
  return { registry, host, sessions };
}
function view(registry: RoomRegistry, session: RoomSession): DrawGuessRoomView {
  const room = registry.getRoom(session.roomId, session.seatToken); if (room.gameId !== "draw-guess") throw Error("wrong game"); return room;
}
function finishWork(registry: RoomRegistry, sessions: RoomSession[]) {
  for (let step = 0; step < sessions.length; step++) {
    const views = sessions.map((session) => view(registry, session));
    sessions.forEach((session, i) => { const game = views[i]!.game!, task = game.task!;
      registry.executeDrawCommand(session.roomId, session.seatToken, `submit-${step}-${i}`, { type: "submit", matchId: game.id, taskId: task.id,
        page: task.kind === "opening" ? { kind: "opening", word: task.suggestions[0]!, strokes: [{ color: "#222222", width: 8, points: [[5, 5], [50, 50]] }] } : task.kind === "drawing" ? { kind: "drawing", strokes: [{ color: "#222222", width: 8, points: [[5, 5], [50, 50]] }] } : { kind: "text", text: "秘".repeat(task.hintLength ?? 3) } }); });
  }
}
describe("draw-guess server", () => {
  it("acknowledges private checkpoints without echoing ink and reconciles old sequences only to their seat", async () => {
    const { registry, host, sessions } = setup(6, null), app = await buildApp(registry);
    const updates: AnyRoomView[] = [];
    const unsubscribe = registry.subscribe(host.roomId, sessions[1]!.seatToken, room => updates.push(room));
    updates.length = 0;
    try {
      const game = view(registry, host).game!, task = game.task!;
      const points = Array.from({ length: 1500 }, (_, i) => [i % 800, i % 600]);
      const command = { type: "draft", matchId: game.id, taskId: task.id, sequence: 2, page: {
        kind: "opening", word: task.suggestions[0], strokes: [{ color: "#222222", width: 8, points }],
      } };
      const payload = { seatToken: host.seatToken, commandId: "checkpoint-2", responseMode: "draft_ack", command };
      const url = `/api/rooms/${host.roomId}/draw-guess/commands`;
      const response = await app.inject({ method: "POST", url, payload });
      expect(response.statusCode).toBe(200);
      const stored = view(registry, host);
      expect(response.json()).toEqual({ type: "draft_ack", roomId: host.roomId, gameId: "draw-guess", playerId: host.playerId,
        matchId: game.id, taskId: task.id, sequence: 2, commandId: "checkpoint-2", roomRevision: stored.revision, gameRevision: stored.game!.revision });
      const bytes = Buffer.byteLength(response.body), full = Buffer.byteLength(JSON.stringify(stored));
      expect(bytes).toBeLessThan(full / 20);
      const stale = await app.inject({ method: "POST", url, payload: { ...payload, command: { ...command, sequence: 1 } } });
      expect(stale.json<DrawGuessRoomView>().game!.task!.draft).toEqual({ sequence: 2, page: command.page });
      expect(view(registry, host).revision).toBe(stored.revision);
      expect(updates).toEqual([]);
      expect(view(registry, sessions[1]!).game!.task!.draft).toBeNull();
    } finally { unsubscribe(); await app.close(); }
  });

  it("rerolls over HTTP privately, deduplicates retries and preserves the opening deadline", async () => {
    const { registry, host, sessions } = setup(6, null), app = await buildApp(registry);
    const original = view(registry, host).game!, other = view(registry, sessions[1]!).game!;
    const updates: AnyRoomView[] = [];
    const unsubscribe = registry.subscribe(host.roomId, sessions[1]!.seatToken, (room) => updates.push(room));
    updates.length = 0;
    try {
      const payload = { seatToken: host.seatToken, commandId: "reroll-receipt", command: { type: "reroll", matchId: original.id, taskId: original.task!.id, sequence: 1, page: { kind: "opening", word: "", strokes: [] } } };
      const post = () => app.inject({ method: "POST", url: `/api/rooms/${host.roomId}/draw-guess/commands`, payload });
      const response = await post(); expect(response.statusCode).toBe(200);
      const next = response.json<DrawGuessRoomView>().game!;
      expect(next.task!.suggestions).toHaveLength(6);
      expect(next.task!.suggestions.every((word) => !original.task!.suggestions.includes(word))).toBe(true);
      expect(next.deadline?.deadlineAt).toBe(original.deadline?.deadlineAt);
      expect(next.task!.draft).toMatchObject({ sequence: 1, page: { word: "", strokes: [] } });
      const retry = (await post()).json<DrawGuessRoomView>().game!;
      expect(retry.revision).toBe(next.revision); expect(retry.task!.suggestions).toEqual(next.task!.suggestions);
      expect(updates).toEqual([]);
      const otherAfter = view(registry, sessions[1]!).game!;
      expect(otherAfter.task).toEqual(other.task);
      for (const word of next.task!.suggestions) expect(JSON.stringify(otherAfter)).not.toContain(word);
      expect(next).not.toHaveProperty("wordSeed"); expect(next).not.toHaveProperty("suggestionRounds");
    } finally { unsubscribe(); await app.close(); }
  });

  it("starts a full unsubmitted round when the first seat is the last to time out", () => {
    vi.useFakeTimers();
    const { registry, host, sessions } = setup(3);
    for (const session of sessions) {
      const game = view(registry, session).game!, task = game.task!;
      const command = { matchId: game.id, taskId: task.id, page: { kind: "opening" as const, word: task.suggestions[0]!, strokes: [{ color: "#222222", width: 8, points: [[20, 30]] as const }] } };
      registry.executeDrawCommand(host.roomId, session.seatToken, "opening", session === host ? { ...command, type: "draft", sequence: 1 } : { ...command, type: "submit" });
    }
    vi.advanceTimersByTime(90_000);
    for (const session of sessions) {
      const game = view(registry, session).game!;
      expect(game.phase).toEqual({ kind: "work", step: 1 });
      expect(game.task?.submitted).toBe(false);
      expect(game.progress.every((player) => !player.submitted)).toBe(true);
      expect(game.deadline?.deadlineAt).toBe(Date.now() + 60_000);
    }
    for (const session of sessions) {
      const game = view(registry, session).game!;
      registry.executeDrawCommand(host.roomId, session.seatToken, "guess", { type: "submit", matchId: game.id, taskId: game.task!.id, page: { kind: "text", text: "猜".repeat(game.task!.hintLength!) } });
    }
    expect(view(registry, host).game?.phase).toEqual({ kind: "work", step: 2 });
  });
  it("uses a two-second intro and four-second pages while deduplicating and broadcasting reactions", () => {
    vi.useFakeTimers();
    const { registry, host, sessions } = setup(3);
    finishWork(registry, sessions);
    expect(view(registry, host).game?.deadline?.durationMs).toBe(2_000);
    vi.advanceTimersByTime(1_999);
    expect(view(registry, host).game?.albums).toEqual([]);
    vi.advanceTimersByTime(1);
    const first = view(registry, host).game!;
    expect(first.phase).toEqual({ kind: "reveal", cursor: 1 });
    expect(first.deadline?.durationMs).toBe(4_000);
    const updates: DrawGuessRoomView[] = [];
    registry.subscribe(host.roomId, sessions[1]!.seatToken, (room) => updates.push(room as DrawGuessRoomView));
    const command = { type: "react" as const, matchId: first.id, albumOwnerId: first.albums[0]!.ownerId, step: 0, reaction: "up" as const };
    registry.executeDrawCommand(host.roomId, host.seatToken, "click-1", command);
    registry.executeDrawCommand(host.roomId, host.seatToken, "click-1", command);
    registry.executeDrawCommand(host.roomId, host.seatToken, "click-2", command);
    registry.executeDrawCommand(host.roomId, sessions[1]!.seatToken, "click-1", { ...command, reaction: "down" });
    expect(updates).toHaveLength(4); // initial snapshot plus three distinct clicks
    expect(updates.at(-1)?.game?.albums[0]?.pages[0]?.reactions).toEqual({ up: 2, down: 1 });
    expect(view(registry, host).game?.deadline?.deadlineAt).toBe(first.deadline?.deadlineAt);
    vi.advanceTimersByTime(3_999);
    expect(view(registry, host).game?.phase).toEqual({ kind: "reveal", cursor: 1 });
    vi.advanceTimersByTime(1);
    expect(view(registry, host).game?.phase).toEqual({ kind: "reveal", cursor: 2 });
    vi.advanceTimersByTime(4_000 * 8);
    expect(view(registry, host).game?.phase.kind).toBe("finished");
    registry.executeDrawCommand(host.roomId, host.seatToken, "after-finish", command);
    expect(view(registry, sessions[2]!).game?.albums[0]?.pages[0]?.reactions.up).toBe(3);
    registry.returnToLobby(host.roomId, host.seatToken, first.id);
    const next = registry.startRoom(host.roomId, host.seatToken);
    expect(() => registry.executeDrawCommand(host.roomId, host.seatToken, "old", command)).toThrow();
    expect((next as DrawGuessRoomView).game?.albums).toEqual([]);
  });
  it("rejects wrong-length HTTP submissions but accepts a corrected retry", async () => {
    const { registry, host, sessions } = setup(3, null);
    for (const session of sessions) {
      const game = view(registry, session).game!;
      registry.executeDrawCommand(host.roomId, session.seatToken, "opening", { type: "submit", matchId: game.id, taskId: game.task!.id, page: { kind: "opening", word: game.task!.suggestions[0]!, strokes: [{ color: "#222222", width: 8, points: [[1, 2]] }] } });
    }
    const app = await buildApp(registry);
    try {
      const game = view(registry, host).game!, task = game.task!;
      const post = (text: string) => app.inject({ method: "POST", url: `/api/rooms/${host.roomId}/draw-guess/commands`, payload: { seatToken: host.seatToken, commandId: "guess", command: { type: "submit", matchId: game.id, taskId: task.id, page: { kind: "text", text } } } });
      expect((await post("猜".repeat(task.hintLength! + 1))).json()).toMatchObject({ error: { code: "GUESS_LENGTH_MISMATCH" } });
      expect(view(registry, host).game?.task?.submitted).toBe(false);
      expect((await post("猜".repeat(task.hintLength!))).statusCode).toBe(200);
      expect(view(registry, host).game?.task?.submitted).toBe(true);
    } finally { await app.close(); }
  });
  it.each([3, 4, 5, 6])("accepts all %i same-snapshot submissions, reveals in order, settles and replays in-place", (count) => {
    vi.useFakeTimers();
    const { registry, sessions, host } = setup(count);
    const records: MatchRecord[] = [];
    registry.configureMatchRepository({ save: (record) => records.push(record), history: () => ({ matches: [], nextOffset: null }) });
    const before = view(registry, host).game!;
    finishWork(registry, sessions);
    expect(view(registry, host).game?.phase).toEqual({ kind: "reveal", cursor: 0 });
    expect(() => registry.returnToLobby(host.roomId, host.seatToken, before.id)).toThrow();
    for (let cursor = 0; cursor < count ** 2; cursor++) {
      vi.advanceTimersByTime(cursor === 0 ? REVEAL_INTRO_MS : REVEAL_INTERVAL_MS);
      expect(view(registry, host).game?.albums.flatMap((album) => album.pages)).toHaveLength(cursor + 1);
      expect(view(registry, sessions[1]!).game?.phase).toEqual({ kind: "reveal", cursor: cursor + 1 });
    }
    expect(records).toHaveLength(0);
    vi.advanceTimersByTime(REVEAL_INTERVAL_MS);
    expect(view(registry, host).game?.phase.kind).toBe("finished");
    expect(records).toHaveLength(1); expect(records[0]).toMatchObject({ gameId: "draw-guess", matchId: before.id, dataVersion: 1 });
    expect(JSON.stringify(records)).not.toContain("秘"); expect(JSON.stringify(records)).not.toContain("strokes");
    const lobby = registry.returnToLobby(host.roomId, host.seatToken, before.id);
    expect(lobby.gameId).toBe("draw-guess"); expect(lobby.game).toBeNull(); expect(lobby.matchId).toBeNull(); expect(lobby.members).toHaveLength(count);
    const newMatch = registry.startRoom(host.roomId, host.seatToken);
    expect(newMatch.matchId).not.toBe(before.id);
    expect(() => registry.executeDrawCommand(host.roomId, host.seatToken, "old-submit", { type: "submit", matchId: before.id, taskId: before.task!.id, page: { kind: "text", text: "上一局" } })).toThrow();
  });
  it("keeps drafts private, ignores stale sequences, survives disconnect and times out once", () => {
    vi.useFakeTimers(); vi.setSystemTime(1_000_000);
    const { registry, host, sessions } = setup(3); const guest = sessions[1]!;
    const updates: AnyRoomView[] = [];
    registry.subscribe(host.roomId, guest.seatToken, (room) => updates.push(room));
    const game = view(registry, host).game!;
    const command = { type: "draft" as const, matchId: game.id, taskId: game.task!.id, sequence: 2, page: { kind: "opening" as const, word: game.task!.suggestions[0]!, strokes: [{ color: "#222222", width: 8, points: [[5, 5]] as const }] } };
    registry.executeDrawCommand(host.roomId, host.seatToken, "draft", command);
    registry.executeDrawCommand(host.roomId, host.seatToken, "older", { ...command, sequence: 1, page: { ...command.page, word: game.task!.suggestions[1]! } });
    expect(updates).toHaveLength(1); expect(JSON.stringify(view(registry, guest))).not.toContain(command.page.word);
    expect(view(registry, host).game?.task?.draft?.sequence).toBe(2);
    vi.advanceTimersByTime(90_000);
    expect(view(registry, host).game?.phase).toEqual({ kind: "work", step: 1 }); expect(updates).toHaveLength(2);
    expect(view(registry, guest).game?.task?.input).toEqual({ kind: "drawing", strokes: command.page.strokes });
    const deadline = view(registry, host).game?.deadline;
    expect(deadline?.deadlineAt).toBe(Date.now() + 60_000);
    expect(() => registry.executeDrawCommand(host.roomId, host.seatToken, "late", command)).toThrow();
    registry.disbandRoom(host.roomId, host.seatToken); vi.advanceTimersByTime(300_000); expect(registry.roomCount).toBe(0);
  });
  it("automatically retries a failed final settlement without losing or duplicating it", () => {
    vi.useFakeTimers();
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      const { registry, host, sessions } = setup(3); finishWork(registry, sessions);
      vi.advanceTimersByTime(REVEAL_INTRO_MS + REVEAL_INTERVAL_MS * 8);
      const save = vi.fn().mockImplementationOnce(() => { throw Error("disk full"); });
      registry.configureMatchRepository({ save, history: () => ({ matches: [], nextOffset: null }) });
      vi.advanceTimersByTime(REVEAL_INTERVAL_MS);
      expect(view(registry, host).game?.phase).toEqual({ kind: "reveal", cursor: 9 });
      vi.advanceTimersByTime(REVEAL_INTERVAL_MS);
      expect(view(registry, host).game?.phase.kind).toBe("finished");
      vi.advanceTimersByTime(REVEAL_INTERVAL_MS * 5);
      expect(save).toHaveBeenCalledTimes(2);
    } finally { log.mockRestore(); }
  });
  it("continues revealing after the host disconnects and cancels timers on disband", () => {
    vi.useFakeTimers();
    const { registry, host, sessions } = setup(3);
    const disconnect = registry.subscribe(host.roomId, host.seatToken, () => {});
    finishWork(registry, sessions); disconnect();
    vi.advanceTimersByTime(REVEAL_INTRO_MS + REVEAL_INTERVAL_MS);
    expect(view(registry, sessions[1]!).game?.phase).toEqual({ kind: "reveal", cursor: 2 });
    registry.disbandRoom(host.roomId, host.seatToken);
    vi.advanceTimersByTime(REVEAL_INTERVAL_MS * 20);
    expect(registry.roomCount).toBe(0);
  });
  it("deduplicates an opening submission after advancement without restarting the deadline", () => {
    vi.useFakeTimers();
    const { registry, host, sessions } = setup(3);
    const game = view(registry, host).game!;
    const command = { type: "submit" as const, matchId: game.id, taskId: game.task!.id, page: { kind: "opening" as const, word: game.task!.suggestions[0]!, strokes: [{ color: "#222222", width: 8, points: [[1, 2]] as const }] } };
    registry.executeDrawCommand(host.roomId, host.seatToken, "opening", command);
    vi.advanceTimersByTime(90_000);
    const deadline = view(registry, sessions[1]!).game?.deadline?.deadlineAt;
    const duplicate = registry.executeDrawCommand(host.roomId, host.seatToken, "opening", command);
    expect(duplicate.game?.phase).toEqual({ kind: "work", step: 1 });
    expect(duplicate.game?.deadline?.deadlineAt).toBe(deadline);
  });
  it("validates HTTP game scope, rejects forged expiry and oversized drawing payloads", async () => {
    const { registry, host } = setup(3, null); const app = await buildApp(registry);
    try {
      const game = view(registry, host).game!;
      const post = (command: unknown) => app.inject({ method: "POST", url: `/api/rooms/${host.roomId}/draw-guess/commands`, payload: { seatToken: host.seatToken, commandId: "x", command } });
      expect((await post({ type: "expire", matchId: game.id, step: 0 })).statusCode).toBe(400);
      expect((await post({ type: "reveal", matchId: game.id, expectedCursor: 0 })).statusCode).toBe(400);
      expect((await post({ type: "submit", matchId: game.id, taskId: game.task!.id, page: { kind: "text", text: "a".repeat(81) } })).statusCode).toBe(400);
      expect((await app.inject({ method: "POST", url: `/api/rooms/${host.roomId}/commands`, payload: { seatToken: host.seatToken, expectedRevision: 1, commandId: "x", command: { type: "RollDice" } } })).json()).toMatchObject({ error: { code: "WRONG_GAME" } });
      const catan = registry.createRoom("卡坦玩家", null, "catan");
      expect((await app.inject({ method: "POST", url: `/api/rooms/${catan.roomId}/draw-guess/commands`, payload: { seatToken: catan.seatToken, commandId: "x", command: { type: "submit", matchId: "fake", taskId: "fake", page: { kind: "text", text: "hi" } } } })).json()).toMatchObject({ error: { code: "WRONG_GAME" } });
    } finally { await app.close(); }
  });
});
