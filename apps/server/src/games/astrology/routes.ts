import type { FastifyInstance } from "fastify";
import { accountContext } from "../../auth/http.js";
import type { AccountService } from "../../auth/account-service.js";
import type { AstrologyProfiles } from "./profile-repository.js";
import { z } from "zod";
import { READING_TASKS, type BirthInput, type ReadingTask } from "@catan/protocol/astrology";
import { sendApiError } from "../../route-errors.js";
import type { AstrologyReader } from "./ai.js";
import { AstrologyService } from "./service.js";
import { searchPlaces } from "./places.js";
import { AstrologyError } from "./time.js";

const minute=z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/);
const birthSchema=z.object({date:z.string().regex(/^\d{4}-\d{2}-\d{2}$/),placeId:z.string().min(1).max(40),clock:z.enum(["civil","xinjiang"]),birthTime:z.discriminatedUnion("precision",[
  z.object({precision:z.literal("exact"),time:minute,fold:z.enum(["earlier","later"]).optional()}).strict(),
  z.object({precision:z.literal("approximate"),from:minute,to:minute}).strict(),
  z.object({precision:z.literal("unknown")}).strict(),
])}).strict();
const readingSchema=z.object({chartId:z.string().min(20).max(50),readToken:z.string().min(25).max(60),task:z.string().refine(s=>READING_TASKS.includes(s as ReadingTask))}).strict();
export interface AstrologyLimits {readonly chartsPerOwner?:number;readonly chartsPerMinute?:number;readonly readingsPerMinute?:number;readonly generationsPerMinute?:number}
const rateLimitError=(action:string)=>(_request:unknown,context:{ttl:number})=>Object.assign(new Error(`${action}，请在 ${Math.max(1,Math.ceil(context.ttl/1000))} 秒后再试`),{statusCode:429});
export function registerAstrologyRoutes(app:FastifyInstance,reader:AstrologyReader|null,accounts:AccountService,profiles:AstrologyProfiles,limits:AstrologyLimits={}):void{
  const service=new AstrologyService(reader,Date.now,128,limits.chartsPerOwner??6,limits.generationsPerMinute??20,profiles);
  const sweep=setInterval(()=>service.expire(),30_000);sweep.unref();
  app.addHook("onClose",async()=>{clearInterval(sweep);service.dispose();});
  app.get<{Querystring:{q?:string}}>("/api/astrology/places",{config:{rateLimit:{max:100,timeWindow:"1 minute",errorResponseBuilder:rateLimitError("城市搜索较频繁")}}},async request=>{
    const query=z.string().max(80).parse(request.query.q??"");
    return {places:searchPlaces(query)};
  });
  app.post("/api/astrology/charts",{bodyLimit:2048,config:{rateLimit:{max:limits.chartsPerMinute??6,timeWindow:"1 minute",errorResponseBuilder:rateLimitError("星盘生成较频繁")}}},async(request,reply)=>{
    try{return reply.code(201).send(service.create(birthSchema.parse(request.body) as BirthInput,request.ip));}
    catch(error){if(error instanceof AstrologyError)return sendApiError(reply,error.status,error.code,error.message);if(error instanceof z.ZodError)return sendApiError(reply,400,"INVALID_BIRTH","请检查日期、出生地和时间填写是否完整");throw error;}
  });
  app.get("/api/astrology/profile",async(request,reply)=>{
    const id=accountContext(accounts,request).account.id;
    try{return service.restore(id,request.ip);}
    catch(error){if(error instanceof AstrologyError)return sendApiError(reply,error.status,error.code,error.message);throw error;}
  });
  app.put("/api/astrology/profile",{bodyLimit:2048},async(request,reply)=>{
    const id=accountContext(accounts,request,true).account.id;
    try{return service.saveAccountChart(id,request.ip,birthSchema.parse(request.body) as BirthInput);}
    catch(error){if(error instanceof AstrologyError)return sendApiError(reply,error.status,error.code,error.message);throw error;}
  });
  app.delete("/api/astrology/profile",async request=>{
    service.removeAccountChart(accountContext(accounts,request,true).account.id);
    return {ok:true};
  });
  app.post("/api/astrology/readings",{bodyLimit:512,config:{rateLimit:{max:limits.readingsPerMinute??120,timeWindow:"1 minute",errorResponseBuilder:rateLimitError("解读操作较频繁")}}},async(request,reply)=>{
    try{const input=readingSchema.parse(request.body);return await service.read(input.chartId,input.readToken,input.task as ReadingTask,service.isAccountChart(input.chartId)?accountContext(accounts,request,true).account.id:undefined);}
    catch(error){if(error instanceof AstrologyError)return sendApiError(reply,error.status,error.code,error.message);throw error;}
  });
}
