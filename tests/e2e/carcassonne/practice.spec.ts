import { expect, test } from "@playwright/test";
import { primaryPhoneCases } from "../viewport-cases.js";

for (const device of [{ name: "desktop", options: { viewport: { width: 1440, height: 900 } } }, { name: "desktop SVG fallback", options: { viewport: { width: 1280, height: 800 } } }, ...primaryPhoneCases]) {
  test("build a city on a private practice table · " + device.name, async ({ browser, request }) => {
    const host = await (await request.post("/api/rooms", { data: { gameId: "carcassonne", playerName: "房主" } })).json();
    const url = "/api/rooms/" + host.roomId;
    const guest = await (await request.post(url + "/join", { data: { playerName: "练习者" } })).json();
    const context = await browser.newContext({ ...device.options, reducedMotion: "reduce" });
    try {
      await context.addInitScript(s => localStorage.setItem("catan-yltc-seat", JSON.stringify(s)), guest);
      const page = await context.newPage();
      const writes: string[] = [];
      page.on("request", req => { if (req.method() === "POST") writes.push(req.url()); });
      await page.goto("/");
      const enter = page.getByRole("button", { name: "跟着玩一轮" });
      await enter.click();
      const table = page.getByRole("dialog");
      const target = (name: string) => table.locator(`[data-coach="${name}"]`);
      const cue = (name: string) => table.locator(`[data-guide-step="${name}"]`);
      async function act(name: string) {
        await expect(cue(name).locator("[data-spotlight]")).toBeVisible();
        const control = target(name);
        await expect.poll(() => control.evaluate(el => {
          const r = el.getBoundingClientRect();
          return el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
        })).toBe(true);
        if (device.name.startsWith("desktop")) {
          await expect(control).toBeFocused();
          await page.keyboard.press("Enter");
        } else await control.tap();
      }
      await expect(cue("rotate")).toBeVisible();
      await table.getByRole("button", { name: "退出教学" }).click();
      await enter.click();
      if (device.name === "desktop SVG fallback") {
        await expect(table.locator('[data-carc-renderer="ready"]')).toBeVisible();
        await table.locator("canvas").evaluate(el => el.getContext("webgl2")!.getExtension("WEBGL_lose_context")!.loseContext());
        await expect(table.locator('[data-carc-renderer="compatibility"]')).toBeVisible();
      }
      await expect(target("place")).toBeDisabled();
      await target("place").dispatchEvent("click");
      await expect(cue("rotate")).toBeVisible();
      await act("rotate");
      await expect(cue("rotate")).toContainText("再转一下");
      await act("rotate");
      await act("cell-0,-1");
      await act("place");
      await target("meeple-f0").dispatchEvent("click");
      await expect(target("meeple-f0")).toHaveAttribute("aria-pressed", "false");
      await act("meeple-c0");
      await act("submit");
      await expect(cue("score")).toContainText("这座城给你赚了 4 分");
      await expect(target("score")).toContainText("余 7 人");
      await table.getByRole("button", { name: "结束练习" }).click();
      expect(writes).toEqual([]);
      await enter.click();
      await expect(cue("rotate")).toBeVisible();
      expect((await request.post(url + "/start", { data: { seatToken: host.seatToken } })).ok()).toBe(true);
      await expect(table).toHaveCount(0);
      await expect(page.locator("[data-carc-game]")).toBeVisible();
    } finally { await context.close(); }
  });
}
