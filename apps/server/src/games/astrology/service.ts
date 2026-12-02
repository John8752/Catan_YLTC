import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import type { BirthInput, ChartSessionView, ReadingResponse, ReadingTask } from "@catan/protocol/astrology";
import { calculateChart } from "./ephemeris.js";
import { buildReadingPacket, chartLimits, hasTaskEvidence } from "./knowledge.js";
import { AstrologyError, validateBirth } from "./time.js";
import type { AstrologyReader } from "./ai.js";
import type { AstrologyProfiles, ChartSnapshot } from "./profile-repository.js";
import { placeById } from "./places.js";

const TTL=30*60_000;
interface Entry {account?:{id:string;revision:string};view:ChartSessionView; owner:string; readings:Map<ReadingTask,ReadingResponse>; pending:Map<ReadingTask,Promise<ReadingResponse>>}
interface SharedReading {expiresAt:number;promise:Promise<Omit<ReadingResponse,"chartId">>}
export class AstrologyService{
  private readonly sessions=new Map<string,Entry>();
  private readonly sharedReadings=new Map<string,SharedReading>();
  private readonly generationWindows=new Map<string,{starts:number;resetAt:number}>();
  private activeReadings=0;
  constructor(private readonly reader:AstrologyReader|null,private readonly now:()=>number=Date.now,private readonly capacity=128,private readonly chartsPerOwner=6,private readonly generationsPerMinute=20,private readonly profiles?:AstrologyProfiles){}
  expire():void{
    for(const [id,entry] of this.sessions)if(entry.view.expiresAt<=this.now())this.sessions.delete(id);
    for(const [key,entry] of this.sharedReadings)if(entry.expiresAt<=this.now())this.sharedReadings.delete(key);
    for(const [owner,window] of this.generationWindows)if(window.resetAt<=this.now())this.generationWindows.delete(owner);
  }
  create(input:BirthInput,owner:string):ChartSessionView{
    this.checkCapacity(owner);
    const place=placeById.get(input.placeId);
    if(!place)throw new AstrologyError("UNKNOWN_PLACE","请选择列表中的中国出生城市");
    validateBirth(input,place,this.now());
    const chart=calculateChart(input,place);
    const time=input.birthTime.precision==="exact"?input.birthTime.time:input.birthTime.precision==="approximate"?`${input.birthTime.from}–${input.birthTime.to}（约略）`:"时间未知";
    return this.open(owner,{chart,place,birthLabel:`${input.date} · ${time}${place.needsClockChoice?input.clock==="xinjiang"?" · 新疆时间":" · 北京时间":""}`,limits:chartLimits(chart)});
  }
  private checkCapacity(owner:string) {
    this.expire();
    if(this.sessions.size>=this.capacity)throw new AstrologyError("ASTROLOGY_BUSY","当前探索人数较多，请稍后再来",503);
    if([...this.sessions.values()].filter(e=>e.owner===owner).length>=this.chartsPerOwner)throw new AstrologyError("CHART_LIMIT","这段时间生成的星盘较多，请稍后再试",429);
  }
  private open(owner:string,snapshot:ChartSnapshot) {
    const view:ChartSessionView={...snapshot,chartId:randomBytes(18).toString("base64url"),readToken:randomBytes(24).toString("base64url"),expiresAt:this.now()+TTL,aiAvailable:this.reader!==null};
    this.sessions.set(view.chartId,{view,owner,readings:new Map(),pending:new Map()});
    return view;
  }
  restore(accountId:string,owner:string) {
    const profile=this.profiles!.load(accountId);
    if(!profile)return null;
    this.expire();
    let entry=[...this.sessions.values()].find(e=>e.account?.id===accountId&&e.account.revision===profile.revision);
    if(!entry){
      this.checkCapacity(owner);
      const view=this.open(owner,profile.snapshot);
      entry=this.sessions.get(view.chartId)!;
      entry.account={id:accountId,revision:profile.revision};
    }
    for(const item of profile.readings)entry.readings.set(item.reading.task,{...item,chartId:entry.view.chartId});
    return {input:profile.input,session:entry.view,readings:[...entry.readings.values()]};
  }
  saveAccountChart(accountId:string,owner:string,input:BirthInput) {
    const prior=this.profiles!.load(accountId);
    if(prior&&JSON.stringify(prior.input)===JSON.stringify(input))return this.restore(accountId,owner)!;
    const session=this.create(input,owner);
    const revision=randomBytes(18).toString("hex");
    this.profiles!.replace(accountId,revision,input,session);
    this.clearAccountSessions(accountId);
    this.sessions.get(session.chartId)!.account={id:accountId,revision};
    return {input,session,readings:[]};
  }
  removeAccountChart(accountId:string) {
    this.profiles!.remove(accountId);
    this.clearAccountSessions(accountId);
  }
  private clearAccountSessions(accountId:string) {
    for(const [key,entry] of this.sessions)if(entry.account?.id===accountId)this.sessions.delete(key);
  }
  isAccountChart(chartId:string) { return !!this.sessions.get(chartId)?.account; }
  async read(chartId:string,readToken:string,task:ReadingTask,accountId?:string):Promise<ReadingResponse>{
    this.expire();
    const entry=this.sessions.get(chartId);
    const candidate=Buffer.from(readToken),expected=Buffer.from(entry?.view.readToken??"");
    if(!entry||(entry.account&&entry.account.id!==accountId)||candidate.length!==expected.length||!timingSafeEqual(candidate,expected))throw new AstrologyError("CHART_EXPIRED","星盘会话已失效，请重新打开星盘",404);
    const ready=entry.readings.get(task);if(ready)return ready;
    const pending=entry.pending.get(task);if(pending)return pending;
    if(!this.reader)throw new AstrologyError("AI_NOT_CONFIGURED","AI 解读暂未配置，星盘仍可自由探索",503);
    const packet=buildReadingPacket(entry.view.chart,task);
    if(!hasTaskEvidence(packet))throw new AstrologyError("UNCERTAIN_TOPIC","这个主题的出生信息尚不确定，请补充时间后再解读");
    const contentKey=createHash("sha256").update(JSON.stringify(packet)).digest("hex");
    let shared=this.sharedReadings.get(contentKey);
    if(!shared){
      if(this.activeReadings>=4||entry.pending.size>=2)throw new AstrologyError("READING_BUSY","正在完成其他解读，请稍后再打开这一篇",429);
      const window=this.generationWindows.get(entry.owner)??{starts:0,resetAt:this.now()+60_000};
      if(window.starts>=this.generationsPerMinute)throw new AstrologyError("READING_LIMIT",`新解读生成较频繁，请在 ${Math.max(1,Math.ceil((window.resetAt-this.now())/1000))} 秒后再试`,429);
      window.starts++;this.generationWindows.set(entry.owner,window);
      this.activeReadings++;
      const promise=this.reader.read(packet).then(reading=>({reading,packet})).catch(error=>{this.sharedReadings.delete(contentKey);throw error;}).finally(()=>{this.activeReadings--;});
      shared={expiresAt:this.now()+TTL,promise};
      if(this.sharedReadings.size>=256)this.sharedReadings.delete(this.sharedReadings.keys().next().value!);
      this.sharedReadings.set(contentKey,shared);
    }
    const job=shared.promise.then(content=>{
      if(entry.account)this.profiles!.saveReading(entry.account.revision,task,content);
      const response={chartId,...content};
      if(this.sessions.get(chartId)===entry && entry.view.expiresAt>this.now())entry.readings.set(task,response);
      return response;
    }).finally(()=>{entry.pending.delete(task);});
    entry.pending.set(task,job);
    return job;
  }
  dispose():void{this.sessions.clear();this.sharedReadings.clear();this.generationWindows.clear();}
}
