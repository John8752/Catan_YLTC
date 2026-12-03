import { useEffect,useState } from "react";
import { ArrowLeft,ArrowRight,BookOpen,Info,LoaderCircle,Orbit,Pencil } from "lucide-react";
import { BODIES,THEMES,chartFacts,type BirthPlace,type BodyId,type ReadingTask } from "@catan/protocol/astrology";
import { Dialog,DialogContent,DialogDescription,DialogHeader,DialogTitle,DialogTrigger } from "../../components/ui/dialog.js";
import { cn } from "../../lib/utils.js";
import { BirthJourney } from "./BirthJourney.js";
import { PlanetMark } from "./DialIcons.js";
import { NatalWheel } from "./NatalWheel.js";
import { ReadingPanel } from "./ReadingPanel.js";
import { Universe } from "./Universe.js";
import { PlanetCaption } from "./PlanetCaption.js";
import { bodyColor,spaceButton } from "./presentation.js";
import { useAstrology } from "./use-astrology.js";
import "./universe.css";

export function AstrologyApp(){
  const state=useAstrology();
  const [preview,setPreview]=useState<BirthPlace|null>(null),[highlight,setHighlight]=useState<readonly string[]>([]);
  const taskBody=BODIES.find(b=>b.id===state.task)?.id??null;
  const [readingOpen,setReadingOpen]=useState(false);
  const evidenceBody=state.session?chartFacts(state.session.chart).find(f=>highlight.includes(f.id)&&f.kind==="placement"):null;
  const focus:BodyId|null=evidenceBody?.kind==="placement"?evidenceBody.body:taskBody;
  function select(task:ReadingTask){setHighlight([]);state.setTask(task);}
  useEffect(()=>{if(state.stage!=="chart")setReadingOpen(false);},[state.stage]);
  useEffect(()=>{
    const previousTitle = document.title;
    document.title = "星间";
    return ()=>{document.title = previousTitle;};
  },[]);
  return <main className={cn("isolate overflow-x-clip bg-[#060c17] text-[#f2eddf] selection:bg-[#ead0a4] selection:text-[#172133] [-webkit-text-size-adjust:100%] [text-size-adjust:100%]",state.stage==="chart"?"fixed inset-0 overflow-y-auto supports-[height:100dvh]:h-dvh md:overflow-hidden":"relative min-h-svh")} style={{colorScheme:"dark"}} data-astrology-app>
    <Universe chartId={state.session?.chartId} stage={state.stage} focus={focus} place={state.stage==="birth"?preview:state.place} reading={readingOpen} onPick={select}/>
    <div className={cn("pointer-events-none relative z-10 mx-auto flex max-w-[1600px] flex-col pt-[max(.5rem,env(safe-area-inset-top))] pb-[max(.5rem,env(safe-area-inset-bottom))] sm:px-8 lg:px-12",state.stage==="chart"?"h-full min-h-[24rem] max-md:pl-[max(.375rem,env(safe-area-inset-left))] max-md:pr-[max(.375rem,env(safe-area-inset-right))]":"min-h-svh px-[max(1rem,env(safe-area-inset-left),env(safe-area-inset-right))]")}>
      <header className={cn("pointer-events-auto flex min-h-11 items-center justify-between gap-3",state.stage==="chart"&&"max-md:hidden")}>
        <a href="/astrology" className="flex min-h-11 items-center gap-2 rounded-lg text-[#ede1ca] outline-none focus-visible:ring-2 focus-visible:ring-[#e7cda0]" aria-label="星间，占星首页"><Orbit className="size-6" strokeWidth={1.3}/><span className="text-xl font-medium tracking-[.14em]">星间</span></a>
        <div className="flex items-center gap-1 sm:gap-3"><Credits/><a href="/" className={cn(spaceButton,"px-2 text-xs text-[#becce2] hover:bg-white/10 sm:text-sm")}><ArrowLeft className="size-3.5"/>返回小馆</a></div>
      </header>
      {state.boot!=="ready"&&<div className="pointer-events-auto m-auto text-sm text-[#ddcbaa]" role="status">{state.boot==="loading"?"正在打开星盘…":<>{state.error?.message} <button className={spaceButton} onClick={state.reload}>重新读取</button></>}</div>}
      {state.stage==="entry"&&state.boot==="ready"&&<section className="flex flex-1 flex-col justify-end pb-[clamp(3rem,12svh,8rem)] sm:justify-center sm:pb-16 lg:pl-8" data-astrology-entry>
        <div className="w-fit">
          <h1 className="star-entry-title m-0 text-[#f5ead2]">
            <span className="block text-[clamp(1.6rem,3vw,2.5rem)] leading-normal tracking-[.12em]">你来时，</span>
            <span className="block text-[clamp(3rem,6vw,5.5rem)] leading-[1.3] tracking-[.045em]">星辰何在？</span>
          </h1>
          <div className="pointer-events-auto mt-8 flex flex-wrap items-center gap-x-3 gap-y-2">
            <button type="button" className={cn(spaceButton,"min-h-12 bg-[#ead0a4] px-5 text-sm text-[#172133] hover:bg-[#f5dfb9]")} onClick={()=>state.startBirth()} disabled={state.busy}>探索我的星盘<ArrowRight className="ml-1 size-4"/></button>
          </div>
          {state.error&&<p role="alert" className="mt-4 text-sm leading-relaxed text-[#ffc6ae]">{state.error.message}</p>}
        </div>
      </section>}
      {state.stage==="birth"&&<div className="flex flex-1 items-end justify-center pb-5 pt-[min(29svh,220px)] sm:items-center sm:justify-start sm:py-14 lg:pl-8"><BirthJourney signedIn={state.signedIn} initial={state.input} initialPlace={state.place} busy={state.busy} error={state.error} onSubmit={input=>void state.generate(input)} onPreview={setPreview} onBack={()=>state.setStage("entry")}/></div>}
      {state.stage==="chart"&&state.session&&<section data-astrology-explorer className="flex min-h-0 flex-1 flex-col">
        <div className="grid shrink-0 grid-cols-[1fr_auto_1fr] items-center px-1 md:flex md:items-start md:justify-between md:gap-3 md:pr-24">
          <a href="/" aria-label="返回小馆" className={cn(spaceButton,"pointer-events-auto size-11 justify-self-start text-[#becce2] md:hidden")}><ArrowLeft size={18}/></a>
          <div data-birth-summary className="text-center md:text-left"><h1 aria-label="你的本命星盘" className="star-chart-heading star-step-title m-0 text-xl tracking-[.06em] text-[#ecddc5] md:text-base md:tracking-normal"><span className="hidden md:inline">你的</span>本命星盘</h1>
          <p className="sr-only m-0 text-xs leading-5 text-[#bdcbe1] md:not-sr-only">{state.session.place.label} · {state.session.birthLabel}{state.signedIn?" · 已保存到账号":""}</p></div>
          <div className="pointer-events-auto flex justify-self-end">
            <button aria-label="修改资料" className={cn(spaceButton,"size-11 text-[#e5cfaa]")} onClick={()=>{setHighlight([]);state.edit();}}><Pencil size={17}/></button>
            <div className="md:hidden"><Credits compact/></div>
          </div>
        </div>
        <section aria-label="探索本命星盘" className="flex min-h-0 flex-1 flex-col items-center md:w-[40%] md:justify-center">
          <div className="star-wheel-space max-md:grid max-md:w-full max-md:flex-1 max-md:grid-cols-[minmax(0,1fr)] max-md:grid-rows-[minmax(0,1fr)] max-md:place-items-center">
            <div className="star-wheel-frame pointer-events-auto md:w-[min(37vw,59vh)]"><NatalWheel chart={state.session.chart} selected={focus} highlight={highlight} onSelect={select}/></div>
          </div>
          <PlanetCaption chart={state.session.chart} placement={state.session.chart.placements.find(p=>p.body===focus)}/>
          <div className="pointer-events-auto grid w-full max-w-md shrink-0 grid-cols-5 gap-px max-md:mt-1 max-md:px-1" aria-label="选择行星">{BODIES.map(body=><button key={body.id} type="button" aria-pressed={state.task===body.id} onClick={()=>select(body.id)} className={cn("flex min-h-11 items-center justify-center gap-1 rounded-lg text-caption focus-visible:outline md:min-h-9 md:text-sm",state.task===body.id?"bg-[#e8cfa3] font-semibold text-[#182133]":"bg-[#101b2a]/80 text-[#d9e1ed]")}><span aria-hidden="true" style={{color:state.task===body.id?"inherit":bodyColor[body.id]}}><PlanetMark body={body.id}/></span>{body.name}</button>)}</div>
        </section>
        <div className="pointer-events-auto mx-auto mt-1 flex w-full max-w-4xl shrink-0 flex-wrap items-center justify-center gap-1 border-t border-white/15 pt-1 md:mt-2 md:justify-between md:py-1">
          <ReadingTopics className="hidden md:flex" task={state.task} onSelect={select}/>
          <Dialog open={readingOpen} onOpenChange={setReadingOpen}><DialogTrigger asChild><button aria-label="打开解读" className={cn(spaceButton,"bg-[#e8cfa3] text-[#152033]")}>{state.reading.status==="loading"?<LoaderCircle size={16} className="animate-spin motion-reduce:animate-none"/>:<BookOpen size={16}/>}打开解读{state.reading.status==="loading"&&<span className="border-l border-[#152033]/25 pl-2 text-xs">生成中</span>}</button></DialogTrigger>
            <DialogContent aria-describedby={undefined} className="block overflow-hidden border-white/15 bg-[#0b1525] p-0 text-white [&_[data-slot=dialog-close]]:right-1 [&_[data-slot=dialog-close]]:top-1 [&_[data-slot=dialog-close]]:grid [&_[data-slot=dialog-close]]:size-11 [&_[data-slot=dialog-close]]:place-items-center [&_[data-slot=dialog-close]]:rounded-full [&_[data-slot=dialog-close]]:bg-[#0b1525] [&_[data-slot=dialog-close]]:opacity-100"><DialogTitle className="sr-only">星盘解读</DialogTitle>
              <div tabIndex={0} role="region" aria-label="解读正文" className="max-h-[87dvh] overflow-y-auto overscroll-contain">
              <ReadingTopics className="flex flex-wrap border-b border-white/15 px-3 pt-10 md:hidden" task={state.task} onSelect={select}/>
              <ReadingPanel key={state.session.chartId+state.task} session={state.session} task={state.task} state={state.reading} retry={state.retryReading} onEvidence={ids=>{setHighlight(ids);setReadingOpen(false);}} signedIn={state.signedIn} busy={state.busy} onForget={state.forget} storageMessage={state.storageMessage}/>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </section>}
      <footer hidden={state.stage!=="birth"} className="pointer-events-auto mt-auto flex flex-wrap [&[hidden]]:hidden items-center justify-between gap-2 py-2 text-[11px] leading-relaxed text-[#a7bad6]"><span>天体与银河纹理：<a href="https://www.solarsystemscope.com/textures/" target="_blank" rel="noreferrer" className="underline underline-offset-4">Solar System Scope / INOVE · CC BY 4.0</a></span></footer>
    </div>
  </main>;
}

function ReadingTopics({className,task,onSelect}:{className:string;task:ReadingTask;onSelect:(task:ReadingTask)=>void}){
  return <div className={cn("items-center gap-1",className)} aria-label="解读主题">
    {([{id:"overview",name:"星盘初见"},...THEMES] as const).map(item=>
      <button key={item.id} type="button" aria-pressed={task===item.id} onClick={()=>onSelect(item.id)} className={cn("min-h-11 rounded-md px-2 text-xs lg:text-sm",task===item.id?"text-[#f7db9e] underline underline-offset-8":"text-[#c5cfe0]")}>{item.name}</button>)}
  </div>;
}

function Credits({compact=false}:{compact?:boolean}){return <Dialog><DialogTrigger asChild><button type="button" aria-label="资料与来源" className={cn(spaceButton,"px-2 text-xs text-[#becce2] hover:bg-white/10 sm:text-sm",compact&&"size-11")}>{compact?<Info size={17}/>:"资料与来源"}</button></DialogTrigger><DialogContent className="max-h-[85svh] overflow-y-auto border-[#a5b8d3]/25 bg-[#0c1728] text-[#dce5f3] [color-scheme:dark] [&_button]:focus-visible:ring-[#e7cda0]"><DialogHeader><DialogTitle className="text-xl text-[#ecd4ac]">关于这片星空</DialogTitle><DialogDescription className="leading-relaxed text-[#b9cbe3]">星间是单人本命星盘探索。计算、传统解释和个人感受分别呈现。</DialogDescription></DialogHeader><div className="space-y-5 text-sm leading-[1.8]">
  <p>采用回归黄道、整宫制和地心天体位置。星历由 Astronomy Engine 计算；星座与相位规则可复现。出生地按城市或区县的代表坐标计算。</p>
  <p>AI 只收到计算后的相关星盘事实与解释条目，无需原始姓名、出生日期或城市。正文可展开查看依据。生成的文字仍可能有偏差，你可以保留自己的判断。</p>
  <p>登录后，个人出生资料、星盘和已完成的解读自动保存到账号，下次进入时直接恢复。</p>
  <p>宇宙场景中的天体大小、距离与光照为展示调整；个人位置以星盘为准。部分纹理含观测空白区域的补绘。</p>
  <ul className="space-y-3 pl-4">{[
    ["Solar System Scope / INOVE · 天体与银河纹理 · CC BY 4.0","https://www.solarsystemscope.com/textures/"],
    ["Astronomy Engine · 天文计算 · MIT","https://github.com/cosinekitty/astronomy"],
    ["City Geo · 城市坐标 · MulanPSL-2.0","https://github.com/88250/city-geo"],
    ["IANA · 历史时区资料","https://data.iana.org/time-zones/tzdb/asia"],
    ["Faculty of Astrological Studies · 基础概念参考","https://astrology.org.uk/wordpress/wp-content/uploads/IntroducingAstrology.pdf"],
  ].map(([label,url])=><li key={url}><a href={url} target="_blank" rel="noreferrer" className="underline decoration-[#8da3c1]/50 underline-offset-4 hover:text-[#ecd4ac]">{label}</a></li>)}</ul>
</div></DialogContent></Dialog>;}
