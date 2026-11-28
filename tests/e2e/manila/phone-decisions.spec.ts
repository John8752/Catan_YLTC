import { expect, test, type Locator } from "@playwright/test";
import {
  createManila,
  executeManila,
  wares,
  type ManilaAction,
} from "../../../packages/game-core/src/manila/index.js";
import { projectManila, type ManilaRoomView } from "../../../packages/protocol/src/manila/index.js";
import { primaryPhoneCases } from "../viewport-cases.js";

async function reachable(button: Locator) {
  await expect(button).toBeEnabled();
  await expect
    .poll(() =>
      button.evaluate((el) => {
        const r = el.getBoundingClientRect(),
          x = r.left + r.width / 2,
          y = r.top + r.height / 2;
        return (
          r.height >= 44 &&
          r.bottom <= innerHeight &&
          r.top >= 0 &&
          el.contains(document.elementFromPoint(x, y))
        );
      }),
    )
    .toBe(true);
}
for (const device of primaryPhoneCases.filter(
  (d) => d.name.includes("browser-area") || d.name.includes("Pro Max"),
)) {
  test("phone decisions, waiting and reconnection · " + device.name, async ({ browser }, info) => {
    const ctx = await browser.newContext(device.options),
      page = await ctx.newPage();
    const ids = ["a", "b", "c", "d", "e"];
    let s = createManila(ids, [...wares, ...wares, ...wares], "a", "flow");
    const room = (): ManilaRoomView => ({
      gameId: "manila",
      id: "HARBOR",
      matchId: s.id,
      revision: s.revision,
      hostPlayerId: "a",
      members: ids.map((id, i) => ({
        id,
        name: i === 0 ? "港务长" : "航商" + "海".repeat(16) + i,
        isHost: id === "a",
        color: (["ocean", "pine", "terracotta", "plum", "wheat"] as const)[i]!,
      })),
      game: projectManila(s, "a"),
    });
    let connections = 0;
    let push = () => {},
      drop = () => {},
      permitReconnect = true;
    const act = (action: ManilaAction) => {
      if (s.phase.kind === "finished") throw Error();
      s = executeManila(s, s.phase.actor, action, [4, 4, 4]);
      push();
    };
    const sent: ManilaAction[] = [];
    const button = (name: string | RegExp) =>
      page.getByRole("button", { name, exact: typeof name === "string" });
    async function capture(name: string, primary: string | RegExp) {
      await reachable(button(primary));
      const board = await page.locator("figure").boundingBox();
      expect(board!.y).toBeGreaterThanOrEqual(0);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
      await page.screenshot({ path: info.outputPath(name + ".png") });
    }
    try {
      await page.addInitScript(() =>
        localStorage.setItem(
          "catan-yltc-seat",
          JSON.stringify({ roomId: "HARBOR", playerId: "a", seatToken: "test" }),
        ),
      );
      await page.routeWebSocket(/\/ws\?/, (ws) => {
        connections++;
        push = () => ws.send(JSON.stringify({ type: "room_state", room: room() }));
        drop = () => ws.close({ code: 1001 });
        if (permitReconnect) push();
      });
      await page.route(/\/api\/rooms\/HARBOR\?/, (r) => r.fulfill({ json: room() }));
      await page.route("**/manila/commands", async (r) => {
        const body = r.request().postDataJSON();
        expect(s.phase).toMatchObject({ actor: "a" });
        expect(body.command.expectedRevision).toBe(s.revision);
        sent.push(body.command.action);
        act(body.command.action);
        await r.fulfill({
          json: {
            type: "command_ack",
            gameId: "manila",
            roomId: "HARBOR",
            matchId: s.id,
            commandId: body.commandId,
            roomRevision: s.revision,
            gameRevision: s.revision,
          },
        });
      });
      await page.goto("/");
      await capture("auction", "出价");
      await page.getByRole("spinbutton", { name: "出价" }).fill("0");
      await expect(button("出价")).toBeDisabled();
      await button("加一比索").click();
      await button("出价").click();
      await expect(page.getByRole("status").filter({ hasText: "等待" })).toBeVisible();
      await expect(page.locator("[data-decision-footer]")).toHaveCount(0);
      await button(/我的资产/).click();
      const account = page.getByRole("dialog", { name: "个人账本" });
      await expect(account.getByRole("button", { name: "抵押借 12" })).toBeEnabled();
      for (let i = 0; i < 4; i++) act({ type: "bid", amount: null });
      await account.getByRole("button", { name: "轮到你了 · 返回棋盘" }).click();
      for (const label of ["买入一股", "留岸货物", "翡翠起点", "丝绸起点", "肉豆蔻起点"])
        await reachable(page.getByLabel(label));
      await capture("outfit", /确认启航/);
      await page.getByLabel("翡翠起点").selectOption("4");
      await expect(button(/确认启航/)).toBeDisabled();
      await page.getByLabel("丝绸起点").selectOption("2");
      await button("查看同桌公开状态").click();
      const roster = page.getByRole("dialog", { name: "同桌公开状态" });
      await expect(roster.getByRole("listitem")).toHaveCount(5);
      const rb = await roster.boundingBox();
      expect(rb!.x).toBeGreaterThanOrEqual(0);
      expect(rb!.x + rb!.width).toBeLessThanOrEqual(device.width + 1);
      expect(rb!.y + rb!.height).toBeLessThanOrEqual(device.height + 1);
      await roster.getByRole("button", { name: /返回棋盘/ }).click();
      await expect(page.getByLabel("翡翠起点")).toHaveValue("4");
      await expect(page.getByLabel("丝绸起点")).toHaveValue("2");
      await page.getByLabel("买入一股").selectOption("jade");
      await button(/确认启航/).click();
      if (device.width >= 420) {
        const categories = page.getByRole("group", { name: "岗位类别" });
        await reachable(categories.getByRole("button", { name: "码头与船厂" }));
        await categories.getByRole("button", { name: "码头与船厂" }).click();
        await page.getByRole("radio", { name: /船厂 C/ }).check();
        await expect(button("派往船厂 C")).toBeEnabled();
        await categories.getByRole("button", { name: "特殊岗位" }).click();
        await reachable(page.getByRole("radio", { name: /大领航员/ }));
        await page.getByRole("radio", { name: /大领航员/ }).check();
      } else await page.getByRole("combobox", { name: "派工位置" }).selectOption("largePilot");
      await expect(page.locator("[data-decision-footer]")).toContainText("末掷前可调度 2 格");
      await expect(page.getByText("末掷前可调度 2 格。", { exact: true })).toBeInViewport({ ratio: 1 });
      await capture("dispatch", "派往大领航员");
      const rev = s.revision;
      await button("本航次停止派工").click();
      await button("继续选岗位").click();
      expect(s.revision).toBe(rev);
      await button("派往大领航员").click();
      await expect.poll(() => s.posts.largePilot).toBe("a");
      for (let i = 0; i < 4; i++) act({ type: "place", target: null });
      await reachable(button(/掷第 1 次/));
      await button(/掷第 1 次/).click();
      await button("本航次停止派工").click();
      await button("确认停止派工").click();
      await button(/掷第 2 次/).click();
      for (const ware of ["翡翠", "丝绸", "肉豆蔻"]) await reachable(page.getByLabel(ware + "领航"));
      await page.getByLabel("翡翠领航").selectOption("-1");
      await page.getByLabel("丝绸领航").selectOption("1");
      await capture("pilot", "确认领航");
      await button("确认领航").click();
      await reachable(button(/掷第 3 次/));
      permitReconnect = false;
      drop();
      await expect(button(/掷第 3 次/)).toBeDisabled();
      await expect(page.getByText("正在恢复连接…", { exact: true })).toBeVisible();
      await expect.poll(() => connections).toBe(2);
      await expect(button(/掷第 3 次/)).toBeDisabled();
      permitReconnect = true;
      push();
      await reachable(button(/掷第 3 次/));
      await button(/掷第 3 次/).click();
      await capture("settlement", "分配收益并更新股价");
      await button("分配收益并更新股价").click();
      await expect(page.getByRole("heading", { name: "竞选港务长" })).toBeVisible();
      expect(sent.map((a) => a.type)).toEqual([
        "bid",
        "launch",
        "place",
        "roll",
        "place",
        "roll",
        "pilot",
        "roll",
        "settle",
      ]);
    } finally {
      await ctx.close();
    }
  });
}
