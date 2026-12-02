// Explicit paid-provider smoke check using synthetic birth data and in-memory SQLite.
// Run from apps/server: pnpm exec tsx --env-file-if-exists=.env ../../scripts/astrology-live-smoke.mts
import { mkdir,writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { buildApp } from "../apps/server/src/app.js";
import { DeepSeekAstrologyReader } from "../apps/server/src/games/astrology/ai.js";
import { PLACES } from "../apps/server/src/games/astrology/places.js";

const apiKey=process.env.DEEPSEEK_API_KEY?.trim();
if(!apiKey)throw Error("Set DEEPSEEK_API_KEY in the server environment before running this check");
let calls=0;
const upstreamStatuses:number[]=[];
const reader=new DeepSeekAstrologyReader({apiKey,
  ...(process.env.DEEPSEEK_MODEL?{model:process.env.DEEPSEEK_MODEL}:{}),
  ...(process.env.DEEPSEEK_BASE_URL?{baseUrl:process.env.DEEPSEEK_BASE_URL}:{}),
  fetchImpl:async(url,init)=>{calls++;const result=await fetch(url,init);upstreamStatuses.push(result.status);return result;},
});
const app=await buildApp(undefined,{astrologyReader:{async read(packet){
  try{return await reader.read(packet);}
  catch(error){
    if(error instanceof Error && "correction" in error)console.warn(JSON.stringify({task:packet.task,validation:error.correction}));
    throw error;
  }
}}});
const artifacts:unknown[]=[];
try{
  const place=PLACES.find(p=>p.label==="北京市")!;
  for(const precision of ["exact","unknown"] as const){
    const created=await app.inject({method:"POST",url:"/api/astrology/charts",payload:{date:"2000-01-01",placeId:place.id,clock:"civil",birthTime:precision==="exact"?{precision,time:"12:00"}:{precision}}});
    if(created.statusCode!==201)throw Error(`Chart failed: ${created.statusCode}`);
    const session=created.json();
    for(const task of precision==="exact"?["overview","mars","moon"]:["overview"]){
      const started=Date.now();
      const result=await app.inject({method:"POST",url:"/api/astrology/readings",payload:{chartId:session.chartId,readToken:session.readToken,task}});
      const data=result.json();
      console.log(JSON.stringify({precision,task,status:result.statusCode,elapsedMs:Date.now()-started,sections:data.reading?.sections.length??0,error:data.error?.code??null}));
      if(result.statusCode!==200)throw Error(`Reading failed: ${data.error?.code??result.statusCode}`);
      artifacts.push({precision,task,reading:data.reading,packet:data.packet});
      const before=calls;
      const cached=await app.inject({method:"POST",url:"/api/astrology/readings",payload:{chartId:session.chartId,readToken:session.readToken,task}});
      if(cached.statusCode!==200||calls!==before)throw Error("Cached reading called the provider again");
    }
  }
  const destination=fileURLToPath(new URL("../output/playwright/astrology/",import.meta.url));
  await mkdir(destination,{recursive:true});
  await writeFile(destination+"live-readings.json",JSON.stringify(artifacts,null,2));
  console.log(JSON.stringify({passed:true,providerCalls:calls,upstreamStatuses,artifacts:"output/playwright/astrology/live-readings.json"}));
}catch(error){console.log(JSON.stringify({passed:false,providerCalls:calls,upstreamStatuses}));throw error;}
finally{await app.close();}
