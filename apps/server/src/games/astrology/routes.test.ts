import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { SqliteDatabase } from "../../database/sqlite-database.js";
import { expect,it,vi } from "vitest";
import { buildApp } from "../../app.js";
import { PLACES } from "./places.js";
import { parseReading } from "./ai.js";
import { READING_TASKS,type ReadingPacket } from "@catan/protocol/astrology";

it("serves a private solo chart without a room/account and rejects client-supplied chart facts",async()=>{
  const read=vi.fn(async(packet:ReadingPacket)=>parseReading(JSON.stringify({title:"你的表达与节奏",sections:[{id:"self",title:"给表达留一点空间",text:"这份星盘的传统象征提供了一种观察自己的角度。你可以留意，在怎样的环境中，你更愿意表达自己的想法，而哪些时候你需要多一点准备。",factIds:[packet.facts[0]!.id],knowledgeIds:[packet.knowledge[0]!.id]}],reflectionQuestion:"什么样的相处会让你觉得能够自在地表达？"}),packet));
  const app=await buildApp(undefined,{astrologyReader:{read}});
  try{
    const places=await app.inject({method:"GET",url:"/api/astrology/places?q="+encodeURIComponent("北京市")});
    expect(places.statusCode).toBe(200);
    const place=PLACES.find(p=>p.label==="北京市")!;
    const input={date:"2000-01-01",placeId:place.id,clock:"civil",birthTime:{precision:"exact",time:"12:00"}};
    const invalid=await app.inject({method:"POST",url:"/api/astrology/charts",payload:{...input,chart:{sun:"aries"}}});
    expect(invalid.statusCode).toBe(400);
    const created=await app.inject({method:"POST",url:"/api/astrology/charts",payload:input});
    expect(created.statusCode).toBe(201);
    expect(created.headers["cache-control"]).toBe("no-store");
    const {chartId,readToken,chart}=created.json();
    expect(chart.placements).toHaveLength(10);
    expect(JSON.stringify(chart)).not.toMatch(/accountId|seatToken|date|placeId/);
    const stolen=await app.inject({method:"POST",url:"/api/astrology/readings",payload:{chartId,readToken:"invalid-token-invalid-token-invalid",task:"overview"}});
    expect(stolen.statusCode).toBe(404);
    for(let i=0;i<2;i++){
      const result=await app.inject({method:"POST",url:"/api/astrology/readings",payload:{chartId,readToken,task:"overview"}});
      expect(result.statusCode).toBe(200);
      expect(result.json().chartId).toBe(chartId);
      expect(result.json().reading.sections[0].factIds.length).toBeGreaterThan(0);
    }
    expect(read).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(read.mock.calls)).not.toMatch(/北京市|2000-01-01|readToken|latitude/);
    const unknown=await app.inject({method:"POST",url:"/api/astrology/readings",payload:{chartId,readToken,task:"transit"}});
    expect(unknown.statusCode).toBe(400);
  }finally{await app.close();}
});

const birth={date:"2000-01-01",placeId:PLACES.find(p=>p.label==="北京市")!.id,clock:"civil",birthTime:{precision:"exact",time:"12:00"}};
const fixtureReader=()=>({read:vi.fn(async(packet:ReadingPacket)=>({task:packet.task,title:"你的表达与节奏",sections:[],reflectionQuestion:"什么时候你更愿意表达自己的想法？"}))});

it("lets a solo player explore every topic without inheriting Catan's AI request quota",async()=>{
  const reader=fixtureReader(),app=await buildApp(undefined,{astrologyReader:reader,aiRequestsPerMinute:1});
  try{
    const created=(await app.inject({method:"POST",url:"/api/astrology/charts",payload:birth})).json();
    for(const task of READING_TASKS){
      const result=await app.inject({method:"POST",url:"/api/astrology/readings",payload:{chartId:created.chartId,readToken:created.readToken,task}});
      expect(result.statusCode,task).toBe(200);
    }
    expect(reader.read).toHaveBeenCalledTimes(READING_TASKS.length);
  }finally{await app.close();}
});

it("charges the astrology quota only for new generations and keeps cached readings available",async()=>{
  const reader=fixtureReader(),app=await buildApp(undefined,{astrologyReader:reader,astrologyLimits:{generationsPerMinute:1}});
  try{
    const {chartId,readToken}=(await app.inject({method:"POST",url:"/api/astrology/charts",payload:birth})).json();
    const read=(task:string)=>app.inject({method:"POST",url:"/api/astrology/readings",payload:{chartId,readToken,task}});
    expect((await read("overview")).statusCode).toBe(200);
    const limited=await read("moon");
    expect(limited.statusCode).toBe(429);
    expect(limited.json().error).toMatchObject({code:"READING_LIMIT",message:expect.stringMatching(/\d+ 秒后再试/)});
    for(let i=0;i<15;i++)expect((await read("overview")).statusCode).toBe(200);
    expect(reader.read).toHaveBeenCalledTimes(1);
  }finally{await app.close();}
});

it("reports an astrology-specific wait time for excessive reading requests",async()=>{
  const app=await buildApp(undefined,{astrologyReader:fixtureReader(),astrologyLimits:{readingsPerMinute:1}});
  try{
    const {chartId,readToken}=(await app.inject({method:"POST",url:"/api/astrology/charts",payload:birth})).json();
    const read=()=>app.inject({method:"POST",url:"/api/astrology/readings",payload:{chartId,readToken,task:"overview"}});
    expect((await read()).statusCode).toBe(200);
    const limited=await read();
    expect(limited.statusCode).toBe(429);
    expect(limited.json().error.message).toMatch(/解读操作较频繁，请在 \d+ 秒后再试/);
    expect(limited.headers["retry-after"]).toBeDefined();
  }finally{await app.close();}
});

it("reopens an account chart after restart, isolates accounts and replaces or deletes its readings",async()=>{
  const folder=mkdtempSync(join(tmpdir(),"astrology-profile-"));
  const path=join(folder,"test.sqlite");
  let database=new SqliteDatabase(path);
  const reader=fixtureReader();
  let app=await buildApp(undefined,{database,astrologyReader:reader});
  const origin="http://localhost:80",url="/api/astrology/profile";
  async function register(username:string){
    const res=await app.inject({method:"POST",url:"/api/auth/register",headers:{origin},payload:{username,displayName:username,password:"explore-test-only"}});
    expect(res.statusCode).toBe(200);
    return {origin,cookie:String(res.headers["set-cookie"]).split(";")[0]!,"x-csrf-token":res.json().csrfToken as string};
  }
  try{
    const a=await register("alpha_stars"),b=await register("beta_stars");
    expect((await app.inject({method:"GET",url})).statusCode).toBe(401);
    expect((await app.inject({method:"PUT",url,headers:{cookie:a.cookie,origin},payload:birth})).statusCode).toBe(403);
    expect((await app.inject({method:"GET",url,headers:a})).json()).toBeNull();
    const saved=await app.inject({method:"PUT",url,headers:a,payload:birth});
    expect(saved.statusCode).toBe(200);
    const {session}=saved.json();
    const readBody={chartId:session.chartId,readToken:session.readToken,task:"overview"};
    const readUrl="/api/astrology/readings";
    expect((await app.inject({method:"POST",url:readUrl,headers:b,payload:readBody})).statusCode).toBe(404);
    expect((await app.inject({method:"POST",url:readUrl,headers:a,payload:readBody})).statusCode).toBe(200);
    expect((await app.inject({method:"GET",url,headers:b})).json()).toBeNull();
    const stored=database.db.prepare("SELECT snapshot FROM astrology_profiles").get();
    expect(String(stored?.snapshot)).not.toMatch(/readToken|chartId|csrfToken/);
    await app.close();database.close();
    database=new SqliteDatabase(path);
    app=await buildApp(undefined,{database,astrologyReader:null});
    const restored=(await app.inject({method:"GET",url,headers:a})).json();
    expect(restored.input).toEqual(birth);
    expect(restored.session.chart).toEqual(session.chart);
    expect(restored.session.readToken).not.toBe(session.readToken);
    expect(restored.readings[0]).toMatchObject({chartId:restored.session.chartId,reading:{task:"overview"}});
    expect(reader.read).toHaveBeenCalledTimes(1);
    const repeat=(await app.inject({method:"PUT",url,headers:a,payload:birth})).json();
    expect(repeat.readings).toHaveLength(1);
    const updated=(await app.inject({method:"PUT",url,headers:a,payload:{...birth,date:"2001-03-04"}})).json();
    expect(updated.readings).toEqual([]);
    expect(updated.session.chart).not.toEqual(session.chart);
    expect((await app.inject({method:"DELETE",url,headers:a})).statusCode).toBe(200);
    expect((await app.inject({method:"GET",url,headers:a})).json()).toBeNull();
    expect(database.integrity()).toBe(true);
  }finally{await app.close();database.close();rmSync(folder,{recursive:true});}
});
