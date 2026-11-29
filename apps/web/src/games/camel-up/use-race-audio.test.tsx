// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import { createCamelUp, executeCamelUp, RACING_CAMELS } from "@catan/game-core/camel-up";
import { projectCamelUp } from "@catan/protocol/camel-up";
const { play, unlock, mute, dispose } = vi.hoisted(()=>({play:vi.fn(),unlock:vi.fn(async()=>true),mute:vi.fn(),dispose:vi.fn()}));
vi.mock("../../lib/table-audio.js",()=>({createTableAudio:()=>({play,unlock,setEnabled:mute,dispose})}));
import { useRaceAudio } from "./use-race-audio.js";
function views() {
  const first=createCamelUp("m",["a","b","c"].map(id=>({id,name:id})),{positions:[1,2,3,1,2],order:RACING_CAMELS,crazyPositions:[1,2]});
  const next=executeCamelUp(first,"a",{type:"ticket",camel:"blue",matchId:"m",expectedRevision:0});
  return {first:projectCamelUp(first,"b"),next:projectCamelUp(next,"b")};
}
beforeEach(()=>{vi.clearAllMocks();localStorage.clear();});
it("chimes only when this player newly gets a live turn, not on snapshots or reconnect", async()=>{
  const {first,next}=views();
  const hook=renderHook(({game,epoch})=>useRaceAudio(game,epoch,true),{initialProps:{game:first,epoch:1}});
  await act(async()=>{window.dispatchEvent(new Event("pointerdown"));});
  expect(play).not.toHaveBeenCalled();
  hook.rerender({game:next,epoch:1});expect(play).toHaveBeenCalledExactlyOnceWith("turn");
  hook.rerender({game:{...next},epoch:1});hook.rerender({game:next,epoch:2});expect(play).toHaveBeenCalledTimes(1);
  hook.unmount();expect(dispose).toHaveBeenCalledOnce();
});
it("stores mute and requires a gesture to enable audio", async()=>{
  const {first}=views();localStorage.setItem("yltc-camel-up-sound","off");
  const hook=renderHook(()=>useRaceAudio(first,1,true));expect(hook.result.current.enabled).toBe(false);expect(unlock).not.toHaveBeenCalled();
  await act(async()=>{hook.result.current.toggle();});expect(hook.result.current.unlocked).toBe(true);expect(localStorage.getItem("yltc-camel-up-sound")).toBe("on");
  act(()=>hook.result.current.toggle());expect(localStorage.getItem("yltc-camel-up-sound")).toBe("off");expect(mute).toHaveBeenLastCalledWith(false);
});
