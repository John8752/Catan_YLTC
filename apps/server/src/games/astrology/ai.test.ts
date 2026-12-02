import { describe,expect,it,vi } from "vitest";
import { BODIES,composeChart } from "@catan/game-core/astrology";
import { buildReadingPacket,hasTaskEvidence } from "./knowledge.js";
import { DeepSeekAstrologyReader,parseReading } from "./ai.js";
import { AstrologyService } from "./service.js";
import { PLACES,searchPlaces } from "./places.js";
import type { ReadingPacket } from "@catan/protocol/astrology";

const sample={longitudes:Object.fromEntries(BODIES.map((b,i)=>[b.id,i*31+10])) as Record<(typeof BODIES)[number]["id"],number>,ascendant:40,midheaven:300};
const packet=buildReadingPacket(composeChart([sample],"exact"),"overview");
const valid=(p=packet)=>({title:"认识自己的表达",sections:[{id:"expression",title:"在熟悉的节奏中表达",text:"从这份星盘的传统象征来看，你可能更愿意在有准备的情况下表达想法。这是一种可以自己对照的倾向，你也可以留意不同环境带来的变化。",factIds:[p.facts[0]!.id],knowledgeIds:[p.knowledge[0]!.id]}],reflectionQuestion:"什么样的环境会让你更愿意说出自己的想法？"});
describe("grounded private astrology readings",()=>{
  it("does not substitute background planets when the requested topic itself is uncertain",()=>{
    const nearBoundary=(moon:number)=>({...sample,longitudes:Object.fromEntries(BODIES.map(b=>[b.id,b.id==="moon"?moon:10])) as typeof sample.longitudes});
    const p=buildReadingPacket(composeChart([nearBoundary(29),nearBoundary(31)],"unknown"),"moon");
    expect(p.facts.length).toBeGreaterThan(0);
    expect(hasTaskEvidence(p)).toBe(false);
  });
  it("sends only calculated facts and matched original knowledge, not raw birth coordinates",()=>{
    const unknown=buildReadingPacket(composeChart([sample,sample],"unknown"),"moon");
    const json=JSON.stringify(unknown);
    expect(json).not.toMatch(/displayLongitude|birthDate|latitude|readToken|accountId|seatToken/);
    expect(unknown.facts.filter(f=>f.kind==="placement").every(f=>f.longitude===null)).toBe(true);
    expect(unknown.facts.every(f=>f.kind!=="angle")).toBe(true);
    expect(unknown.facts.filter(f=>f.kind==="placement").every(f=>f.house===null)).toBe(true);
  });
  it("rejects invented identifiers, mismatched evidence, extra fields and deterministic claims",()=>{
    expect(parseReading(JSON.stringify(valid()),packet).task).toBe("overview");
    expect(()=>parseReading(JSON.stringify({...valid(),extra:"ignored?"}),packet)).toThrow();
    const altered=valid();altered.sections[0]!.factIds=["made-up"];
    expect(()=>parseReading(JSON.stringify(altered),packet)).toThrow();
    const mismatch=valid();mismatch.sections[0]!.knowledgeIds=[packet.knowledge[1]!.id];
    expect(()=>parseReading(JSON.stringify(mismatch),packet)).toThrow();
    const fatalistic=valid();fatalistic.sections[0]!.text+="你注定会成功。";
    expect(()=>parseReading(JSON.stringify(fatalistic),packet)).toThrow();
  });
  it("preserves complete long readings with their paragraph breaks",()=>{
    const mars=buildReadingPacket(composeChart([sample],"exact"),"mars");
    const content=valid(mars);
    content.sections[0]!.text="你可以观察自己在什么情况下愿意先迈出一步。".repeat(23);
    expect(content.sections[0]!.text.length).toBeGreaterThan(420);
    expect(parseReading(JSON.stringify(content),mars).task).toBe("mars");
    content.sections[0]!.text=Array(5).fill(content.sections[0]!.text).join("\n\n");
    expect(parseReading(JSON.stringify(content),mars).sections[0]!.text).toBe(content.sections[0]!.text);
  });
  it("blocks unavailable house/ascendant claims even when evidence IDs are real",()=>{
    const uncertain=buildReadingPacket(composeChart([sample,sample],"unknown"),"moon");
    const response=valid(uncertain);response.sections[0]!.text+="你的上升说明了这一点。";
    expect(()=>parseReading(JSON.stringify(response),uncertain)).toThrow();
  });
  it("uses server-only credentials, preserves complete JSON and bounds invalid-response retries",async()=>{
    const {title,text}=valid().sections[0]!;
    const draft={title:valid().title,sections:[{title,text,refs:[1]}],reflectionQuestion:valid().reflectionQuestion};
    const fetchImpl=vi.fn<typeof fetch>().mockResolvedValueOnce(new Response(JSON.stringify({choices:[{message:{content:JSON.stringify({...draft,sections:[{title,text,refs:[999]}]})}}]})))
      .mockResolvedValueOnce(new Response(JSON.stringify({choices:[{message:{content:JSON.stringify(draft)}}]})));
    const reader=new DeepSeekAstrologyReader({apiKey:"private-key",fetchImpl});
    expect((await reader.read(packet)).sections).toHaveLength(1);
    expect(fetchImpl).toHaveBeenCalledTimes(2);
    const init=fetchImpl.mock.calls[0]![1]!;
    expect(init.headers).toMatchObject({authorization:"Bearer private-key"});
    expect(String(init.body)).not.toContain("private-key");
    expect(JSON.parse(String(init.body))).toMatchObject({response_format:{type:"json_object"},stream:false});
    const broken=new DeepSeekAstrologyReader({apiKey:"private-key",fetchImpl:async()=>new Response("{}")});
    await expect(broken.read(packet)).rejects.toMatchObject({code:"AI_UNAVAILABLE"});
  });
  it("deduplicates in-flight readings, caches success, and expires chart access",async()=>{
    let now=Date.UTC(2026,0,1);
    let resolveRead!:(reading:ReturnType<typeof parseReading>)=>void;
    const read=vi.fn((_packet:ReadingPacket)=>new Promise<ReturnType<typeof parseReading>>(r=>{resolveRead=r;}));
    const service=new AstrologyService({read},()=>now);
    const place=PLACES.find(p=>p.label==="北京市")!;
    const chart=service.create({date:"2000-01-01",placeId:place.id,clock:"civil",birthTime:{precision:"exact",time:"12:00"}},"one");
    const first=service.read(chart.chartId,chart.readToken,"overview"),second=service.read(chart.chartId,chart.readToken,"overview");
    expect(read).toHaveBeenCalledTimes(1);
    const actualPacket=read.mock.calls[0]![0] as unknown;
    expect(actualPacket).toBeDefined();
    resolveRead({...valid(),task:"overview"});
    expect(await first).toEqual(await second);
    await service.read(chart.chartId,chart.readToken,"overview");expect(read).toHaveBeenCalledTimes(1);
    await expect(service.read(chart.chartId,"wrong-token","overview")).rejects.toMatchObject({code:"CHART_EXPIRED"});
    now+=31*60_000;
    await expect(service.read(chart.chartId,chart.readToken,"overview")).rejects.toMatchObject({code:"CHART_EXPIRED"});
    service.dispose();
  });
  it("bounds stored charts and keeps provider absence explicit",async()=>{
    const service=new AstrologyService(null,()=>Date.UTC(2026,0,1),1);
    const place=PLACES.find(p=>p.label==="北京市")!;
    const input={date:"2000-01-01",placeId:place.id,clock:"civil" as const,birthTime:{precision:"unknown" as const}};
    const chart=service.create(input,"one");expect(chart.aiAvailable).toBe(false);
    expect(()=>service.create(input,"two")).toThrow();
    await expect(service.read(chart.chartId,chart.readToken,"overview")).rejects.toMatchObject({code:"AI_NOT_CONFIGURED"});
  });
  it("resets the new-generation allowance after a minute and keeps owners independent",async()=>{
    let now=Date.UTC(2026,0,1);
    const read=vi.fn(async(p:ReadingPacket)=>({...valid(p),task:p.task}));
    const service=new AstrologyService({read},()=>now,128,6,1);
    const input={date:"2000-01-01",placeId:PLACES.find(p=>p.label==="北京市")!.id,clock:"civil" as const,birthTime:{precision:"exact" as const,time:"12:00"}};
    const a=service.create(input,"one"),b=service.create({...input,date:"2001-01-01"},"two");
    await service.read(a.chartId,a.readToken,"overview");
    await expect(service.read(a.chartId,a.readToken,"moon")).rejects.toMatchObject({code:"READING_LIMIT"});
    await service.read(b.chartId,b.readToken,"moon");
    now+=60_000;
    await service.read(a.chartId,a.readToken,"moon");
    expect(read).toHaveBeenCalledTimes(3);
    service.dispose();
  });
  it("reuses an identical fact/version packet across sessions while retaining each private chart id",async()=>{
    const read=vi.fn(async(p:ReadingPacket)=>({...valid(p),task:p.task}));
    const service=new AstrologyService({read},()=>Date.UTC(2026,0,1));
    const place=PLACES.find(p=>p.label==="北京市")!;
    const input={date:"2000-01-01",placeId:place.id,clock:"civil" as const,birthTime:{precision:"exact" as const,time:"12:00"}};
    const a=service.create(input,"one"),b=service.create(input,"two");
    const first=await service.read(a.chartId,a.readToken,"overview"),second=await service.read(b.chartId,b.readToken,"overview");
    expect(read).toHaveBeenCalledTimes(1);expect(first.chartId).not.toBe(second.chartId);expect(first.reading).toEqual(second.reading);
    service.dispose();
  });
  it("supports China county disambiguation and the Hong Kong/Macau/Taiwan zones",()=>{
    expect(PLACES.length).toBeGreaterThan(3000);
    expect(searchPlaces("朝阳").length).toBeGreaterThan(1);
    expect(searchPlaces("北京 朝阳").every(p=>p.province==="北京市")).toBe(true);
    expect(PLACES.some(p=>p.timeZone==="Asia/Hong_Kong")).toBe(true);
    expect(PLACES.some(p=>p.timeZone==="Asia/Macau")).toBe(true);
    expect(PLACES.some(p=>p.timeZone==="Asia/Taipei")).toBe(true);
    expect(searchPlaces("New York")).toEqual([]);
  });
});
