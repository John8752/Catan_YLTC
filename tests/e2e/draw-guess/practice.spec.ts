import { expect, test } from "@playwright/test";
import { primaryPhoneCases } from "../viewport-cases.js";

for (const device of [{ name: "desktop", options: { viewport: { width: 1280, height: 800 } } }, ...primaryPhoneCases]) {
  test("follow a private album from word choice to reveal · " + device.name, async ({ browser, request }) => {
    const host = await (await request.post("/api/rooms", { data: { gameId: "draw-guess", playerName: "房主" } })).json();
    const url = "/api/rooms/" + host.roomId;
    const join = async (playerName: string) => (await request.post(url + "/join", { data: { playerName } })).json();
    const guest = await join("练习者"); await join("队友");
    const context = await browser.newContext({ ...device.options, reducedMotion: "reduce" });
    try {
      const page = await context.newPage();
      await page.goto("/");
      await page.evaluate(seat => localStorage.setItem("catan-yltc-seat", JSON.stringify(seat)), guest);
      await page.reload();
      const enter = page.getByRole("button", { name: "跟着玩一轮" });
      await enter.click();
      const table = page.getByRole("dialog");
      const writes: string[] = [];
      page.on("request", req => { if (req.method() !== "GET") writes.push(req.url()); });
      const cue = (name: string) => table.locator(`[data-guide-step="${name}"]`);
      const target = (name: string) => table.locator(`[data-coach="${name}"]`);
      await target("word-竹子").dispatchEvent("click");
      await expect(cue("word-蜡烛")).toBeVisible();
      await table.getByRole("button", { name: "退出教学" }).click();
      await enter.click();
      if (device.name === "desktop") {
        await expect(target("word-蜡烛")).toBeFocused();
        await page.keyboard.press("Enter");
      } else await target("word-蜡烛").tap();
      async function draw(keepDrawing = false) {
        await expect(table.locator("[data-spotlight]")).toHaveCount(0);
        await expect(target("submit")).toBeDisabled();
        const canvas = target("canvas");
        await expect.poll(() => canvas.evaluate(el => {
          const box = el.getBoundingClientRect();
          return box.width > 100 && document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2) === el;
        })).toBe(true);
        const bounds = (await canvas.boundingBox())!;
        const x = Math.round(bounds.x + bounds.width / 2), y = Math.round(bounds.y + bounds.height / 2);
        if (device.name === "desktop") {
          await expect(canvas).toBeFocused();
          await page.keyboard.down("Space");
          await page.keyboard.press("ArrowDown"); await page.keyboard.up("Space");
        } else await page.touchscreen.tap(x, y);
        await expect(target("submit")).toBeEnabled();
        if (keepDrawing) {
          await table.getByRole("button", { name: "撤销", exact: true }).click();
          await expect(target("submit")).toBeDisabled();
          await table.getByRole("button", { name: "重做", exact: true }).click();
          await canvas.click({ position: { x: 30, y: 30 } });
          await expect(target("submit")).toBeEnabled();
        }
        await target("submit").click();
      }
      await draw();
      await expect(table.getByRole("img", { name: "传来的画作" })).toBeVisible();
      await target("guess").fill("球");
      await expect(target("submit")).toBeDisabled();
      await target("guess").fill("气球");
      await target("submit").click();
      await draw(true);
      for (const [i, label] of ["看小林猜的词", "看小安的画", "结束练习"].entries()) {
        await expect(cue("reveal-" + i)).toBeVisible();
        await expect(target("reveal-" + i)).toBeInViewport();
        await table.getByRole("button", { name: label }).click();
      }
      expect(writes).toEqual([]);
      await enter.click();
      expect((await request.post(url + "/start", { data: { seatToken: host.seatToken } })).ok()).toBe(true);
      await expect(page.getByRole("dialog", { name: "传画猜词教学牌桌" })).toHaveCount(0);
      await expect(page.getByRole("dialog", { name: "选个词，再开画" })).toBeVisible();
    } finally { await context.close(); }
  });
}
