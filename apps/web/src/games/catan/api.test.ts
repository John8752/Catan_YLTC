import { afterEach, expect, it, vi } from "vitest";
import { ApiError } from "../../http.js";
import { type PlayerSession } from "../../room-session.js";
import { requestAiCommentary, submitGameCommand } from "./api.js";

const session: PlayerSession = { roomId: "BAB434", playerId: "player_1", seatToken: "seat" };

afterEach(() => {
  vi.unstubAllGlobals();
});

function stubRejection(code: string, message: string): void {
  vi.stubGlobal("fetch", vi.fn(async () => new Response(
    JSON.stringify({ error: { code, message } }),
    { status: 400, headers: { "content-type": "application/json" } },
  )));
}

it("carries the server's code alongside the message it shows the player", async () => {
  stubRejection("NOT_YOUR_TURN", "现在不是你的回合");

  // The message is what the player reads; the code is what App.tsx reads to
  // decide whether the local room copy is stale and worth refetching.
  const caught = await submitGameCommand(session, 7, { type: "EndTurn" }).catch((error: unknown) => error);

  expect(caught).toBeInstanceOf(ApiError);
  expect(caught).toMatchObject({ code: "NOT_YOUR_TURN", message: "现在不是你的回合" });
});

it("keeps a stale revision distinguishable from a refused move", async () => {
  stubRejection("STALE_REVISION", "游戏状态已更新，请重试");

  const caught = await submitGameCommand(session, 7, { type: "RollDice" }).catch((error: unknown) => error);

  expect((caught as ApiError).code).toBe("STALE_REVISION");
});

it("requests AI commentary through the server without exposing provider credentials", async () => {
  let capturedUrl: string | URL | Request = "";
  let capturedInit: RequestInit | undefined;
  const fetchMock: typeof fetch = async (input, init) => {
    capturedUrl = input;
    capturedInit = init;
    return new Response(JSON.stringify({
      mode: "summary",
      revision: 9,
      content: "局势胶着。",
    }), { status: 200, headers: { "content-type": "application/json" } });
  };
  vi.stubGlobal("fetch", fetchMock);

  await requestAiCommentary(session, 9, "summary");

  expect(capturedUrl).toBe("/api/rooms/BAB434/ai-commentary");
  expect(capturedInit).toMatchObject({ method: "POST" });
  expect(String(capturedInit?.body)).toBe(JSON.stringify({ seatToken: "seat", expectedRevision: 9, mode: "summary" }));
  expect(JSON.stringify(capturedInit?.headers)).not.toContain("deepseek");
});

it("requests compact acknowledgements and only uploads the command", async () => {
  const fetch = vi.fn(async () => new Response(JSON.stringify({ commandId: "id", roomId: "BAB434", roomRevision: 8, gameRevision: 8 })));
  vi.stubGlobal("fetch", fetch);
  await submitGameCommand(session, 7, { type: "EndTurn" }, undefined, "id");
  const body = JSON.parse(String((fetch.mock.calls[0] as unknown as [string, RequestInit])[1].body));
  expect(body).toEqual({ seatToken: "seat", expectedRevision: 7, commandId: expect.any(String), responseMode: "ack", command: { type: "EndTurn" } });
});

it("rejects a receipt for a different submission, match or revision", async () => {
  for (const wrong of [{ commandId: "other" }, { matchId: "old" }, { gameRevision: 2 }]) {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ roomId: session.roomId,
      matchId: "m", commandId: "retry", gameRevision: 8, roomRevision: 9, ...wrong }))));
    await expect(submitGameCommand(session, 7, { type: "EndTurn" }, "m", "retry")).rejects.toThrow("操作确认");
  }
});

it("scopes a legacy ACK with no match field to its original command", async () => {
  const ack = { commandId: "retry", roomId: session.roomId, roomRevision: 9, gameRevision: 8 };
  vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify(ack))));
  await expect(submitGameCommand(session, 7, { type: "EndTurn" }, "old-table", "retry")).resolves.toEqual({ ...ack, matchId: "old-table" });
});
