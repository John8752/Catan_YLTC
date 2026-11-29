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
        const cue = (name: string) => d.locator('[data-guide-step="' + name + '"]');
        await expect(cue("harbor")).toBeVisible();
        await expect(d.locator('[data-coach="harbor"] figure').first()).toBeVisible();
        await cmd("开始竞价").click();
        await expect(d.locator('[data-coach="bid"]')).toBeFocused();
        expect(await d.getByText("放弃竞价", { exact: true }).evaluate((el) => !!el.closest("[inert]"))).toBe(
          true,
        );
        await cmd("出价").click();
        const buy = d.locator('[data-coach="purchase"]');
        await buy.selectOption("silk");
        await expect(cue("purchase")).toBeVisible();
        await buy.selectOption("jade");
        await d.locator('[data-coach="start-jade"]').selectOption("4");
        await d.locator('[data-coach="start-silk"]').selectOption("2");
        await cmd(/确认启航/).click();
        const assign = cmd("派往翡翠");
        await expect(assign).toBeVisible();
        const visibleTarget = await assign.evaluate((el) => {
          const r = el.getBoundingClientRect(),
            x = r.left + r.width / 2,
            y = r.top + r.height / 2;
          return (
            r.height >= 44 &&
            r.bottom <= innerHeight &&
            r.top >= 0 &&
            el.contains(document.elementFromPoint(x, y))
          );
        });
        expect(visibleTarget).toBe(true);
        if (device.name.includes("Pro Max portrait browser-area")) {
          const full = primaryPhoneCases.find((c) => c.name.includes("Pro Max portrait full-canvas"))!;
          const area = primaryPhoneCases.find((c) => c.name === device.name)!;
          for (const size of [full, area]) {
            await page.setViewportSize({ width: size.width, height: size.height });
            await expect
              .poll(async () => {
                const control = await assign.boundingBox();
                const ring = await cue("assign").locator("[data-spotlight]").boundingBox();
                return (
                  control &&
                  ring &&
                  Math.abs(control.y - 3 - ring.y) < 1 &&
                  Math.abs(control.x - 3 - ring.x) < 1
                );
              })
              .toBe(true);
          }
        }
        await page.screenshot({ path: info.outputPath("guided-table.png") });
        await assign.click();
        await cmd("掷第 1 次航行骰").click();
        await expect(cue("harbor")).toContainText("翡翠走到了第 8 格");
        await cmd("回到派工").click();
        await cmd("本航次停止派工").click();
        await cmd("确认停止派工").click();
        await cmd("掷第 2 次航行骰").click();
        await expect(cue("harbor")).toContainText("翡翠船靠岸了");
        await cmd("看最后一掷").click();
        await cmd("掷第 3 次航行骰").click();
        await cmd("分配收益并更新股价").click();
        await expect(cue("balance")).toContainText("你手里有 55 比索了");
        await cmd("结束练习").click();
        await page.getByRole("button", { name: "跟着玩一轮" }).click();
        await expect(cue("harbor")).toBeVisible();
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
