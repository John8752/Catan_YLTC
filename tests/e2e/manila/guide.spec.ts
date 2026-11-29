import { expect, test } from "@playwright/test";
import { primaryPhoneCases } from "../viewport-cases.js";

for (const device of [{ name: "desktop", options: {} }, ...primaryPhoneCases]) {
  test(
    "practice decisions, settlement and live handoff · " + device.name,
    async ({ request, browser }, info) => {
      const host = await (
        await request.post("/api/rooms", { data: { gameId: "manila", playerName: "房主" } })
      ).json();
      const url = "/api/rooms/" + host.roomId;
      const guest = await (await request.post(url + "/join", { data: { playerName: "练习者" } })).json();
      for (let i = 3; i <= 5; i++)
        await request.post(url + "/join", { data: { playerName: "港口商人" + i } });
      const context = await browser.newContext(device.options);
      try {
        const page = await context.newPage();
        await page.goto("/");
        await page.getByRole("radio", { name: "马尼拉" }).check();
        await page.getByRole("button", { name: "怎么玩" }).click();
        await expect(page.getByText("从第一次叫价到航次结算")).toBeVisible();
        await page.keyboard.press("Escape");
        await page.evaluate((s) => localStorage.setItem("catan-yltc-seat", JSON.stringify(s)), guest);
        await page.reload();
        await page.getByRole("button", { name: "跟着玩一轮" }).click();
        const d = page.getByRole("dialog");
        const cmd = (name: string | RegExp) => d.getByRole("button", { name, exact: true });
        const requests: string[] = [];
        page.on("request", (r) => {
          if (r.method() === "POST") requests.push(r.url());
        });
        await cmd("出价").click();
        await cmd(/确认启航/).click();
        await expect(d.getByText("派出伙计 · 轮到你了")).toBeVisible();
        expect(await d.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
        await page.screenshot({ path: info.outputPath("practice-placement.png") });
        for (let i = 1; i <= 3; i++) {
          await cmd(/派往翡翠/).click();
          await cmd("掷第 " + i + " 次航行骰").click();
        }
        await cmd("分配收益并更新股价").click();
        await expect(d.getByText("你的第一份航次账本")).toBeVisible();
        await expect(d.getByText(/翡翠 · 到港/)).toBeVisible();
        await expect(d.getByText(/结算前现金 15，结算后 51/)).toBeVisible();
        await cmd("重新练习").click();
        await cmd("放弃竞价").click();
        await cmd("观看港务长装货备航").click();
        await cmd("本航次停止派工").click();
        await cmd("确认停止派工").click();
        for (let i = 0; i < 3; i++) await cmd("观看港务长掷骰行船").click();
        await cmd("观看港务长结算本航次").click();
        await expect(d.getByText("你的第一份航次账本")).toBeVisible();
        await expect(d.getByText(/结算前现金 30，结算后 30/)).toBeVisible();
        expect(requests).toEqual([]);
        expect((await request.post(url + "/start", { data: { seatToken: host.seatToken } })).ok()).toBe(true);
        await expect(d).toHaveCount(0);
        await page.getByRole("button", { name: "玩法", exact: true }).click();
        await expect(d.getByRole("button", { name: /竞选港务长 · 当前阶段/ })).toHaveAttribute(
          "aria-expanded",
          "true",
        );
        await cmd("回到牌桌").click();
        await expect(page.getByRole("region", { name: "航次操作" })).toBeVisible();
      } finally {
        await context.close();
      }
    },
  );
}
