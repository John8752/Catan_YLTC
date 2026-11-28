import { expect, test } from "@playwright/test";
import {
  createManila,
  executeManila,
  wares,
  type ManilaAction,
  type ManilaState,
} from "../../../packages/game-core/src/manila/index.js";
import { projectManila, type ManilaRoomView } from "../../../packages/protocol/src/manila/index.js";
import { counts, traceHarbor } from "./performance.js";
import { iPhone16BrowserAreaCases, primaryPhoneCases } from "../viewport-cases.js";

for (const device of [
  ...iPhone16BrowserAreaCases,
  ...primaryPhoneCases.filter((d) => d.name.includes("Pro Max portrait browser-area")),
]) {
  test("two pirates, both pilots and separate prize berths · " + device.name, async ({ browser }, info) => {
    const ctx = await browser.newContext({
      ...device.options,
      recordVideo: {
        dir: info.outputPath("recording"),
        size: { width: device.width, height: device.height },
      },
    });
    const page = await ctx.newPage();
    await traceHarbor(page);
    const ids = ["a", "b", "c"];
    let state: ManilaState = createManila(ids, [...wares, ...wares, ...wares], "a", "fixed-voyage");
    state.phase = { kind: "roll", actor: "a" };
    state.rolls = 1;
    state.pirates = ["c", "b"];
    state.withdrawn = [...ids];
    state.posts = { smallPilot: "b", largePilot: "a", portA: "b", yardA: "c", insurance: "a" };
    state.punts = (["jade", "silk", "nutmeg"] as const).map((ware, i) => ({
      ware,
      position: i === 0 ? 9 : 8,
      destination: "sea",
      crew: ["a"],
      plundered: false,
    }));
    const room = (): ManilaRoomView => ({
      gameId: "manila",
      id: "HARBOR",
      matchId: state.id,
      revision: state.revision,
      hostPlayerId: "a",
      members: ids.map((id, i) => ({
        id,
        name: ["阿青", "阿蓝", "阿橙"][i]!,
        color: (["ocean", "lavender", "coral"] as const)[i]!,
        isHost: id === "a",
      })),
      game: projectManila(state, "b"),
    });
    let send = () => {};
    function act(action: ManilaAction, faces: number[] = []) {
      if (state.phase.kind === "finished") throw Error();
      state = executeManila(state, state.phase.actor, action, faces);
      send();
    }
    try {
      await page.addInitScript(() =>
        localStorage.setItem(
          "catan-yltc-seat",
          JSON.stringify({ roomId: "HARBOR", playerId: "b", seatToken: "test" }),
        ),
      );
      await page.routeWebSocket(/\/ws\?/, (r) => {
        send = () => r.send(JSON.stringify({ type: "room_state", room: room() }));
        send();
      });
      await page.route(/\/api\/rooms\/HARBOR\?/, (r) => r.fulfill({ json: room() }));
      await page.route("**/manila/commands", async (r) => {
        const body = r.request().postDataJSON();
        expect(state.phase).toMatchObject({ actor: "b" });
        act(body.command.action);
        await r.fulfill({
          json: {
            type: "command_ack",
            gameId: "manila",
            roomId: "HARBOR",
            matchId: state.id,
            commandId: body.commandId,
            roomRevision: state.revision,
            gameRevision: state.revision,
          },
        });
      });
      await page.goto("/");
      const surface = page.locator("figure canvas");
      const settle = async () => {
        await expect(surface).toHaveAttribute("data-harbor-motion", "settled");
      };
      await settle();
      const before = (await counts(page))!;
      act({ type: "roll" }, [4, 2, 5]);
      await expect(page.getByRole("heading", { name: "海盗登船" })).toBeVisible();
      await expect.poll(async () => (await counts(page))!.frames - before.frames).toBeGreaterThan(1);
      await settle();
      await page.locator("figure").screenshot({ path: info.outputPath("boarding.png") });
      await page.getByRole("button", { name: "查看同桌公开状态" }).click();
      const publicView = page.getByRole("dialog", { name: "同桌公开状态" });
      const former = publicView.locator('[data-public-seat="c"]'),
        promoted = publicView.locator('[data-public-seat="b"]');
      await expect(former).toContainText("海盗船长");
      await expect(promoted).toContainText("第二海盗");
      await expect(promoted).toContainText("小领航员");
      act({ type: "board", ware: "jade" });
      await expect(former).toContainText("翡翠船 ×1");
      await expect(former).not.toContainText("海盗船长");
      await expect(promoted).toContainText("海盗船长");
      await page.screenshot({ path: info.outputPath("public-seats.png") });
      await publicView.getByRole("button", { name: /返回棋盘/ }).click();
      await expect(page.getByRole("button", { name: "留在海盗船" })).toBeVisible();
      await settle();
      await page.getByRole("button", { name: "留在海盗船" }).click();
      await expect(page.locator('[data-mark="seat-b"]')).toHaveAccessibleName(/留在海盗船/);
      await page.getByRole("button", { name: "保持船位" }).click();
      await expect(page.locator('[data-mark="seat-b"]')).toHaveAccessibleName(/保持船位/);
      const bounds = await page.locator("figure").boundingBox();
      expect(bounds!.y).toBeGreaterThanOrEqual(0);
      expect(bounds!.y + bounds!.height).toBeLessThanOrEqual(device.height);
      act({
        type: "pilot",
        moves: [
          { ware: "jade", steps: -1 },
          { ware: "nutmeg", steps: -1 },
        ],
      });
      await expect(page.locator('[data-ware="jade"]')).toHaveAttribute("data-position", "12");
      await settle();
      act({ type: "roll" }, [1, 4, 1]);
      await expect(page.getByRole("heading", { name: "分配劫船" })).toBeVisible();
      await settle();
      await page.locator("figure").screenshot({ path: info.outputPath("interception.png") });
      await page.getByRole("radio", { name: "肉豆蔻" }).check();
      await expect(page.getByRole("button", { name: "肉豆蔻送往船厂" })).toBeEnabled();
      await page.getByRole("radio", { name: "翡翠" }).check();
      await page.screenshot({ path: info.outputPath("pirate-choice.png") });
      await page.getByRole("button", { name: "翡翠送到码头" }).click();
      await expect(page.locator('[data-ware="jade"]')).toHaveAttribute("data-destination", "port");
      await settle();
      await page.getByRole("button", { name: "送往船厂" }).click();
      await expect(page.locator('[data-ware="nutmeg"]')).toHaveAttribute("data-destination", "yard");
      await settle();
      await expect(page.locator('[data-mark="yardA"]')).toHaveAttribute("data-value", "c/true");
      await page.locator("figure").screenshot({ path: info.outputPath("routed.png") });
      await surface.evaluate((el) => el.dispatchEvent(new Event("webglcontextlost", { cancelable: true })));
      const map = page.getByRole("img", { name: "航道俯视图" });
      await expect(map.locator('[data-piece="seized-nutmeg"]')).toBeVisible();
      await expect(map.locator('[data-piece="seized-jade"]')).toBeVisible();
      await expect(map.locator('[data-piece="jade-0"]')).toHaveCount(0);
      act({ type: "settle" });
      await expect(page.locator('[data-mark="jade"]')).toHaveAttribute("data-value", /^5\//);
      await expect(map.locator('[data-piece="raider"]')).toHaveCount(0);
    } finally {
      await ctx.close();
    }
  });
}
