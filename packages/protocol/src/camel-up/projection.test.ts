import { expect, it } from "vitest";
import { createCamelUp, executeCamelUp, RACING_CAMELS } from "@catan/game-core/camel-up";
import { projectCamelUp } from "./index.js";
it("projects own secret bets only, and supplies server-computed actions to the active seat", () => {
  let state = createCamelUp("m", ["a", "b", "c"].map(id => ({ id, name: id })), { positions: [1, 2, 3, 1, 2], order: RACING_CAMELS, crazyPositions: [1, 2] });
  state = executeCamelUp(state, "a", { type: "finish-bet", camel: "purple", kind: "loser", matchId: "m", expectedRevision: 0 });
  const a = projectCamelUp(state, "a"), b = projectCamelUp(state, "b");
  Object.assign(state.players[0]!, { seatToken: "hidden-seat", accountId: "hidden-account" });
  expect(JSON.stringify(projectCamelUp(state, "b"))).not.toContain("hidden-");
  expect(a.ownFinishBets).toHaveLength(1); expect(b.ownFinishBets).toEqual([]); expect(b.revealedFinishBets).toBeNull();
  expect(b.finishBetCounts).toEqual({ winner: 0, loser: 1 }); expect(a.legal.roll).toBe(false); expect(b.legal.roll).toBe(true);
  expect(b).not.toHaveProperty("finishBets");
  expect(b.effect).toMatchObject({ type: "finish-bet", camel: null, betKind: "loser" });
  expect(JSON.stringify(b.effect)).not.toContain("purple");
  b.players[0]!.coins = 100; expect(state.players[0]!.coins).toBe(3);
  state.phase = { kind: "finished", winnerIds: ["a"] };
  expect(projectCamelUp(state, "b").revealedFinishBets).toHaveLength(1);
});
it("projects a detached public tile movement receipt to every player", () => {
  const state = createCamelUp("m", ["a", "b", "c"].map(id => ({ id, name: id })), { positions: [1, 2, 3, 1, 2], order: RACING_CAMELS, crazyPositions: [1, 2] });
  state.tiles = [{ playerId:"c", space:4, side:"boo" }];
  const next = executeCamelUp(state,"a",{type:"roll",matchId:"m",expectedRevision:0},{die:"blue",value:3,crazy:"black"});
  const a = projectCamelUp(next,"a"), b = projectCamelUp(next,"b");
  expect(a.lastRoll?.movement).toEqual(b.lastRoll?.movement);
  expect(a.lastRoll?.movement.tile).toEqual(state.tiles[0]);
  b.lastRoll!.movement.carried.length = 0;
  expect(next.lastRoll!.movement.carried.length).toBeGreaterThan(0);
});
it("never exposes final card receipts during play, and retains public leg receipts in deltas",()=>{
  const state=createCamelUp("m",["a","b","c"].map(id=>({id,name:id})),{positions:[1,2,3,1,2],order:RACING_CAMELS,crazyPositions:[1,2]});
  state.finalResult={ranking:[...RACING_CAMELS],lines:[{playerId:"a",kind:"winner",camel:"purple",amount:8,order:1}],totals:[]};
  expect(projectCamelUp(state,"b").finalResult).toBeNull();
  state.phase={kind:"finished",winnerIds:["a"]};
  const view=projectCamelUp(state,"b");expect(view.finalResult?.lines[0]?.camel).toBe("purple");
  view.finalResult!.lines[0]!.amount=999;expect(state.finalResult.lines[0]!.amount).toBe(8);
});
