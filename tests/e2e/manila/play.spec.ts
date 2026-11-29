import { traceHarbor, counts } from "./performance.js";
import { writeFile } from "node:fs/promises";
import { test, expect, type APIRequestContext } from "@playwright/test";
import type { RoomSession } from "../../../packages/protocol/src/platform/index.js";
import type { ManilaAction, ManilaRoomView } from "../../../packages/protocol/src/manila/index.js";
import { iPhone16BrowserAreaCases, primaryPhoneCases } from "../viewport-cases.js";
async function post(request: APIRequestContext, url: string, data: unknown) {
  const r = await request.post(url, { data });
  expect(r.ok(), await r.text()).toBe(true);
  return r.json();
}
for (const device of [{ name: "desktop", options: {} }, ...primaryPhoneCases]) {
  test(
    "join a voyage, dispatch workers and reconnect · " + device.name,
    async ({ request, browser }, info) => {
      const host: RoomSession = await post(request, "/api/rooms", {
        gameId: "manila",
        playerName: "港务商人",
      });
      const roomUrl = "/api/rooms/" + host.roomId,
        seats = [host];
      for (let i = 1; i < 3; i++)
        seats.push(await post(request, roomUrl + "/join", { playerName: "航商" + i }));
      const start: ManilaRoomView = await post(request, roomUrl + "/start", { seatToken: host.seatToken });
      const opener = seats.find(
        (s) => start.game!.phase.kind === "auction" && start.game!.phase.actor === s.playerId,
      )!;
      const context = await browser.newContext(device.options);
      try {
        await context.addInitScript((s) => localStorage.setItem("catan-yltc-seat", JSON.stringify(s)), {
          seatToken: opener.seatToken,
          roomId: host.roomId,
          playerId: opener.playerId,
        });
        const page = await context.newPage();
        await traceHarbor(page);
        await page.addInitScript(() => {
          // Unlock on the opening auction before any public event. The audio engine
          // caches a separate buffer for each cue, so we can recognize later turn reminders.
          let firstTurn: AudioBuffer | null = null;
          const original = AudioBufferSourceNode.prototype.start;
          AudioBufferSourceNode.prototype.start = function (...args) {
            firstTurn ??= this.buffer;
            const dataset = document.documentElement.dataset;
            if (this.buffer === firstTurn) dataset.turns = String(1 + Number(dataset.turns ?? 0));
            else dataset.publicCues = String(1 + Number(dataset.publicCues ?? 0));
            document.documentElement.dataset.harborCues = String(
              1 + Number(document.documentElement.dataset.harborCues ?? 0),
            );
            original.apply(this, args);
          };
        });
        await page.goto("/");
        const view = async (): Promise<ManilaRoomView> =>
          (await request.get(roomUrl + "?seatToken=" + opener.seatToken)).json();
        async function act(action: ManilaAction) {
          const g = (await view()).game!;
          if (g.phase.kind === "finished") throw Error();
          const actor = g.phase.actor;
          await post(request, roomUrl + "/manila/commands", {
            seatToken: seats.find((s) => s.playerId === actor)!.seatToken,
            commandId: "test-" + g.revision,
            command: { matchId: g.id, expectedRevision: g.revision, action },
          });
        }
        const turns = () => page.evaluate(() => Number(document.documentElement.dataset.turns ?? 0));
        await page.getByRole("button", { name: "开启音效" }).click();
        await expect.poll(turns).toBe(1);
        // Hold the network request: local feedback must precede the authoritative result.
        let allow!: () => void;
        const hold = new Promise<void>((resolve) => {
          allow = resolve;
        });
        await page.route(
          "**/manila/commands",
          async (route) => {
            await hold;
            await route.continue();
          },
          { times: 1 },
        );
        const clickToFeedback = page.evaluate(
          () =>
            new Promise<number>((resolve) => {
              document.addEventListener(
                "click",
                () => {
                  const start = performance.now();
                  const observer = new MutationObserver(() => {
                    if (document.body.textContent?.includes("正在提交…")) {
                      observer.disconnect();
                      resolve(performance.now() - start);
                    }
                  });
                  observer.observe(document.body, { childList: true, subtree: true, characterData: true });
                },
                { capture: true, once: true },
              );
            }),
        );
        await page.getByRole("button", { name: "出价", exact: true }).click();
        let feedbackMs: number;
        try {
          await expect(page.getByText("正在提交…", { exact: true })).toBeVisible();
          feedbackMs = await clickToFeedback;
        } finally {
          allow();
        }
        await expect.poll(async () => (await view()).game!.revision).toBe(1);
        await act({ type: "bid", amount: null });
        await act({ type: "bid", amount: null });
        await expect.poll(turns).toBe(2); // Won the auction and now prepares the boats.
        await page.getByRole("button", { name: /确认启航/ }).click();
        await expect.poll(turns).toBe(3); // Same seat, first worker.
        await page.getByRole("button", { name: /派往/ }).click();
        await expect.poll(async () => (await view()).game!.revision).toBe(5);
        for (let i = 0; i < 3; i++) await act({ type: "place", target: null });
        const canvas = await page.locator("figure canvas").elementHandle();
        await page.evaluate(
          () =>
            new Promise<void>((resolve) =>
              requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
            ),
        );
        await expect(page.getByRole("button", { name: "关闭音效" })).toBeVisible();
        const cues = () => page.evaluate(() => Number(document.documentElement.dataset.harborCues ?? 0));
        const publicCues = () => page.evaluate(() => Number(document.documentElement.dataset.publicCues ?? 0));
        const cuesBefore = await publicCues();
        const surface = page.locator("figure canvas");
        await expect(surface).toHaveAttribute("data-harbor-motion", "settled");
        const before = (await counts(page))!;
        await page.getByRole("button", { name: /掷第 1 次/ }).click();
        await expect.poll(async () => (await view()).game!.rolls).toBe(1);
        await expect.poll(async () => (await counts(page))?.frames ?? 0).toBeGreaterThan(before.frames);
        await expect(surface).toHaveAttribute("data-harbor-motion", "settled");
        const after = (await counts(page))!;
        await page.waitForTimeout(150);
        expect(await counts(page)).toEqual(after);
        const frameCount = after.frames - before.frames,
          draws = after.draws - before.draws;
        expect(frameCount).toBeGreaterThan(1);
        expect(frameCount).toBeLessThanOrEqual(23);
        expect(draws / frameCount).toBeLessThan(65);
        expect(await canvas!.evaluate((c) => c === document.querySelector("figure canvas"))).toBe(true);
        await writeFile(
          info.outputPath("interaction.json"),
          JSON.stringify({ viewport: page.viewportSize(), feedbackMs, frameCount, draws }),
        );
        await expect.poll(publicCues).toBe(cuesBefore + 1);
        await page.getByRole("button", { name: "关闭音效" }).click();
        await page.reload();
        await expect(page.locator("figcaption")).toContainText("翡翠");
        expect(await cues()).toBe(0);
        await expect(page.getByRole("button", { name: "开启音效" })).toBeVisible();
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
        await page.screenshot({ path: info.outputPath("harbor.png") });
        if (device.name.includes("full-canvas")) {
          const bars = primaryPhoneCases.find(
            (d) => d.width === page.viewportSize()!.width && d.name.includes("browser-area"),
          )!;
          await page.setViewportSize({ width: bars.width, height: bars.height });
          await page.addStyleTag({
            content:
              "main { padding-top: max(44px,env(safe-area-inset-top)); padding-bottom: max(34px,env(safe-area-inset-bottom)); }",
          });
          const figure = await page.locator("figure").boundingBox();
          const panel = await page.getByRole("region", { name: "航次操作" }).boundingBox();
          expect(figure!.y).toBeGreaterThanOrEqual(44);
          expect(panel!.y).toBeGreaterThanOrEqual(figure!.y + figure!.height);
          expect(panel!.height).toBeGreaterThan(85);
          expect(panel!.y + panel!.height).toBeLessThanOrEqual(bars.height - 33);
        }
      } finally {
        await context.close();
        await post(request, roomUrl + "/disband", { seatToken: host.seatToken });
      }
    },
  );
}

test("create in the catalog, join from a second browser, and keep the harbor idle between commands", async ({
  browser,
  request,
}) => {
  const large = primaryPhoneCases.find((d) => d.name.includes("Pro Max portrait browser-area"))!;
  const hostContext = await browser.newContext(large.options);
  const page = await hostContext.newPage();
  const guestContext = await browser.newContext(iPhone16BrowserAreaCases[0]!.options);
  const guest = await guestContext.newPage();
  const readSeat = (p: typeof page) =>
    p.evaluate(
      () =>
        JSON.parse(localStorage.getItem("catan-yltc-seat")!) as Pick<
          RoomSession,
          "roomId" | "playerId" | "seatToken"
        >,
    );
  const errors: string[] = [];
  for (const p of [page, guest]) p.on("pageerror", (e) => errors.push(e.message));
  let host: Awaited<ReturnType<typeof readSeat>> | undefined;
  try {
    await page.addInitScript(() => {
      const proto = WebGL2RenderingContext.prototype,
        draw = proto.drawElements;
      proto.drawElements = function (...args) {
        const c = this.canvas;
        if (c instanceof HTMLCanvasElement)
          c.dataset.testDraws = String(1 + Number(c.dataset.testDraws ?? 0));
        return draw.apply(this, args);
      };
    });
    await page.goto("/");
    await page.getByLabel("显示名称", { exact: true }).fill("港口商人");
    await page.getByRole("radio", { name: "马尼拉", exact: true }).check();
    await page.getByRole("button", { name: "创建马尼拉房间" }).click();
    await expect(page.locator('[data-room-lobby="manila"]')).toBeVisible();
    host = await readSeat(page);
    await expect(page.getByRole("button", { name: "开始马尼拉航运" })).toBeDisabled();
    await expect(page.getByText("还差 2 人就能开局")).toBeVisible();
    await guest.goto("/");
    await guest.getByLabel("显示名称", { exact: true }).fill("同船的朋友");
    await guest.getByLabel("六位房间码").fill(host.roomId);
    await guest.getByRole("button", { name: "加入房间", exact: true }).click();
    await expect(guest.locator('[data-room-lobby="manila"]')).toBeVisible();
    await expect(guest.getByText("等待房主开始")).toBeVisible();
    await post(request, "/api/rooms/" + host.roomId + "/join", { playerName: "第三位商人" });
    await page.getByRole("button", { name: "开始马尼拉航运" }).click();
    for (const p of [page, guest]) await expect(p.getByRole("heading", { name: "竞选港务长" })).toBeVisible();
    const canvas = page.locator("figure canvas");
    await expect(canvas).toHaveAttribute("data-test-draws", /^[1-9]/);
    const before = await canvas.getAttribute("data-test-draws");
    const buildsBefore = await canvas.getAttribute("data-harbor-piece-builds");
    expect(Number(buildsBefore)).toBeGreaterThan(0);
    await page.getByRole("button", { name: "查看同桌公开状态" }).click();
    const publicList = page.getByRole("list", { name: "各座位公开状态" });
    const publicBefore = await publicList.innerText();
    expect(publicBefore).toContain("持股 2 股");
    await guest.getByText(/我的资产 · 30 比索/).click();
    await guest.getByRole("button", { name: "抵押借 12" }).click();
    await expect(guest.getByText(/我的资产 · 42 比索/)).toBeVisible();
    await expect(page.getByText(/我的资产 · 30 比索/)).toBeVisible();
    await expect(guest.locator('[data-mark="loans"]')).toHaveAttribute("data-value", "1");
    await expect(page.locator('[data-mark="loans"]')).toHaveAttribute("data-value", "0");
    expect(await publicList.innerText()).toBe(publicBefore);
    await guest.getByRole("button", { name: "付 15 赎回" }).click();
    await expect(guest.locator('[data-mark="cash"]')).toHaveAttribute("data-value", "27");
    await expect(guest.locator('[data-mark="loans"]')).toHaveAttribute("data-value", "0");
    expect(await publicList.innerText()).toBe(publicBefore);
    await page
      .getByRole("dialog", { name: "同桌公开状态" })
      .getByRole("button", { name: /返回棋盘/ })
      .click();
    expect(await canvas.getAttribute("data-test-draws")).toBe(before);
    await expect(canvas).toHaveAttribute("data-harbor-piece-builds", buildsBefore!);
    await canvas.evaluate((el) => el.dispatchEvent(new Event("webglcontextlost", { cancelable: true })));
    await expect(page.getByRole("img", { name: "航道俯视图" })).toBeVisible();
    expect(errors).toEqual([]);
  } finally {
    await guestContext.close();
    await hostContext.close();
    if (host) await post(request, "/api/rooms/" + host.roomId + "/disband", { seatToken: host.seatToken });
  }
});
