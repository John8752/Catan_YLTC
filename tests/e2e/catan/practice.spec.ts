import { expect, test } from "@playwright/test";
import { primaryPhoneCases } from "../viewport-cases.js";

for (const device of [{ name: "desktop", options: { viewport: { width: 1280, height: 800 } } }, ...primaryPhoneCases]) {
  test("build beside a wheat field and roll for production · " + device.name, async ({ browser, request }) => {
    const host = await (await request.post("/api/rooms", { data: { gameId: "catan", playerName: "房主" } })).json();
    const url = "/api/rooms/" + host.roomId;
    await request.post(url + "/join", { data: { playerName: "小林" } });
    const guest = await (await request.post(url + "/join", { data: { playerName: "新玩家" } })).json();
    const context = await browser.newContext({ ...device.options, reducedMotion: "reduce" });
    try {
      await context.addInitScript(seat => localStorage.setItem("catan-yltc-seat", JSON.stringify(seat)), guest);
      const page = await context.newPage(); await page.goto("/");
      const enter = page.getByRole("button", { name: "跟着玩一轮" });
      const writes: string[] = [];
      page.on("request", req => { if (req.method() !== "GET") writes.push(req.url()); });
      await enter.click();
      await page.getByRole("button", { name: "退出教学" }).click();
      await enter.click();
      const guide = page.locator("[data-guide-step]:visible");
      const next = (name: string) => guide.getByRole("button", { name, exact: true }).click();
      const mobile = device.name !== "desktop";
      const act = async (key: string) => {
        await expect(guide).toHaveAttribute("data-guide-step", key);
        const control = page.locator(`[data-coach="${key}"]:visible`);
        await expect(control).toBeFocused();
        if (mobile) await control.tap(); else await page.keyboard.press("Enter");
      };
      await next("去选村庄位置");
      await page.locator('[data-build-target-kind="settlement"]:not([data-coach="vertex_33"])').first().dispatchEvent("click");
      await act("vertex_33"); await act("confirm");
      await expect(page.locator('[data-piece-location="vertex_33"]')).toBeVisible();
      await act("edge_48");
      if (mobile) await act("confirm");
      await expect(page.locator('[data-piece-location="edge_48"]')).toBeVisible();
      const grain = page.locator('[data-resource-target="you:grain"] [data-resource-count]');
      await expect(grain).toHaveText("1"); await act("roll");
      await expect(guide).toContainText("骰子是 1 和 2");
      await next("去手牌里看看"); await expect(grain).toHaveText("2");
      await next("结束练习"); expect(writes).toEqual([]);
      await enter.click();
      expect((await request.post(url + "/start", { data: { seatToken: host.seatToken } })).ok()).toBe(true);
      await expect(guide).toHaveCount(0);
      await expect(page.getByLabel("游戏棋盘", { exact: true })).toBeVisible();
    } finally { await context.close(); }
  });
}
