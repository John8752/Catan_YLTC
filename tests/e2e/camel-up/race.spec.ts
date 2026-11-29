import { camelDelta } from "../../../packages/protocol/src/camel-up/stream.js";
import { expect, test, type APIRequestContext, type Browser, type Page, type WebSocketRoute } from "@playwright/test";
import type { CamelRoomView } from "@catan/protocol/camel-up";
import type { RoomSession } from "@catan/protocol/platform";
import { createCamelUp, executeCamelUp, RACING_CAMELS } from "../../../packages/game-core/src/camel-up/index.js";
import { projectCamelUp } from "../../../packages/protocol/src/camel-up/index.js";
import { primaryPhoneCases, iPhone14BrowserAreaCase, type ViewportCase } from "../viewport-cases.js";
async function table(request: APIRequestContext, count = 3) {
  const response = await request.post("/api/rooms", { data: { playerName: "沙漠领航员", gameId: "camel-up" } }); expect(response.ok()).toBe(true);
  const host = await response.json() as RoomSession<CamelRoomView>, seats = [host];
  for (let i = 1; i < count; i++) {
    const joined = await request.post(`/api/rooms/${host.roomId}/join`, { data: { playerName: `来自绿洲的远行旅客${i}` } }); expect(joined.ok()).toBe(true); seats.push(await joined.json());
  }
  return seats;
}
async function seatPage(browser: Browser, seat: RoomSession, options: ViewportCase["options"] = {}, fixture?: CamelRoomView) {
  const context = await browser.newContext(options);
  await context.addInitScript(session => localStorage.setItem("catan-yltc-seat", JSON.stringify(session)), { roomId: seat.roomId, playerId: seat.playerId, seatToken: seat.seatToken });
  const page = await context.newPage();
  if (fixture) {
    await page.route(`**/api/rooms/${seat.roomId}?*`, route => route.fulfill({ json: fixture }));
    await page.routeWebSocket("**/ws?*", socket => socket.send(JSON.stringify({ type: "room_state", room: fixture })));
  }
  await page.goto("/"); await expect(page.getByRole("heading", { name: /^骆驼大赛/ }).first()).toBeVisible(); return { context, page };
}
async function snapshot(page: Page, seat: RoomSession) {
  const response = await page.request.get(`/api/rooms/${seat.roomId}?seatToken=${encodeURIComponent(seat.seatToken)}`); expect(response.ok()).toBe(true); return await response.json() as CamelRoomView;
}
test("three seats place private bets, reconnect, finish and replay", async ({ browser, request }, info) => {
  const seats = await table(request), tabs = await Promise.all(seats.map(seat => seatPage(browser, seat)));
  try {
    const host = tabs[0]!.page, other = tabs[1]!.page;
    await host.getByRole("button", { name: "开始骆驼大赛", exact: true }).click();
    await expect(host.getByRole("heading", { name: "轮到你了" })).toBeVisible();
    const publicView = JSON.stringify(await snapshot(other, seats[1]!));
    for (const seat of seats) expect(publicView).not.toContain(seat.seatToken);
    expect(publicView).not.toContain('"seatToken"');
    expect(publicView).not.toContain('"accountId"');
    await host.getByRole("tab", { name: "终局卡" }).click();
    const receipt = host.waitForResponse(r => r.url().endsWith('/camel-up/commands') && r.request().method() === 'POST');
    await host.getByRole("button", { name: "蓝驼", exact: true }).click();
    expect((await (await receipt).json()).type).toBe('command_ack');
    await expect(host.locator("[data-camel-feedback=finish-bet]")).toContainText("秘密押注");
    await expect(other.getByRole("heading", { name: "轮到你了" })).toBeVisible();
    expect((await snapshot(other, seats[1]!)).game?.ownFinishBets).toEqual([]);
    await other.getByRole("button", { name: "领取绿驼赛段票" }).click();
    await tabs[2]!.page.getByRole("button", { name: /摇动金字塔/ }).click();
    await host.reload(); await expect(host.getByText("暗投冠军 · 蓝驼", { exact: true })).toBeVisible();
    await expect(host.locator("[data-camel-feedback]")).toHaveCount(0);
    await expect(host.getByTestId("three-arena")).toHaveAttribute("data-renderer", "three");
    await host.screenshot({ path: info.outputPath("desktop-race.png"), fullPage: true });
    let room = await snapshot(host, seats[0]!), step = 0;
    const matchId = room.matchId;
    while (room.game?.phase.kind === "racing" && step < 500) {
      const activeId = room.game.phase.activePlayerId, active = seats.find(s => s.playerId === activeId)!;
      const response = await request.post(`/api/rooms/${active.roomId}/camel-up/commands`, { data: { seatToken: active.seatToken, commandId: `finish-${step++}`, command: { type: "roll", matchId: room.matchId, expectedRevision: room.game.revision } } });
      expect(response.ok()).toBe(true); expect((await response.json()).type).toBe("command_ack"); room = await snapshot(host, seats[0]!);
    }
    expect(room.game?.phase.kind).toBe("finished");
    for (const { page } of tabs) await expect(page.getByLabel("最终金币排名")).toBeVisible();
    const receiptButton = host.getByRole("dialog").getByRole("button", { name: /^(确认本段结算|看完了)$/ });
    await host.addLocatorHandler(receiptButton, async () => { await receiptButton.click(); }, { noWaitAfter: true });
    await host.getByRole("button", { name: "再来一局", exact: true }).click(); await host.getByRole("button", { name: "开始骆驼大赛", exact: true }).click();
    expect((await snapshot(host, seats[0]!)).matchId).not.toBe(matchId);
  } finally { for (const tab of tabs) await tab.context.close(); }
});

for (const viewport of [...primaryPhoneCases, iPhone14BrowserAreaCase]) test(`six-player portrait controls, safe areas and overflow · ${viewport.name}`, async ({ browser, request }, info) => {
  const seats = await table(request, 6), { context, page } = await seatPage(browser, seats[0]!, viewport.options);
  try {
    await page.getByRole("button", { name: "开始骆驼大赛", exact: true }).click();
    await expect(page.getByTestId("three-arena")).toHaveAttribute("data-renderer", "three");
    await expect(page.getByRole("button", { name: /摇动金字塔/ })).toBeEnabled();
    const noOverflow = async () => expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await noOverflow();
    const dock = page.getByLabel("底部行动区");
    await expect(dock).toBeVisible();
    const dockBounds = await dock.boundingBox(); expect(dockBounds!.y + dockBounds!.height).toBeLessThanOrEqual(viewport.height + 1);
    expect(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight)).toBe(true);
    await page.getByRole("button", { name: "观众牌", exact: true }).click();
    const positions = page.getByLabel("按格号放观众牌"); await expect(positions).toBeVisible();
    const button = positions.getByRole("button").first(); const bounds = await button.boundingBox(); expect(bounds!.height).toBeGreaterThanOrEqual(44);
    await button.click(); await expect(page.getByRole("dialog")).not.toBeVisible(); await expect(page.getByRole("heading", { name: "等待朋友行动" })).toBeVisible();
    await expect(page.getByTestId("three-arena")).toHaveAttribute("data-renderer", "three");
    await page.evaluate(() => document.fonts.ready);
    expect(await page.evaluate(() => [...document.fonts].some(font => /YLTC Smiley Sans/.test(font.family) && font.status === "loaded"))).toBe(true);
    await page.screenshot({ path: info.outputPath("phone-race.png"), fullPage: true, scale: "css" });
    await page.getByRole("button", { name: "玩法", exact: true }).click(); await expect(page.getByRole("dialog")).toBeVisible(); await page.getByRole("dialog").getByRole("button", { name: "关闭" }).click();
    // Browser bars changing the available height and an explicit safe-area inset.
    await page.addStyleTag({ content: "main { padding-bottom: max(34px, env(safe-area-inset-bottom)) !important; padding-top: max(44px, env(safe-area-inset-top)) !important; }" });
    await page.setViewportSize({ width: viewport.width, height: viewport.height - 70 }); await noOverflow();
    await page.getByRole("button", { name: "房间", exact: true }).click(); await expect(page.getByRole("dialog").getByLabel("房间玩家").getByRole("listitem")).toHaveCount(6); await noOverflow();
    await page.screenshot({ path: info.outputPath("phone-room.png"), fullPage: true });
  } finally { await context.close(); }
});

for (const viewport of primaryPhoneCases.filter(item => item.name.includes("browser-area"))) test(`seven-camel stack remains fitted with reduced motion · ${viewport.name}`, async ({ browser, request }, info) => {
  const seats = await table(request, 6), host = seats[0]!;
  const state = createCamelUp("visual-stack", seats.map(seat => ({ id: seat.playerId, name: seat.room.members.find(m => m.id === seat.playerId)!.name })), { positions: [1, 1, 1, 1, 1], order: RACING_CAMELS, crazyPositions: [1, 1] });
  state.stacks = { 8: ["black", "white", ...RACING_CAMELS] };
  const fixture: CamelRoomView = { ...seats.at(-1)!.room, revision: 999, matchId: state.id, game: projectCamelUp(state, host.playerId) };
  const { context, page } = await seatPage(browser, host, { ...viewport.options, reducedMotion: "reduce" }, fixture);
  try {
    const arena = page.getByTestId("three-arena"); await expect(arena).toHaveAttribute("data-renderer", "three"); await expect(arena).toHaveAttribute("data-stack-depth", "7");
    await expect(page.getByLabel("骆驼位置").getByRole("listitem")).toHaveCount(7);
    const dock = await page.getByLabel("底部行动区").boundingBox(); expect(dock!.y + dock!.height).toBeLessThanOrEqual(viewport.height + 1);
    await page.evaluate(() => document.fonts.ready); await page.screenshot({ path: info.outputPath("seven-camel-stack.png"), scale: "css" });
  } finally { await context.close(); }
});

test("3D camera controls and context-loss fallback preserve the playable table", async ({ browser, request }) => {
  const seats = await table(request), { context, page } = await seatPage(browser, seats[0]!, primaryPhoneCases[1]!.options);
  try {
    await page.getByRole("button", { name: "开始骆驼大赛", exact: true }).click();
    const arena = page.getByTestId("three-arena"); await expect(arena).toHaveAttribute("data-renderer", "three");
    await page.getByRole("button", { name: "放大赛场", exact: true }).click(); await page.getByRole("button", { name: "缩小赛场", exact: true }).click();
    const canvas = arena.locator("canvas"), bounds = await canvas.boundingBox();
    await page.mouse.move(bounds!.x + bounds!.width * .5, bounds!.y + bounds!.height * .5); await page.mouse.down(); await page.mouse.move(bounds!.x + bounds!.width * .7, bounds!.y + bounds!.height * .6, { steps: 8 }); await page.mouse.up();
    await page.getByRole("button", { name: "复位视角", exact: true }).click();
    await canvas.evaluate(element => {
      const gl = (element as HTMLCanvasElement).getContext("webgl2"); if (!gl) throw Error("Missing WebGL2 context");
      const extension = gl.getExtension("WEBGL_lose_context"); if (!extension) throw Error("Missing context-loss test extension"); extension.loseContext();
    });
    await expect(page.getByRole("group", { name: /16 格环形赛道/ })).toBeVisible();
    await page.getByRole("button", { name: /摇动金字塔/ }).click(); await expect(page.getByRole("heading", { name: "等待朋友行动" })).toBeVisible();
  } finally { await context.close(); }
});

test("portrait action film covers rolls, tickets, private bets, tiles, partnership and settlement", async ({ browser, request }, info) => {
  const seats = await table(request, 6), host = seats[0]!;
  const { context, page } = await seatPage(browser, host, { ...primaryPhoneCases[0]!.options, recordVideo: { dir: info.outputPath("recording"), size: { width: 393, height: 852 } } });
  const video = page.video();
  try {
    await page.getByRole("button", { name: "开始骆驼大赛", exact: true }).click();
    await expect(page.getByTestId("three-arena")).toHaveAttribute("data-renderer", "three");
    await page.getByRole("button", { name: /摇动金字塔/ }).click();
    await expect(page.locator("[data-camel-feedback=roll]")).toBeVisible(); await expect(page.locator("[data-camel-feedback]")).toHaveCount(0, { timeout: 5000 });
    let room = await snapshot(page, host);
    const actions = ["ticket", "finish-bet", "tile", "partner", "roll", "roll", "roll", "roll"] as const;
    for (const [index, type] of actions.entries()) {
      if (!room.game || room.game.phase.kind !== "racing") throw Error("Missing racing phase");
      const activeId = room.game.phase.activePlayerId;
      const seat = seats.find(s => s.playerId === activeId)!;
      const personal = await snapshot(page, seat); const legal = personal.game!.legal;
      const action = type === "ticket" ? { type, camel: legal.tickets[0]!.camel } : type === "finish-bet" ? { type, camel: legal.finishCards[0]!, kind: "winner" } : type === "tile" ? { type, space: legal.tileSpaces[0]!, side: "cheer" } : type === "partner" ? { type, playerId: legal.partners.at(-1)! } : { type };
      const response = await request.post(`/api/rooms/${seat.roomId}/camel-up/commands`, { data: { seatToken: seat.seatToken, commandId: `film-${index}`, command: { ...action, matchId: room.matchId, expectedRevision: room.game.revision } } });
      expect(response.ok()).toBe(true); expect((await response.json()).type).toBe("command_ack"); room = await snapshot(page, host);
      await expect(page.locator(`[data-camel-feedback=${type}]`)).toBeVisible(); await expect(page.locator("[data-camel-feedback]")).toHaveCount(0, { timeout: 5000 });
    }
    expect(room.game!.leg).toBe(2); await page.screenshot({ path: info.outputPath("phone-polished.png"), scale: "css" });
  } finally { await context.close(); if (video) await video.saveAs(info.outputPath("phone-actions.webm")); }
});

for (const viewport of [null, ...primaryPhoneCases]) test(`roll has readable shake, tumble, result and travel · ${viewport?.name ?? "desktop"}`, async ({ browser, request }, info) => {
  const seats = await table(request), hostSeat = seats[0]!;
  const { context, page } = await seatPage(browser, hostSeat, viewport?.options ?? {});
  try {
    await page.getByRole("button", { name: "开始骆驼大赛", exact: true }).click();
    const arena = page.getByTestId("three-arena");
    await expect(arena).toHaveAttribute("data-renderer", "three");
    await expect(arena).toHaveAttribute("data-moving", "false");
    await page.clock.install();
    await page.clock.pauseAt(new Date(Date.now() + 100));
    await page.getByRole("button", { name: /摇动金字塔/ }).click();
    const feedback = page.locator("[data-camel-feedback=roll]");
    await expect(feedback).toHaveAttribute("data-roll-stage", "shaking");
    await expect(arena).toHaveAttribute("data-moving", "false");
    await page.clock.runFor(650);
    await expect(feedback).toHaveAttribute("data-roll-stage", "rolling");
    await expect(arena).toHaveAttribute("data-moving", "false");
    await page.clock.runFor(600);
    await expect(feedback).toHaveAttribute("data-roll-stage", "result");
    const room = await snapshot(page, hostSeat), roll = room.game!.lastRoll!;
    await expect(arena).toHaveAttribute("data-die-value", String(roll.value));
    await expect(feedback).toContainText(`${roll.value} 格`);
    await page.screenshot({ path: info.outputPath("settled-die.png"), scale: "css" });
    await page.clock.runFor(500);
    await expect(arena).toHaveAttribute("data-moving", "true");
    await page.clock.fastForward(10000);
    await expect(arena).toHaveAttribute("data-moving", "false");
    await expect(feedback).toHaveCount(0, { timeout: 8000 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  } finally { await context.close(); }
});

test("reduced-motion roll shows the result immediately and reconnect does not replay it", async ({ browser, request }) => {
  const seats = await table(request), seat = seats[0]!;
  const { context, page } = await seatPage(browser, seat, { reducedMotion: "reduce" });
  try {
    await page.getByRole("button", { name: "开始骆驼大赛", exact: true }).click();
    const arena = page.getByTestId("three-arena");
    await expect(arena).toHaveAttribute("data-renderer", "three");
    await page.getByRole("button", { name: /摇动金字塔/ }).click();
    await expect(page.locator("[data-camel-feedback=roll]")).toHaveAttribute("data-roll-stage", "result");
    await expect(arena).toHaveAttribute("data-moving", "false");
    await page.reload();
    await expect(arena).toHaveAttribute("data-renderer", "three");
    await expect(page.locator("[data-camel-feedback]")).toHaveCount(0);
    await expect(arena).toHaveAttribute("data-roll-stage", "idle");
  } finally { await context.close(); }
});

for (const viewport of [null, primaryPhoneCases.find(v => v.name === "iPhone 16 portrait browser-area @primary-phone")!]) for (const side of ["cheer", "boo"] as const)
  test(`tile detour visibly pauses then ${side} stacks · ${viewport?.name ?? "desktop"}`, async ({ browser, request }, info) => {
    const seats = await table(request), seat = seats[0]!;
    const state = createCamelUp("tile-animation", seats.map(s => ({id:s.playerId,name:s.room.members.find(m=>m.id===s.playerId)!.name})), {positions:[1,2,3,1,2],order:RACING_CAMELS,crazyPositions:[1,2]});
    state.stacks = {2:["blue","green"],3:["yellow"],5:["red","purple"],15:["black","white"]};
    state.tiles = [{playerId:seats[2]!.playerId,space:4,side}];
    const next = executeCamelUp(state,seat.playerId,{type:"roll",matchId:state.id,expectedRevision:0},{die:"blue",value:2,crazy:"black"});
    const before: CamelRoomView = {...seats.at(-1)!.room, revision:100,matchId:state.id,game:projectCamelUp(state,seat.playerId)};
    const after: CamelRoomView = {...before,revision:101,game:projectCamelUp(next,seat.playerId)};
    const context = await browser.newContext(viewport?.options ?? {});
    await context.addInitScript(s=>localStorage.setItem("catan-yltc-seat",JSON.stringify(s)),{roomId:seat.roomId,playerId:seat.playerId,seatToken:seat.seatToken});
    const page = await context.newPage(); let broadcast: ((message:string)=>void) | undefined;
    await page.route(`**/api/rooms/${seat.roomId}?*`,route=>route.fulfill({json:before}));
    await page.routeWebSocket("**/ws?*",socket=>{broadcast=message=>socket.send(message);socket.send(JSON.stringify({type:"room_state",room:before}));});
    try {
      await page.goto("/"); const arena = page.getByTestId("three-arena");
      await expect(arena).toHaveAttribute("data-renderer","three");
      await page.clock.install(); await page.clock.pauseAt(new Date(Date.now()+100));
      broadcast!(JSON.stringify(camelDelta(before,after)));
      const feedback = page.locator("[data-camel-feedback=roll]");
      await expect(feedback).toHaveAttribute("data-roll-stage","shaking");
      await page.clock.runFor(1700+840+50);
      await expect(arena).toHaveAttribute("data-tile-stage","triggered");
      await expect(arena).toHaveAttribute("data-moving-space","4");
      await expect(feedback).toContainText(side === "boo" ? "倒彩 · 退回 1 格，落到叠底" : "欢呼 · 再走 1 格");
      await expect(feedback).toContainText("+1 金币");
      await page.screenshot({path:info.outputPath("tile-hit.png"),scale:"css"});
      await page.clock.runFor(700);
      const space = Number(await arena.getAttribute("data-moving-space"));
      expect(space).toBeGreaterThan(side === "boo" ? 3 : 4); expect(space).toBeLessThan(side === "boo" ? 4 : 5);
      await page.clock.runFor(300);
      await expect(arena).toHaveAttribute("data-stack-settled","true");
      await expect(arena).toHaveAttribute("data-moving-space",side === "boo" ? "3" : "5");
      await page.screenshot({path:info.outputPath("tile-landed.png"),scale:"css"});
      expect(next.stacks[side === "boo" ? 3 : 5]).toEqual(side === "boo" ? ["blue","green","yellow"] : ["red","purple","blue","green"]);
    } finally { await context.close(); }
  });

for (const viewport of [null, primaryPhoneCases.find(v=>v.name === "iPhone 16 portrait browser-area @primary-phone")!])
  test(`sound unlock, hoofbeats and mute persist · ${viewport?.name ?? "desktop"}`, async ({browser,request},info)=>{
    const seats=await table(request,6),seat=seats[0]!;
    const {context,page}=await seatPage(browser,seat,viewport?.options ?? {});
    try {
      await page.evaluate(()=>{
        const original=AudioContext.prototype.createOscillator;
        AudioContext.prototype.createOscillator=function(){
          const oscillator=original.call(this),start=oscillator.start.bind(oscillator);
          oscillator.start=(when?:number)=>{document.documentElement.dataset.audioNotes=String(Number(document.documentElement.dataset.audioNotes ?? 0)+1);start(when);};
          return oscillator;
        };
      });
      await page.getByRole("button",{name:"开始骆驼大赛",exact:true}).click();
      const initialSound=page.getByRole("button",{name:"开启音效",exact:true});
      await expect(initialSound).toBeVisible(); await initialSound.click();
      await expect(page.getByRole("button",{name:"关闭音效",exact:true})).toBeVisible();
      const arena=page.getByTestId("three-arena");await expect(arena).toHaveAttribute("data-renderer","three");
      await page.clock.install();await page.clock.pauseAt(new Date(Date.now()+100));
      const before=await page.evaluate(()=>Number(document.documentElement.dataset.audioNotes ?? 0));
      await page.getByRole("button",{name:/摇动金字塔/}).click();
      await page.clock.runFor(1200);
      expect(await page.evaluate(()=>Number(document.documentElement.dataset.audioNotes ?? 0))).toBe(before);
      await page.clock.runFor(600);
      expect(await page.evaluate(()=>Number(document.documentElement.dataset.audioNotes ?? 0))).toBe(before+2);
      await page.getByRole("button",{name:"关闭音效",exact:true}).click();
      const muted=await page.evaluate(()=>Number(document.documentElement.dataset.audioNotes ?? 0));
      await page.clock.runFor(1500);
      expect(await page.evaluate(()=>Number(document.documentElement.dataset.audioNotes ?? 0))).toBe(muted);
      expect(await page.evaluate(()=>localStorage.getItem("yltc-camel-up-sound"))).toBe("off");
      await page.clock.fastForward(10000);
      await page.getByRole("button",{name:"开启音效",exact:true}).click();
      for(let i=0;i<5;i++) {
        const room=await snapshot(page,seat),activeId=room.game!.phase.kind === "racing" ? room.game!.phase.activePlayerId : "";
        const active=seats.find(s=>s.playerId===activeId)!,view=await snapshot(page,active);
        const response=await request.post(`/api/rooms/${seat.roomId}/camel-up/commands`,{data:{seatToken:active.seatToken,commandId:`audio-ticket-${i}`,command:{type:"ticket",camel:view.game!.legal.tickets[0]!.camel,matchId:room.matchId,expectedRevision:room.game!.revision}}});
        expect(response.ok()).toBe(true);
      }
      await expect(page.getByRole("heading",{name:"轮到你了",exact:true})).toBeVisible();
      expect(await page.evaluate(()=>Number(document.documentElement.dataset.audioNotes ?? 0))).toBe(muted+2);
      await page.getByRole("button",{name:"关闭音效",exact:true}).click();
      expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
      await page.screenshot({path:info.outputPath("sound-control.png"),scale:"css"});
      await page.clock.resume();
      await page.reload();await expect(page.getByRole("button",{name:"开启音效",exact:true})).toBeVisible();
    } finally {await context.close();}
  });

for (const viewport of [null,...primaryPhoneCases]) test(`sandstone sphinx and 16-1 finish boundary · ${viewport?.name ?? "desktop"}`,async({browser,request},info)=>{
  const seats=await table(request,6),seat=seats[0]!;
  const state=createCamelUp("desert-preview",seats.map(s=>({id:s.playerId,name:s.room.members.find(m=>m.id===s.playerId)!.name})),{positions:[1,2,3,1,2],order:RACING_CAMELS,crazyPositions:[1,2]});
  state.stacks={2:["blue","green"],4:["red"],7:["yellow","purple"],14:["black"],15:["white"]};
  const fixture:CamelRoomView={...seats.at(-1)!.room,revision:999,matchId:state.id,game:projectCamelUp(state,seat.playerId)};
  const {context,page}=await seatPage(browser,seat,viewport?.options ?? {},fixture);
  try {
    const arena=page.getByTestId("three-arena"),canvas=arena.locator("canvas");
    await expect(arena).toHaveAttribute("data-renderer","three");
    await expect(canvas).toHaveAttribute("aria-label",/起终点门位于16与1之间.*狮身人面像/);
    await expect(page.locator('img[src*="desert-arena.png"]')).toHaveCount(0);
    await expect(arena).toHaveAttribute("data-moving","false");
    await canvas.screenshot({path:info.outputPath("sandstone-arena.png"),scale:"css"});
    await page.screenshot({path:info.outputPath("sandstone-table.png"),scale:"css",fullPage:!viewport});
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    if(viewport) {
      const dock=await page.getByLabel("底部行动区").boundingBox();expect(dock!.y+dock!.height).toBeLessThanOrEqual(viewport.height+1);
    }
  } finally {await context.close();}
});

test("taking a ticket keeps the idle WebGL track and spectator tile intact", async ({ browser, request }) => {
  const seats = await table(request), host = seats[0]!;
  const { context, page } = await seatPage(browser, host, { reducedMotion: "reduce" });
  try {
    await page.getByRole("button", { name: "开始骆驼大赛" }).click();
    const arena = page.getByTestId("three-arena");
    await expect(arena).toHaveAttribute("data-renderer", "three");
    async function command(index: number, action: object) {
      const seat = seats[index]!, room = await snapshot(page, seat);
      const response = await request.post(`/api/rooms/${seat.roomId}/camel-up/commands`, { data: {
        commandId: "render-" + index, seatToken: seat.seatToken,
        command: { ...action, matchId: room.matchId, expectedRevision: room.game!.revision },
      } });
      expect(response.ok()).toBe(true);
    }
    await command(0, { type: "tile", space: 7, side: "cheer" });
    await expect(page.locator("[data-camel-feedback=tile]")).toBeVisible();
    await expect(page.locator("[data-camel-feedback]")).toHaveCount(0);
    await arena.evaluate(node => {
      const gl = node.querySelector("canvas")!.getContext("webgl2")!;
      const draw = gl.drawElements.bind(gl), remove = gl.deleteBuffer.bind(gl);
      node.dataset.draws = "0"; node.dataset.removedBuffers = "0";
      gl.drawElements = (...args) => { node.dataset.draws = String(Number(node.dataset.draws) + 1); draw(...args); };
      gl.deleteBuffer = buffer => { node.dataset.removedBuffers = String(Number(node.dataset.removedBuffers) + 1); remove(buffer); };
    });
    await command(1, { type: "ticket", camel: "red" });
    await expect(page.locator("[data-camel-feedback=ticket]")).toBeVisible();
    await expect(page.locator("[data-camel-feedback]")).toHaveCount(0);
    await expect(arena).toHaveAttribute("data-draws", "0");
    await expect(arena).toHaveAttribute("data-removed-buffers", "0");
  } finally { await context.close(); }
});

for (const mobile of [false, true]) test(`recovering the current race retains the zoomed board · ${mobile ? "phone" : "desktop"}`, async ({ browser, request }) => {
  const [host] = await table(request);
  const room: CamelRoomView = await (await request.post(`/api/rooms/${host!.roomId}/start`, { data: { seatToken: host!.seatToken } })).json();
  const context = await browser.newContext({ ...(mobile ? primaryPhoneCases[1]!.options : {}), reducedMotion: "reduce" });
  try {
    await context.addInitScript(seat => localStorage.setItem("catan-yltc-seat", JSON.stringify(seat)), host);
    const page = await context.newPage(), sockets: WebSocketRoute[] = [];
    await page.routeWebSocket("**/ws?*", socket => {
      sockets.push(socket);
      socket.send(JSON.stringify({ type: "room_state", room }));
    });
    await page.goto("/");
    const arena = page.getByTestId("three-arena"), canvas = arena.locator("canvas");
    await expect(arena).toHaveAttribute("data-renderer", "three");
    // Read the projection actually used by WebGL. DOM screenshots also capture
    // transient controls and banners over the canvas during a reconnect.
    const projection = () => canvas.evaluate(node => {
      const gl = (node as HTMLCanvasElement).getContext("webgl2")!;
      const program = gl.getParameter(gl.CURRENT_PROGRAM) as WebGLProgram;
      return Array.from(gl.getUniform(program, gl.getUniformLocation(program, "projectionMatrix")!) as Float32Array);
    });
    const original = await canvas.elementHandle(), beforeZoom = await projection();
    await page.getByRole("button", { name: "放大赛场" }).click();
    const zoomed = await projection();
    expect(zoomed).toHaveLength(16);
    expect(zoomed).not.toEqual(beforeZoom);
    sockets[0]!.close({ code: 1012 });
    await expect.poll(() => sockets.length).toBe(2);
    await expect(page.getByRole("button", { name: /摇动金字塔/ })).toBeEnabled();
    await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
    expect(await original!.evaluate(node => node.isConnected)).toBe(true);
    expect(await projection()).toEqual(zoomed);
  } finally { await context.close(); }
});
