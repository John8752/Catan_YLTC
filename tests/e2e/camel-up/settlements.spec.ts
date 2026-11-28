import { expect, test, type APIRequestContext, type Browser } from "@playwright/test";
import { createCamelUp, executeCamelUp, RACING_CAMELS, type CamelState } from "../../../packages/game-core/src/camel-up/index.js";
import { projectCamelUp, type CamelRoomView } from "../../../packages/protocol/src/camel-up/index.js";
import { camelDelta } from "../../../packages/protocol/src/camel-up/stream.js";
import type { RoomSession } from "@catan/protocol/platform";
import { primaryPhoneCases } from "../viewport-cases.js";
const phone=primaryPhoneCases.find(v=>v.name === "iPhone 16 portrait browser-area @primary-phone")!;
async function seats(request:APIRequestContext){
  const host=await (await request.post("/api/rooms",{data:{playerName:"沙漠远征队的长名字房主",gameId:"camel-up"}})).json() as RoomSession<CamelRoomView>;
  const all=[host];for(let i=1;i<6;i++)all.push(await(await request.post(`/api/rooms/${host.roomId}/join`,{data:{playerName:`来自遥远沙漠绿洲的第${i}位旅行者`}})).json());return all;
}
function roll(state:CamelState){return executeCamelUp(state,state.phase.kind==="racing"?state.phase.activePlayerId:"",{type:"roll",matchId:state.id,expectedRevision:state.revision},{die:"blue",value:1,crazy:"black"});}
function legState(all:RoomSession<CamelRoomView>[]){
  const state=createCamelUp("settlement-browser",all.map(s=>({id:s.playerId,name:all.at(-1)!.room.members.find(m=>m.id===s.playerId)!.name})),{positions:[1,2,3,1,2],order:RACING_CAMELS,crazyPositions:[1,2]});
  state.stacks={2:["blue"],3:["green"],5:["yellow"],6:["red"],8:["purple"],15:["black","white"]};
  state.rolls=RACING_CAMELS.filter(c=>c!=="blue").map(die=>({die,value:1,crazy:"black"}));state.remainingDice=["blue","grey"];
  state.players[0]!.tickets=[{camel:"purple",value:5},{camel:"blue",value:2}];state.players[1]!.tickets=[{camel:"red",value:5}];
  state.players[2]!.coins=0;state.players[2]!.tickets=[{camel:"yellow",value:5}];state.players[3]!.partnerId=state.players[0]!.id;
  state.players[4]!.pyramidTickets=2;state.spectatorIncome={[state.players[5]!.id]:2};state.players[5]!.coins=5;return state;
}
async function screen(browser:Browser,request:APIRequestContext,mobile:boolean,final:boolean){
  const all=await seats(request),seat=all[0]!;
  let before=legState(all);
  if(final){before=roll(before);before.phase={kind:"racing",activePlayerId:seat.playerId};before.stacks={16:["blue","green"],8:["purple"],7:["red"],6:["yellow"],14:["black","white"]};before.finishBets=[{playerId:all[3]!.playerId,camel:"blue",kind:"winner"},{playerId:all[1]!.playerId,camel:"green",kind:"winner"},{playerId:seat.playerId,camel:"green",kind:"winner"},{playerId:all[2]!.playerId,camel:"yellow",kind:"loser"}];}
  const after=roll(before),oldRoom:CamelRoomView={...all.at(-1)!.room,revision:100,matchId:before.id,game:projectCamelUp(before,seat.playerId)};
  const newRoom:CamelRoomView={...oldRoom,revision:101,game:projectCamelUp(after,seat.playerId)};
  const context=await browser.newContext(mobile?phone.options:{});
  await context.addInitScript(s=>localStorage.setItem("catan-yltc-seat",JSON.stringify(s)),{roomId:seat.roomId,playerId:seat.playerId,seatToken:seat.seatToken});
  const page=await context.newPage();let send:((text:string)=>void)|undefined;
  await page.route(`**/api/rooms/${seat.roomId}?*`,route=>route.fulfill({json:oldRoom}));
  await page.routeWebSocket("**/ws?*",socket=>{send=text=>socket.send(text);socket.send(JSON.stringify({type:"room_state",room:oldRoom}));});
  await page.goto("/");await expect(page.getByTestId("three-arena")).toHaveAttribute("data-renderer","three");
  await page.clock.install();await page.clock.pauseAt(new Date(Date.now()+100));
  return {page,context,start:()=>send!(JSON.stringify(camelDelta(oldRoom,newRoom))),before,after};
}
for(const mobile of [false,true]){
  test(`leg receipt opens after travel, reconciles every income, closes and reopens · ${mobile?"iPhone 16 browser-area":"desktop"}`,async({browser,request},info)=>{
    const {page,context,start}=await screen(browser,request,mobile,false);
    try{
      start();await page.clock.runFor(1500);await expect(page.getByRole("dialog")).toHaveCount(0);
      await page.clock.fastForward(10000);const dialog=page.getByRole("dialog",{name:"第 1 赛段结算"});await expect(dialog).toBeVisible();
      await expect(dialog.getByRole("region",{name:"紫驼结算"})).toContainText("+5 金币");
      await expect(dialog.getByRole("region",{name:"蓝驼结算"})).toContainText("-1 金币");
      await expect(dialog.getByRole("region",{name:"红驼结算"})).toContainText("+1 金币");
      const scroll=dialog.locator("[data-settlement-scroll]");
      await scroll.evaluate(el=>{el.scrollTop=el.scrollHeight;});
      await expect(dialog.getByRole("region",{name:"金币合计"})).toContainText("结算前 3 → 结算后 8 金币");
      await expect(dialog.getByRole("region",{name:"其他收益与修正"})).toContainText("余额下限修正");
      await expect(dialog.getByRole("region",{name:"观众牌已到账收入"})).toContainText("+2 金币");
      const bounds=await dialog.boundingBox();const size=page.viewportSize()!;expect(bounds!.x).toBeGreaterThanOrEqual(0);expect(bounds!.x+bounds!.width).toBeLessThanOrEqual(size.width+1);expect(bounds!.y+bounds!.height).toBeLessThanOrEqual(size.height+1);
      await page.screenshot({path:info.outputPath("leg-summary.png"),scale:"css",animations:"disabled"});
      await dialog.getByRole("button",{name:"确认本段结算"}).click();await expect(page.getByRole("dialog")).toHaveCount(0);
      await page.getByRole("button",{name:"结算记录",exact:true}).click();await expect(dialog).toBeVisible();
      await scroll.evaluate(el=>{el.scrollTop=0;});await page.screenshot({path:info.outputPath("leg-by-camel.png"),scale:"css",animations:"disabled"});
      await page.keyboard.press("Escape");await expect(page.getByRole("dialog")).toHaveCount(0);
      expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    }finally{await context.close();}
  });
  test(`finish shows last leg then final bets, keeps past legs and traps focus · ${mobile?"iPhone 16 browser-area":"desktop"}`,async({browser,request},info)=>{
    const {page,context,start}=await screen(browser,request,mobile,true);
    try{
      await expect(page.getByRole("dialog")).toHaveCount(0);start();await page.clock.runFor(1500);await expect(page.getByRole("dialog")).toHaveCount(0);
      await page.clock.fastForward(10000);await expect(page.getByRole("dialog",{name:"第 2 赛段结算"})).toBeVisible();
      await page.getByRole("button",{name:"确认本段结算",exact:true}).click();const dialog=page.getByRole("dialog",{name:"终局投注结算"});await expect(dialog).toBeVisible();
      await expect(dialog.getByRole("region",{name:"绿驼结算"})).toContainText("+8 金币");await expect(dialog.getByRole("region",{name:"绿驼结算"})).toContainText("+5 金币");
      await expect(dialog.getByRole("region",{name:"蓝驼结算"})).toContainText("未押中");await expect(dialog.getByRole("region",{name:"黄驼结算"})).toContainText("+8 金币");
      await page.keyboard.press("Tab");expect(await dialog.evaluate(el=>el.contains(document.activeElement))).toBe(true);
      await page.screenshot({path:info.outputPath("final-bets.png"),scale:"css",animations:"disabled"});
      await dialog.getByRole("button",{name:"第 1 段",exact:true}).click();await expect(page.getByRole("dialog",{name:"第 1 赛段结算"})).toBeVisible();
      await page.getByRole("button",{name:"确认本段结算"}).click();await expect(page.getByRole("dialog",{name:"终局投注结算"})).toBeVisible();
      await page.getByRole("button",{name:"看完了",exact:true}).click();await expect(page.getByRole("dialog")).toHaveCount(0);
      await page.getByRole("button",{name:"结算记录",exact:true}).click();await expect(dialog).toBeVisible();
      await page.keyboard.press("Escape");await expect(page.getByRole("dialog")).toHaveCount(0);
    }finally{await context.close();}
  });
}
