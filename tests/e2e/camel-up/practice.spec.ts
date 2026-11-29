import { expect, test } from "@playwright/test";
import { primaryPhoneCases } from "../viewport-cases.js";

for (const device of [{ name: "desktop", options: { viewport: { width: 1280, height: 800 } } }, ...primaryPhoneCases]) {
  test("bet on a stacked camel, place a tile and earn seven coins · " + device.name, async ({ browser, request }) => {
    const host = await (await request.post("/api/rooms", { data: { gameId: "camel-up", playerName: "房主" } })).json();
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
      await next("我押红驼");
      if (mobile) await act("open-ticket");
      await page.locator('[data-coach="ticket-blue"]:visible').dispatchEvent("click");
      await act("ticket-red");
      await next("看小林摇骰"); await next("看小安摇骰");
      await act(mobile ? "open-tile" : "tab-tile"); await act("space-6");
      await next("看小林摇骰"); await next("看小安摇骰");
      await act("roll");
      await expect(guide).toContainText("到了第 7 格");
      await expect(page.getByText("红驼，第 7 格，从下数第 2 层")).toHaveCount(1);
      await next("看看我赚了多少");
      await expect(guide).toContainText("变成了 10 枚");
      await expect(page.locator('[data-coach="wallet"]:visible')).toContainText("10");
      await next("结束练习"); expect(writes).toEqual([]);
      await enter.click();
      expect((await request.post(url + "/start", { data: { seatToken: host.seatToken } })).ok()).toBe(true);
      await expect(guide).toHaveCount(0);
      await expect(page.getByRole("heading", { name: "等待朋友行动" })).toBeVisible();
    } finally { await context.close(); }
  });
}
