// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import { expect, it } from "vitest";
import { createCamelUp, executeCamelUp, RACING_CAMELS } from "@catan/game-core/camel-up";
import { projectCamelUp } from "@catan/protocol/camel-up";
import { useSettlementDialog } from "./use-settlement-dialog.js";
function views(){
  const state=createCamelUp("s",["a","b","c"].map(id=>({id,name:id})),{positions:[1,2,3,1,2],order:RACING_CAMELS,crazyPositions:[1,2]});
  state.stacks={16:["blue"],3:["green","yellow","red","purple"],14:["black","white"]};
  const next=executeCamelUp(state,"a",{type:"roll",matchId:"s",expectedRevision:0},{die:"blue",value:1,crazy:"black"});
  return {first:projectCamelUp(state,"a"),next:projectCamelUp(next,"a")};
}
it("queues the last leg before final bets and supports review without repeating acknowledgement",()=>{
  const {first,next}=views();const hook=renderHook(({game,epoch})=>useSettlementDialog(game,epoch),{initialProps:{game:first,epoch:0}});
  expect(hook.result.current.key).toBeNull();hook.rerender({game:next,epoch:0});expect(hook.result.current.key).toBe("leg:1");
  act(()=>hook.result.current.open("leg:1"));act(()=>hook.result.current.close());expect(hook.result.current.key).toBe("final");
  act(()=>hook.result.current.close());expect(hook.result.current.key).toBeNull();
  hook.rerender({game:{...next},epoch:0});expect(hook.result.current.key).toBeNull();
  act(()=>hook.result.current.open("leg:1"));expect(hook.result.current.key).toBe("leg:1");act(()=>hook.result.current.close());expect(hook.result.current.key).toBeNull();
});
it("does not replay old receipts on reconnect, and clears selection on a new match",()=>{
  const {first,next}=views();const hook=renderHook(({game,epoch})=>useSettlementDialog(game,epoch),{initialProps:{game:next,epoch:0}});
  expect(hook.result.current.key).toBeNull();act(()=>hook.result.current.open("final"));act(()=>hook.result.current.close());
  hook.rerender({game:{...next},epoch:1});expect(hook.result.current.key).toBeNull();
  hook.rerender({game:{...first,id:"new"},epoch:1});expect(hook.result.current.key).toBeNull();
});

it("catches up unseen receipts on same-match reconnect without dropping unread receipts",()=>{
  const {first,next}=views();const hook=renderHook(({game,epoch})=>useSettlementDialog(game,epoch),{initialProps:{game:first,epoch:0}});
  hook.rerender({game:next,epoch:1});expect(hook.result.current.key).toBe("leg:1");
  hook.rerender({game:{...next},epoch:2});expect(hook.result.current.key).toBe("leg:1");
  act(()=>hook.result.current.close());expect(hook.result.current.key).toBe("final");
  act(()=>hook.result.current.close());hook.rerender({game:{...next},epoch:3});expect(hook.result.current.key).toBeNull();
});
