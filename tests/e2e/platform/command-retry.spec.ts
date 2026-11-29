import { expect, test } from "@playwright/test";
import type { AnyRoomView, RoomSession } from "../../../packages/protocol/src/platform/index.js";

for (const [gameId, actionName] of [
  ["camel-up", /摇动金字塔/], ["texas-holdem", /^跟注/], ["manila", /^出价$/],
] as const) test(`${gameId} reuses the accepted command receipt after losing both replies`, async ({ browser, request }) => {
  const host: RoomSession = await (await request.post("/api/rooms", { data: { gameId, playerName: "甲" } })).json();
  const url = "/api/rooms/" + host.roomId;
  const seats = [host];
  for (const playerName of ["乙", "丙"]) seats.push(await (await request.post(url + "/join", { data: { playerName } })).json());
  const started: AnyRoomView = await (await request.post(url + "/start", { data: { seatToken: host.seatToken } })).json();
  const phase = started.game!.phase;
  const actorId = phase.kind === "racing" ? phase.activePlayerId : phase.kind === "betting" ? phase.actorId : phase.kind === "auction" ? phase.actor : null;
  const actor = seats.find(seat => seat.playerId === actorId)!;
  const snapshot = async (): Promise<AnyRoomView> => (await request.get(url, { params: { seatToken: actor.seatToken } })).json();
  const before = await snapshot();
  const context = await browser.newContext({ reducedMotion: "reduce" });
  try {
    await context.addInitScript(seat => localStorage.setItem("catan-yltc-seat", JSON.stringify(seat)), actor);
    const page = await context.newPage(), ids: string[] = [];
    // Deliver the seat's real baseline but drop the accepted command's WebSocket update.
    await page.routeWebSocket("**/ws?*", socket => socket.send(JSON.stringify({ type: "room_state", room: before })));
    let droppedRead = false, recovered = false;
    await page.route("**" + url + "?*", async route => {
      if (ids.length === 1) { droppedRead = true; await route.abort(); }
      else { await route.continue(); if (ids.length === 2) recovered = true; }
    });
    await page.route("**" + url + "/" + gameId + "/commands", async route => {
      ids.push(route.request().postDataJSON().commandId);
      const accepted = await route.fetch();
      expect(accepted.ok()).toBe(true);
      if (ids.length === 1) await route.abort();
      else await route.fulfill({ response: accepted });
    });
    await page.goto("/");
    const action = page.getByRole("button", { name: actionName });
    await action.click();
    await expect.poll(() => droppedRead).toBe(true);
    await expect(action).toBeEnabled();
    const applied = await snapshot();
    expect(applied.game!.revision).toBe(before.game!.revision + 1);
    await action.click();
    await expect.poll(() => ids.length).toBe(2);
    await expect.poll(() => recovered).toBe(true);
    await expect(action.and(page.locator(":enabled"))).toHaveCount(0);
    expect(ids[0]).toBeTruthy();
    expect(ids[1]).toBe(ids[0]);
    expect((await snapshot()).game!.revision).toBe(applied.game!.revision);
  } finally {
    await context.close();
    await request.post(url + "/disband", { data: { seatToken: host.seatToken } });
  }
});
