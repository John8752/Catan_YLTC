import { expect, test } from "@playwright/test";
import { primaryPhoneCases } from "../viewport-cases.js";

for (const device of [{ name: "desktop", options: { viewport: { width: 1280, height: 800 } } }, ...primaryPhoneCases]) {
  test("call, check and win a private practice hand · " + device.name, async ({ browser, request }) => {
    const host = await (await request.post("/api/rooms", { data: { gameId: "texas-holdem", playerName: "房主" } })).json();
    const url = "/api/rooms/" + host.roomId;
    const guest = await (await request.post(url + "/join", { data: { playerName: "新人" } })).json();
    const context = await browser.newContext({ ...device.options, reducedMotion: "reduce" });
    try {
      const page = await context.newPage();
      await page.goto("/");
      await page.evaluate(seat => localStorage.setItem("catan-yltc-seat", JSON.stringify(seat)), guest);
      await page.reload();
      const enter = page.getByRole("button", { name: "跟着玩一轮" });
      const table = page.getByRole("dialog", { name: "德州扑克教学牌桌" });
      const writes: string[] = [];
      page.on("request", req => { if (req.method() !== "GET") writes.push(req.url()); });
      await enter.click();
      await expect(table.locator('[data-guide-step="hole"]')).toContainText("两张 A");
      await table.getByRole("button", { name: "退出教学" }).click();
      await enter.click();
      const next = (name: string) => table.getByRole("button", { name, exact: true }).click();
      const act = async (key: string) => {
        const control = table.locator(`[data-coach="${key}"]`);
        await expect(control).toBeFocused();
        if (device.name === "desktop") await page.keyboard.press("Enter");
        else await control.tap();
      };
      await next("轮到我了");
      await table.getByText("弃牌", { exact: true }).dispatchEvent("click");
      await expect(table.locator('[data-guide-step="call"]')).toBeVisible();
      await act("call");
      await expect(table.locator('[data-coach="pot"]')).toContainText("40");
      await next("翻开前三张");
      await expect(table.locator('[data-coach="board"] [aria-label="待发公共牌"]')).toHaveCount(2);
      await next("看看能怎么行动");
      for (const pending of [1, 0]) {
        await act("check");
        await expect(table.locator('[data-coach="board"] [aria-label="待发公共牌"]')).toHaveCount(pending);
      }
      await act("check");
      await expect(table.locator('[data-guide-step="winner"]')).toContainText("净赚 20 枚");
      await expect(table.locator('[data-poker-stack="you"]')).toContainText("1,020");
      await next("结束练习");
      expect(writes).toEqual([]);
      await enter.click();
      expect((await request.post(url + "/start", { data: { seatToken: host.seatToken } })).ok()).toBe(true);
      await expect(table).toHaveCount(0);
      await expect(page.getByRole("region", { name: "公共牌桌" })).toBeVisible();
    } finally { await context.close(); }
  });
}
