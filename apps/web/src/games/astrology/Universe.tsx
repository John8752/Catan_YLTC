import { useEffect,useRef,useState } from "react";
import { Pause,Play,RotateCcw } from "lucide-react";
import { useMediaQuery } from "../../hooks/use-media-query.js";
import { cn } from "../../lib/utils.js";
import { createUniverse,type UniverseHandle,type UniverseView } from "./scene.js";
import { tracePlacements } from "./chart-reveal.js";
import { spaceButton } from "./presentation.js";

export function Universe({stage,focus,place,reading,onPick,chartId}:{chartId:string|undefined;stage:UniverseView["stage"];focus:UniverseView["focus"];place:UniverseView["place"];reading:boolean;onPick:(id:NonNullable<UniverseView["focus"]>)=>void}){
  const canvas=useRef<HTMLCanvasElement>(null),scene=useRef<UniverseHandle|null>(null);
  const reduce=useMediaQuery("(prefers-reduced-motion: reduce)");
  const [paused,setPaused]=useState(false),[failed,setFailed]=useState(false);
  const picker=useRef(onPick);picker.current=onPick;
  const moving=!reduce&&!paused&&!reading;
  const view=useRef<UniverseView>({stage,focus,place,moving,travel:moving});view.current={stage,focus,place,moving,travel:moving};
  useEffect(()=>{
    if(!canvas.current||failed)return;
    let handle:UniverseHandle;
    try{handle=createUniverse(canvas.current,view.current,()=>setFailed(true),id=>picker.current(id));scene.current=handle;}
    catch{setFailed(true);return;}
    return()=>{handle.dispose();scene.current=null;};
  },[failed]);
  useEffect(()=>{scene.current?.update(view.current);},[stage,focus,place,moving]);
  const overlay=useRef<SVGSVGElement>(null);
  const stopTrace=useRef<()=>void>(()=>{});
  useEffect(()=>{
    if(stage!=="chart"||!chartId||!overlay.current||!scene.current||!view.current.travel)return;
    const handle=scene.current;
    stopTrace.current=tracePlacements(overlay.current,id=>handle.project(id));
    return ()=>stopTrace.current();
  },[stage,chartId]);
  useEffect(()=>{
    if(!moving||focus||failed){
      stopTrace.current();
      const wheel=canvas.current?.closest("main")?.querySelector("[data-natal-wheel]");
      wheel?.getAnimations({subtree:true}).forEach(animation=>animation.finish());
    }
  },[moving,focus,failed,chartId]);
  return <>
    <svg ref={overlay} aria-hidden="true" data-reveal-traces className="pointer-events-none fixed inset-0 z-20 h-full w-full" />
    <div className="pointer-events-none fixed inset-0 -z-20 bg-[#060c17]" style={{backgroundImage:"url('/games/astrology/stars_milky_way.jpg')",backgroundSize:"cover",backgroundPosition:"center"}} aria-hidden="true"/>
    <canvas ref={canvas} className={cn("fixed -z-10 touch-none",stage==="chart"?"left-0 top-[max(3.25rem,env(safe-area-inset-top))] h-[30vh] w-full opacity-55 md:left-[40%] md:top-[12dvh] md:h-[70dvh] md:w-[60%] md:opacity-100 [mask-image:linear-gradient(to_bottom,transparent,#000_8%,#000_78%,transparent)]":"inset-0 h-full w-full",failed&&"hidden")} data-universe-canvas aria-hidden="true"/>
    <div hidden={stage==="chart"} className="pointer-events-none fixed inset-0 -z-[5] bg-[linear-gradient(180deg,#060c1740_0%,#060c1700_30%,#060c17c9_72%,#060c17_100%)] lg:bg-[linear-gradient(90deg,#060c17c7_0%,#060c1720_55%,#060c177a_100%)]" aria-hidden="true"/>
    <div className={cn("fixed right-[max(1rem,env(safe-area-inset-right))] top-[max(5rem,calc(env(safe-area-inset-top)+4.5rem))] z-10 flex gap-1 rounded-xl bg-[#0b1422]/90 p-1 text-[#d8dfed]",stage==="chart"&&"max-md:top-[calc(max(.5rem,env(safe-area-inset-top))+2.75rem)] max-md:right-[max(.5rem,env(safe-area-inset-right))] max-md:gap-0 max-md:bg-transparent max-md:p-0",stage==="chart"&&failed&&"max-md:hidden")} aria-label="宇宙视角控制">
      <button type="button" className={cn(spaceButton,"min-h-10 px-2 hover:bg-white/10")} onClick={()=>scene.current?.reset()} disabled={failed} aria-label="恢复宇宙视角"><RotateCcw className="size-4"/></button>
      <button type="button" className={cn(spaceButton,"min-h-10 px-2 hover:bg-white/10")} onClick={()=>setPaused(v=>!v)} disabled={reduce||failed||reading} aria-label={reading?"阅读时镜头保持稳定":reduce?"已按减少动态设置暂停镜头":paused?"继续镜头移动":"暂停镜头移动"} aria-pressed={paused||reduce||reading}>{paused||reduce||reading?<Play className="size-4"/>:<Pause className="size-4"/>}</button>
    </div>
    {failed&&<p className={cn("fixed right-4 top-32 z-10 max-w-48 rounded-lg bg-[#0b1422] px-3 py-2 text-xs leading-relaxed text-[#cbd6e8]",stage==="chart"&&"max-md:sr-only")} role="status">已切换为静态星空。</p>}
  </>;
}
