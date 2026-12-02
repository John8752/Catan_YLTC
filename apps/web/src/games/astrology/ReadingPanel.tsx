import { useState } from "react";
import { BookOpen,LoaderCircle,RefreshCw } from "lucide-react";
import { BODIES,THEMES,chartFacts,type BodyId,type ChartFact,type ChartSessionView,type ReadingTask } from "@catan/protocol/astrology";
import { cn } from "../../lib/utils.js";
import type { ReadingState } from "./use-astrology.js";
import { describeFact } from "./facts.js";
import { spaceButton } from "./presentation.js";

function openingPassage(text:string):string {
  const first=text.split(/\n\s*\n/,1)[0]!;
  if(first.length<=140)return first;
  const start=first.slice(0,140);
  const end=Math.max(...["。","！","？"].map(mark=>start.lastIndexOf(mark)));
  return end>=0?start.slice(0,end+1):start.trimEnd()+"…";
}

export function ReadingPanel({session,task,state,retry,onEvidence,signedIn,busy,onForget,storageMessage}:{session:ChartSessionView;task:ReadingTask;state:ReadingState;retry:()=>void;onEvidence:(ids:readonly string[])=>void;signedIn:boolean;busy:boolean;onForget:()=>void;storageMessage:string}){
  const [confirmDelete,setConfirmDelete]=useState(false);
  const name=task==="overview"?"星盘初见":BODIES.find(b=>b.id===task)?.theme??THEMES.find(t=>t.id===task)?.name??"你的解读";
  const ready=state.status==="ready"&&state.response.reading.task===task;
  const [expanded,setExpanded]=useState(false);
  const sections=ready?state.response.reading.sections:[];
  const long=sections.reduce((length,section)=>length+section.text.length,0)>320;
  const previewOnly=long&&!expanded;
  const visibleSections=previewOnly?sections.slice(0,1):sections;
  const bodies: readonly BodyId[] = task==="overview"?["sun","moon"]:THEMES.find(t=>t.id===task)?.bodies??BODIES.filter(b=>b.id===task).map(b=>b.id);
  const facts=chartFacts(session.chart);
  const placements=facts.filter(f=>f.kind==="placement"&&f.stable&&bodies.includes(f.body));
  const ascendant=facts.filter(f=>f.kind==="angle"&&f.angle==="ascendant"&&(task==="overview"||task==="self"));
  const aspects=facts.filter((f):f is Extract<ChartFact,{kind:"aspect"}>=>f.kind==="aspect"&&f.bodies.some(b=>bodies.includes(b))).sort((a,b)=>(a.orb??Infinity)-(b.orb??Infinity));
  const highlights=[...placements,...ascendant,...aspects.slice(0,1)];
  return <section className="pointer-events-auto min-w-0 [overflow-wrap:anywhere] rounded-2xl bg-[#0b1525]/95 px-5 py-6 shadow-[0_20px_70px_#00000055] sm:px-7" aria-label="星盘解读" data-reading-panel>
    <h2 key={ready?"reading":"topic"} className="star-step-title m-0 pr-9 text-xl font-semibold leading-normal text-[#f5eddc]">{ready?state.response.reading.title:name}</h2>
    <p className="mb-5 mt-2 text-xs leading-relaxed text-[#aebed7]">AI 星盘解读 · 供自我探索</p>
    {!ready&&highlights.length>0&&<section aria-label="已算出的星盘位置" className="mb-4 rounded-xl border border-[#b6a687]/25 px-4 py-3">
      <h3 className="mb-2 text-sm font-medium text-[#ecd2a7]">星盘线索</h3>
      <ul className="m-0 list-none space-y-1 p-0 text-sm text-[#d1dcef]">{highlights.map(fact=><li key={fact.id}>{describeFact(fact)}</li>)}</ul>
    </section>}
    {!ready&&state.status!=="failed"&&<div className="flex min-h-20 flex-col justify-center gap-3 text-sm leading-relaxed text-[#c6d3e8]" role="status"><LoaderCircle className="size-5 animate-spin text-[#e4c798] motion-reduce:animate-none"/><p className="m-0">解读生成中，可以先探索行星。</p></div>}
    {state.status==="failed"&&<div className="py-5"><p role="status" className="text-sm leading-relaxed text-[#e1c7ac]">{state.message}</p>{state.code!=="UNCERTAIN_TOPIC"&&<button type="button" className={cn(spaceButton,"mt-2 bg-[#e8cfa3] text-[#172133] hover:bg-[#f1dcba]")} onClick={retry}><RefreshCw className="size-4"/>{state.code==="CHART_EXPIRED"?"重新生成星盘":"重新生成解读"}</button>}</div>}
    {ready&&<div aria-live="polite">
      {visibleSections.map(section=><article key={section.id} className="mb-6">
        <h3 className="mb-2 mt-0 text-base font-medium text-[#ecd2a7]">{section.title}</h3>
        <p className="m-0 whitespace-pre-line text-base leading-[1.9] text-[#dde5f3]">{previewOnly?openingPassage(section.text):section.text}</p>
        <details className="mt-3 rounded-lg bg-[#91a8cd]/7 px-3 py-2">
          <summary className="cursor-pointer py-1 text-sm text-[#b8cce6] outline-none focus-visible:rounded focus-visible:ring-2 focus-visible:ring-[#e5c99c]"><BookOpen className="mr-2 inline-block size-3.5"/>为什么这样解读</summary>
          <ul className="my-3 space-y-2 pl-4 text-sm leading-relaxed text-[#c5d3e9]">{section.factIds.map(id=>{const fact=state.response.packet.facts.find(f=>f.id===id);return fact?<li key={id}><button type="button" onClick={()=>onEvidence([id])} className="min-h-9 cursor-pointer text-left underline decoration-[#849bbc]/50 underline-offset-4 hover:text-[#f0d4a7]">{describeFact(fact)}</button></li>:null;})}</ul>
          <p className="mb-2 text-xs text-[#b7c8e1]">参考来源</p>
          <ul className="mb-2 space-y-2 pl-4 text-xs leading-relaxed text-[#b7c8e1]">{[...new Set(section.knowledgeIds.flatMap(id=>state.response.packet.knowledge.find(k=>k.id===id)?.sourceIds??[]))].map(id=>{const source=state.response.packet.sources.find(s=>s.id===id);return source?<li key={id}><a href={source.url} target="_blank" rel="noreferrer" className="underline underline-offset-4 hover:text-[#f0d4a7]">{source.title}</a></li>:null;})}</ul>
          <button type="button" onClick={()=>onEvidence(section.factIds)} className="mt-3 flex min-h-11 items-center text-sm text-[#e1c79c] underline underline-offset-4">在星盘上查看依据</button>
        </details>
      </article>)}
      {long&&<button type="button" aria-expanded={expanded} onClick={()=>setExpanded(!expanded)} className={cn(spaceButton,"mb-5 border border-[#b9a47e]/40 px-4 text-sm text-[#ecd2a7]")}>{expanded?"收起全文":"阅读全文"}</button>}
      <div className="mb-6 rounded-xl bg-[#a5bddc]/8 p-4"><h3 className="mb-2 mt-0 text-sm font-medium text-[#d5e0f1]">问问自己</h3><p className="m-0 text-sm leading-relaxed text-[#c9d6eb]">{state.response.reading.reflectionQuestion}</p></div>
    </div>}
    <details className="mb-6 text-xs leading-relaxed text-[#b5c5de]"><summary className="cursor-pointer py-2 outline-none focus-visible:ring-2 focus-visible:ring-[#e5c99c]">这张星盘能确定什么</summary><ul className="mt-2 space-y-2 pl-4">{session.limits.map(limit=><li key={limit}>{limit}</li>)}</ul></details>
    {signedIn&&<div className="border-t border-[#b5c5de]/15 pt-3 text-xs text-[#b9cae0]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span>已保存到账号</span>
        {confirmDelete?<div><button disabled={busy} className={spaceButton} onClick={()=>setConfirmDelete(false)}>取消</button><button disabled={busy} className={cn(spaceButton,"text-[#edbbae]")} onClick={()=>{setConfirmDelete(false);onForget();}}>确认删除</button></div>:<button className={spaceButton} onClick={()=>setConfirmDelete(true)}>删除账号星盘</button>}
      </div>
      {storageMessage&&<p role="status">{storageMessage}</p>}
    </div>}
  </section>;
}
