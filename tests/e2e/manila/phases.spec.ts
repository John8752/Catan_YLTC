import { counts, traceHarbor } from "./performance.js";
import { expect, test } from "@playwright/test";
import {
  createManila,
  executeManila,
  wares,
  type ManilaAction,
} from "../../../packages/game-core/src/manila/index.js";
import { projectManila, type ManilaRoomView } from "../../../packages/protocol/src/manila/index.js";
import { iPhone16BrowserAreaCases, primaryPhoneCases } from "../viewport-cases.js";

for (const device of [
  { name: "desktop", options: {} },
  ...iPhone16BrowserAreaCases,
  ...primaryPhoneCases.filter((d) => d.name.includes("Pro Max")),
]) {
  test("phase announcements and final ledger · " + device.name, async ({ browser }, info) => {
    const ctx = await browser.newContext({
      ...device.options,
      reducedMotion: device.name === "desktop" ? "no-preference" : "reduce",
    });
    try {
      const guest = device.name.includes("Pro Max portrait browser-area");
      const host = guest ? "b" : "a";
      const ids = ["a", "b", "c", "d", "e"];
      let s = createManila(ids, [...wares, ...wares, ...wares], "a", "fixture");
      s.prices.jade = 20;
      const members: ManilaRoomView["members"] = ids.map((id, i) => ({
        id,
        isHost: id === host,
        name: "航商" + "长".repeat(18) + i,
        color: "ocean",
      }));
      const room = (): ManilaRoomView => ({
        gameId: "manila",
        id: "HARBOR",
        matchId: s.id,
        revision: s.revision,
        hostPlayerId: host,
        members,
        game: projectManila(s, "a"),
      });
      await ctx.addInitScript(() =>
        localStorage.setItem(
          "catan-yltc-seat",
          JSON.stringify({ roomId: "HARBOR", playerId: "a", seatToken: "test" }),
        ),
      );
      const page = await ctx.newPage();
      await traceHarbor(page);
      let push = () => {};
      await page.routeWebSocket(/\/ws\?/, (route) => {
        push = () => route.send(JSON.stringify({ type: "room_state", room: room() }));
        push();
      });
      await page.route(/\/api\/rooms\/HARBOR\?/, (route) => route.fulfill({ json: room() }));
      const act = (action: ManilaAction) => {
        if (s.phase.kind === "finished") throw Error();
        s = executeManila(s, s.phase.actor, action, [6, 6, 6]);
        push();
      };
      await page.goto("/");
      await expect(page.getByRole("heading", { name: "竞选港务长" })).toBeVisible();
      // Observe each important transition at its live revision, as well as a fresh final snapshot.
      for (let i = 0; i < 5; i++) {
        act({ type: "bid", amount: i === 0 ? 4 : null });
        await expect(
          page.getByRole("status").filter({ hasText: i === 4 ? "轮到你了" : "等待" }),
        ).toBeVisible();
      }
      await expect(page.getByText(/成交价 4 比索/)).toBeVisible();
      await expect(page.locator('[data-mark="cash"]')).toHaveAttribute("data-value", "26");
      const remaining = s.supply.jade;
      act({
        type: "launch",
        purchase: "jade",
        courses: [
          { ware: "jade", position: 3 },
          { ware: "silk", position: 3 },
          { ware: "ginseng", position: 3 },
        ],
      });
      await expect(page.getByText("第 1 航次启航")).toBeVisible();
      await expect(page.locator('[data-mark="jade"]')).toHaveAttribute(
        "data-value",
        "20/" + (remaining - 1) + "/2",
      );
      await expect(page.locator('[data-mark="cash"]')).toHaveAttribute("data-value", "6");
      await expect(page.getByRole("button", { name: /派往/ })).toBeEnabled();
      for (let i = 0; i < 5; i++) act({ type: "place", target: i === 4 ? "portA" : null });
      await expect(page.getByRole("button", { name: /掷第 1 次/ })).toBeVisible();
      await expect(page.locator("figure canvas")).toHaveAttribute("data-harbor-motion", "settled");
      const beforeRoll = await counts(page);
      act({ type: "roll" });
      await expect(page.getByText("第 1 掷 · 货船推进", { exact: true })).toBeVisible();
      if (device.name !== "desktop") {
        await expect.poll(async () => (await counts(page))!.frames - beforeRoll!.frames).toBe(1);
        await expect(page.locator("figure canvas")).toHaveAttribute("data-harbor-motion", "settled");
      }
      act({ type: "place", target: null });
      await expect(page.getByRole("button", { name: /掷第 2 次/ })).toBeVisible();
      act({ type: "roll" });
      await expect(page.getByText("翡翠、丝绸、人参到港", { exact: true })).toBeVisible();
      act({ type: "roll" });
      await expect(page.getByText("本航次结束", { exact: true })).toBeVisible();
      act({ type: "settle" });
      const dialog = page.getByRole("dialog", { name: "终局账本" });
      await expect(dialog).toBeVisible();
      await expect(dialog.getByRole("listitem")).toHaveCount(5);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
        page.viewportSize()!.width + 1,
      );
      const bounds = await dialog.boundingBox(),
        vp = page.viewportSize()!;
      expect(bounds!.x).toBeGreaterThanOrEqual(0);
      expect(bounds!.y).toBeGreaterThanOrEqual(0);
      expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(vp.width + 1);
      expect(bounds!.y + bounds!.height).toBeLessThanOrEqual(vp.height + 1);
      await page.screenshot({ path: info.outputPath("ledger.png") });
      await page.keyboard.press("Escape");
      await expect(dialog).toHaveCount(0);
      members.pop();
      await page.reload();
      await expect(page.getByRole("heading", { name: "航运终局" })).toBeVisible();
      await expect(dialog).toHaveCount(0);
      await expect(page.locator('[data-mark="portA"]')).toHaveAttribute("data-value", "e/true");
      await page.getByRole("button", { name: "查看终局账本" }).click();
      await expect(dialog.getByText("第 5 席（已离房）")).toBeVisible();
      await expect(dialog).toBeVisible();
      await page.keyboard.press("Escape");
      if (guest) {
        await expect(page.getByRole("button", { name: "返回准备室" })).toHaveCount(0);
        await page.route("**/HARBOR/leave", (r) =>
          r.fulfill({ json: { roomDeleted: false, newHostPlayerId: "b" } }),
        );
        await page.getByRole("button", { name: "离开房间" }).click();
        await expect(page.getByRole("button", { name: "加入房间", exact: true })).toBeVisible();
      } else {
        await page.route("**/HARBOR/return-to-lobby", (r) => {
          expect(r.request().postDataJSON().matchId).toBe(s.id);
          return r.fulfill({ json: { ...room(), game: null, matchId: null, revision: s.revision + 1 } });
        });
        await page.getByRole("button", { name: "返回准备室" }).click();
        await expect(page.locator('[data-room-lobby="manila"]')).toBeVisible();
      }
    } finally {
      await ctx.close();
    }
  });
}
