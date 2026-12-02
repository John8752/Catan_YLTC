// @vitest-environment jsdom
import { act,renderHook,waitFor,cleanup } from "@testing-library/react";
import { afterEach,beforeEach,expect,it,vi } from "vitest";
import type { BirthInput,ChartSessionView,ReadingResponse } from "@catan/protocol/astrology";
import { PROFILE_ID } from "@catan/protocol/astrology";
import { getAccount } from "../../auth-api.js";
import { createChart,fetchReading } from "./api.js";
import { useAstrology } from "./use-astrology.js";

vi.mock("../../auth-api.js",()=>({getAccount:vi.fn()}));
vi.mock("./api.js",()=>({createChart:vi.fn(),fetchReading:vi.fn()}));
const place={id:"cn-0001",label:"北京市",province:"北京市",latitude:39.9,longitude:116.4,timeZone:"Asia/Shanghai",needsClockChoice:false};
const input:BirthInput={date:"2000-01-01",placeId:place.id,clock:"civil",birthTime:{precision:"exact",time:"12:00"}};
const session=(id:string):ChartSessionView=>({chartId:id,readToken:"only-in-memory",expiresAt:9999999999999,chart:{profile:PROFILE_ID,timePrecision:"exact",placements:[],angles:[],aspects:[]},birthLabel:"示例",place,limits:[],aiAvailable:true});
const response=(id:string):ReadingResponse=>({chartId:id,reading:{task:"overview",title:id,sections:[],reflectionQuestion:"一个观察问题"},packet:{schemaVersion:1,profile:PROFILE_ID,knowledgeVersion:"v1",promptVersion:"v1",task:"overview",focusBodyIds:[],timePrecision:"exact",facts:[],knowledge:[],limits:[],sources:[]}});
beforeEach(()=>{vi.resetAllMocks();vi.mocked(getAccount).mockResolvedValue(null);});
afterEach(()=>cleanup());

it("isolates a late response from a previous chart after editing birth details",async()=>{
  let finishOld!:(v:ReadingResponse)=>void;
  vi.mocked(createChart).mockResolvedValueOnce(session("old")).mockResolvedValueOnce(session("new"));
  vi.mocked(fetchReading).mockImplementation((chart,task)=>{
    if(task!=="overview")return new Promise(()=>{});
    return chart.chartId==="old"?new Promise(resolve=>{finishOld=resolve;}):Promise.resolve(response("new"));
  });
  const {result}=renderHook(()=>useAstrology());
  await act(()=>result.current.generate(input));
  await waitFor(()=>expect(fetchReading).toHaveBeenCalledTimes(2));
  act(()=>result.current.edit());
  await act(()=>result.current.generate({...input,date:"2001-01-01"}));
  await waitFor(()=>expect(result.current.reading.status).toBe("ready"));
  await act(async()=>finishOld(response("old")));
  expect(result.current.session?.chartId).toBe("new");
  expect(result.current.reading).toMatchObject({status:"ready",response:{chartId:"new"}});
});

it("starts two readings during reveal, promotes the latest choice and reuses ready readings",async()=>{
  const pending=new Map<string,()=>void>();
  vi.mocked(createChart).mockResolvedValue(session("one"));
  vi.mocked(fetchReading).mockImplementation((chart,task)=>new Promise(resolve=>{
    pending.set(task,()=>{
      const value=response(chart.chartId);
      resolve({...value,reading:{...value.reading,task}});
    });
  }));
  const {result}=renderHook(()=>useAstrology());
  await act(()=>result.current.generate(input));
  expect([...pending.keys()]).toEqual(["overview","self"]);
  act(()=>{result.current.setTask("venus");result.current.setTask("mars");});
  expect(fetchReading).toHaveBeenCalledTimes(2);
  await act(async()=>pending.get("self")!());
  expect([...pending.keys()]).toEqual(["overview","self","mars"]);
  await act(async()=>pending.get("mars")!());
  expect(result.current.reading).toMatchObject({status:"ready",response:{reading:{task:"mars"}}});
  act(()=>{result.current.setTask("self");result.current.setTask("mars");});
  expect(result.current.reading.status).toBe("ready");
  expect(vi.mocked(fetchReading).mock.calls.filter(([,task])=>task==="mars")).toHaveLength(1);
});

it("waits for an explicit retry after a failed generation",async()=>{
  vi.mocked(createChart).mockResolvedValue(session("one"));
  let attempts=0;
  vi.mocked(fetchReading).mockImplementation((_chart,task)=>{
    if(task!=="overview")return new Promise(()=>{});
    return ++attempts===1?Promise.reject(new Error("暂时无法解读")):Promise.resolve(response("one"));
  });
  const {result}=renderHook(()=>useAstrology());
  await act(()=>result.current.generate(input));
  await waitFor(()=>expect(result.current.reading).toMatchObject({status:"failed",message:"暂时无法解读"}));
  await act(()=>new Promise(resolve=>setTimeout(resolve,300)));
  expect(attempts).toBe(1);
  act(()=>result.current.retryReading());
  await waitFor(()=>expect(result.current.reading.status).toBe("ready"));
  expect(attempts).toBe(2);
});
