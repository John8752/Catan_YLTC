import { expect, it } from "vitest";
import { createCamelUp, executeCamelUp, RACING_CAMELS, type CamelState } from "./index.js";
function game() { return createCamelUp("receipt", Array.from({length:6},(_,i)=>({id:`p${i}`,name:`玩家${i}`})),{positions:[1,2,3,1,2],order:RACING_CAMELS,crazyPositions:[1,2]}); }
function roll(state:CamelState) { return executeCamelUp(state,"p0",{type:"roll",matchId:state.id,expectedRevision:state.revision},{die:"blue",value:1,crazy:"black"}); }
it("records every leg income, floor correction and already-paid spectator income without changing payouts",()=>{
  const state=game();state.stacks={2:["blue"],3:["green"],5:["yellow"],6:["red"],8:["purple"],15:["black","white"]};
  state.rolls=RACING_CAMELS.filter(c=>c!=="blue").map(die=>({die,value:1,crazy:"black"}));state.remainingDice=["blue","grey"];
  state.players[0]!.tickets=[{camel:"purple",value:5},{camel:"blue",value:2}];
  state.players[1]!.tickets=[{camel:"red",value:5}];state.players[2]!.tickets=[{camel:"yellow",value:5}];state.players[2]!.coins=0;
  state.players[3]!.partnerId="p0";state.players[4]!.pyramidTickets=2;
  state.spectatorIncome={p5:2};state.players[5]!.coins=5;
  const before=JSON.stringify(state),next=roll(state),receipt=next.lastLeg!;
  expect(JSON.stringify(state)).toBe(before);
  expect(receipt.lines).toEqual(expect.arrayContaining([
    expect.objectContaining({playerId:"p0",camel:"purple",amount:5}),expect.objectContaining({playerId:"p0",camel:"blue",amount:-1}),
    expect.objectContaining({playerId:"p1",camel:"red",amount:1}),expect.objectContaining({playerId:"p2",kind:"floor",amount:1}),
    expect.objectContaining({playerId:"p3",kind:"partner",amount:5}),expect.objectContaining({playerId:"p4",kind:"roll-ticket",amount:2})
  ]));
  expect(receipt.immediateLines).toEqual([{playerId:"p5",kind:"spectator",camel:null,amount:2}]);
  expect(next.players.map(p=>p.coins)).toEqual([8,4,0,8,5,5]);
  for(const total of receipt.totals) expect(receipt.lines.filter(l=>l.playerId===total.playerId).reduce((n,l)=>n+l.amount,0)).toBe(total.after-total.before);
  expect(next.spectatorIncome).toEqual({});expect(next.legResults).toHaveLength(1);
  const second=structuredClone(next);second.phase={kind:"racing",activePlayerId:"p0"};second.rolls=state.rolls;second.remainingDice=["blue","grey"];
  expect(roll(second).legResults.map(r=>r.leg)).toEqual([1,2]);
});
it("settles the last leg first, then exposes ordered final cards with auditable floors",()=>{
  const state=game();state.stacks={16:["blue","green"],8:["purple"],7:["red"],6:["yellow"],14:["black","white"]};
  state.players[3]!.coins=0;
  state.finishBets=[{playerId:"p3",camel:"blue",kind:"winner"},{playerId:"p1",camel:"green",kind:"winner"},{playerId:"p0",camel:"green",kind:"winner"},{playerId:"p2",camel:"yellow",kind:"loser"}];
  const next=roll(state),result=next.finalResult!;
  expect(next.phase.kind).toBe("finished");expect(next.legResults).toHaveLength(1);
  expect(result.lines.filter(l=>l.kind==="winner").map(l=>[l.order,l.amount])).toEqual([[1,-1],[2,8],[3,5]]);
  expect(result.lines).toContainEqual({playerId:"p3",kind:"floor",camel:null,amount:1});
  for(const total of result.totals){
    expect(total.before).toBe(next.lastLeg!.totals.find(t=>t.playerId===total.playerId)!.after);
    expect(result.lines.filter(l=>l.playerId===total.playerId).reduce((n,l)=>n+l.amount,0)).toBe(total.delta);
    expect(total.after).toBe(next.players.find(p=>p.id===total.playerId)!.coins);
  }
});
