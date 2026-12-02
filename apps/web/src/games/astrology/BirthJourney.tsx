import { useEffect,useRef,useState,type FormEvent } from "react";
import { ArrowLeft,ArrowRight,Check,Globe2,LoaderCircle,MapPin } from "lucide-react";
import type { BirthInput,BirthPlace,TimePrecision } from "@catan/protocol/astrology";
import { cn } from "../../lib/utils.js";
import { findPlaces } from "./api.js";
import { spaceButton,spaceField } from "./presentation.js";

const steps=["出生日期","出生城市","出生时间","确认资料"];

function parseBirthDate(raw: string): { date: string } | { error: string } {
  const value = raw.normalize("NFKC").trim();
  if (!value) return { error: "请输入公历出生日期。" };
  const parts = /^(\d{4})(\d{2})(\d{2})$/.exec(value)
    ?? /^(\d{4})\s*[-/.年]\s*(\d{1,2})\s*[-/.月]\s*(\d{1,2})日?$/.exec(value);
  if (!parts) return { error: "请按年月日填写，例如 19980605 或 1998-6-5。" };
  const [, year, month, day] = parts;
  const date = [year, month!.padStart(2, "0"), day!.padStart(2, "0")].join("-");
  const parsed = new Date(date + "T00:00:00Z");
  if (!Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) {
    return { error: "这个日期不存在，请检查月份和天数。" };
  }
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Shanghai" }).format(new Date());
  if (date < "1950-01-01" || date > today) return { error: "请输入 1950 年 1 月 1 日至今天之间的生日。" };
  return { date };
}
export function BirthJourney({signedIn,initial,initialPlace,busy,error,onSubmit,onPreview,onBack}:{signedIn:boolean;initial:BirthInput|null;initialPlace:BirthPlace|null;busy:boolean;error:{message:string;code:string}|null;onSubmit:(input:BirthInput)=>void;onPreview:(place:BirthPlace|null)=>void;onBack:()=>void}){
  const [step,setStep]=useState(0),[date,setDate]=useState(initial?.date??"");
  const [place,setPlace]=useState(initialPlace),[query,setQuery]=useState(""),[places,setPlaces]=useState<readonly BirthPlace[]>([]);
  const [searching,setSearching]=useState(false),[searchError,setSearchError]=useState("");
  const [clock,setClock]=useState<"civil"|"xinjiang"|"">(initial?.clock??"");
  const [precision,setPrecision]=useState<TimePrecision>(initial?.birthTime.precision??"exact");
  const [time,setTime]=useState(initial?.birthTime.precision==="exact"?initial.birthTime.time:"");
  const [from,setFrom]=useState(initial?.birthTime.precision==="approximate"?initial.birthTime.from:"08:00"),[to,setTo]=useState(initial?.birthTime.precision==="approximate"?initial.birthTime.to:"12:00");
  const [fold,setFold]=useState<"earlier"|"later"|"">(initial?.birthTime.precision==="exact"?initial.birthTime.fold??"":"");
  const [showFold,setShowFold]=useState(false),[localError,setLocalError]=useState("");
  const title=useRef<HTMLHeadingElement>(null);
  useEffect(()=>{title.current?.focus();setLocalError("");},[step]);
  useEffect(()=>{onPreview(step>=1?place:null);},[place,step,onPreview]);
  useEffect(()=>{if(error?.code==="AMBIGUOUS_TIME"){setShowFold(true);setStep(2);}},[error]);
  useEffect(()=>{
    if(step!==1)return;
    const controller=new AbortController();
    const timer=setTimeout(()=>{
      setSearching(true);setSearchError("");
      void findPlaces(query,controller.signal).then(setPlaces).catch(()=>{if(!controller.signal.aborted)setSearchError("城市列表暂未加载，请重试搜索。");}).finally(()=>{if(!controller.signal.aborted)setSearching(false);});
    },180);
    return()=>{clearTimeout(timer);controller.abort();};
  },[query,step]);
  function choose(next:BirthPlace):void{setPlace(next);setClock(next.needsClockChoice?"":"civil");}
  function next(event:FormEvent):void{
    event.preventDefault();setLocalError("");
    if(step===0){
      const result = parseBirthDate(date);
      if ("error" in result) { setLocalError(result.error); return; }
      setDate(result.date);
    }
    if(step===1&&(!place||!clock)){setLocalError(place?"请确认出生记录使用的时间":"请选择搜索结果中的出生城市");return;}
    if(step===2&&precision==="approximate"&&from>=to){setLocalError("请选择同一天内由早到晚的时段");return;}
    if(step<3){setStep(step+1);return;}
    if(!place||!clock)return;
    onSubmit({date,placeId:place.id,clock,birthTime:precision==="unknown"?{precision}:precision==="approximate"?{precision,from,to}:{precision,time,...(fold?{fold}:{})}});
  }
  const timeLabel=precision==="unknown"?"未知":precision==="approximate"?`约 ${from}—${to}`:time;
  return <section className="pointer-events-auto w-full max-w-[450px] rounded-2xl bg-[#0b1422]/95 px-5 py-6 shadow-[0_20px_70px_#00000055] sm:px-7" aria-label="建立出生星盘">
    <div className="mb-6 flex items-center justify-between gap-3"><button type="button" className={cn(spaceButton,"-ml-2 min-h-10 px-2 text-[#c7d2e7] hover:bg-white/10")} onClick={()=>step>0?setStep(step-1):onBack()} disabled={busy}><ArrowLeft className="size-4"/>{step>0?"上一步":"返回"}</button><span className="text-sm tabular-nums text-[#b4c2da]">{step+1} / {steps.length}</span></div>
    <ol className="mb-6 flex gap-2" aria-label="填写进度">{steps.map((label,index)=><li key={label} className={cn("h-1 flex-1 rounded-full",index<=step?"bg-[#e4c798]":"bg-[#8297bb]/25")} aria-current={index===step?"step":undefined}><span className="sr-only">{label}{index<step?"，已完成":""}</span></li>)}</ol>
    <h1 key={step} ref={title} tabIndex={-1} className="star-step-title mb-5 mt-0 text-2xl font-semibold leading-normal text-[#f6f1e5] outline-none">{["你出生在哪一天？","你出生在哪里？","你是几点出生的？","核对出生资料"][step]}</h1>
    <form onSubmit={next}>
      {step===0&&<div className="min-h-36">
        <label htmlFor="birth-date" className="mb-2 block text-sm text-[#e2e8f3]">公历出生日期</label>
        <input id="birth-date" type="text" inputMode="numeric" autoComplete="bday"
          aria-required="true" aria-invalid={Boolean(localError)} aria-describedby={localError?"birth-date-error":"birth-date-hint"}
          value={date} onChange={e=>{setDate(e.target.value);setLocalError("");}} placeholder="例如 19980605" className={spaceField}/>
        <p id="birth-date-hint" className="mt-3 text-xs leading-relaxed text-[#aebed7]">也可输入 1998-6-5。</p>
        {localError&&<p id="birth-date-error" role="alert" className="mt-2 text-sm text-[#ffc6ae]">{localError}</p>}
      </div>}
      {step===1&&<div>
        <label htmlFor="birth-place" className="mb-2 block text-sm text-[#e2e8f3]">中国城市或区县（含港澳台）</label>
        <div className="relative"><MapPin className="absolute left-3 top-3.5 size-5 text-[#acbdd9]"/><input id="birth-place" type="search" value={query} onChange={e=>{setQuery(e.target.value);setPlace(null);}} placeholder="如 杭州、北京 朝阳" autoComplete="off" maxLength={50} className={cn(spaceField,"pl-10")}/></div>
        {place&&<p className="my-3 flex items-start gap-2 text-sm leading-relaxed text-[#efd4a7]"><Check className="mt-0.5 size-4 shrink-0"/>已选择 {place.label}</p>}
        <fieldset className="mt-3 max-h-48 overflow-y-auto rounded-lg bg-[#152035]/70 p-1" aria-label="匹配出生地点"><legend className="sr-only">匹配出生地点</legend>{places.map(item=><label key={item.id} className={cn("flex min-h-11 cursor-pointer items-start gap-2 rounded-lg p-3 text-sm leading-relaxed hover:bg-white/5",item.id===place?.id?"bg-[#e6c58d]/10 text-[#efd4a7]":"text-[#d3ddef]")}><input type="radio" name="birth-city" value={item.id} checked={place?.id===item.id} onChange={()=>choose(item)} className="mt-1 accent-[#e6c58d]"/><span>{item.label}</span></label>)}{!places.length&&!searching&&!searchError&&<p className="px-3 text-sm text-[#b9c7de]">未找到地点，试试加上省份。</p>}</fieldset>
        <p className="text-xs text-[#aebed7] empty:hidden" role="status">{searching?"正在搜索…":searchError}</p>
        {place?.needsClockChoice&&<fieldset className="mt-4 space-y-2 text-sm"><legend className="mb-2 font-medium text-[#e7d1ad]">出生记录采用哪一种时间？</legend>{(["civil","xinjiang"] as const).map(value=><label key={value} className="flex min-h-10 items-center gap-2"><input type="radio" name="birth-clock" checked={clock===value} onChange={()=>setClock(value)} className="accent-[#e6c58d]"/>{value==="civil"?"北京时间":"新疆时间（比北京时间晚两小时）"}</label>)}</fieldset>}
      </div>}
      {step===2&&<div className="space-y-5">
        <fieldset className="grid grid-cols-3 gap-2" aria-label="出生时间准确程度"><legend className="sr-only">出生时间准确程度</legend>{([{value:"exact",label:"准确时间"},{value:"approximate",label:"大概时段"},{value:"unknown",label:"不知道"}] as const).map(item=><label key={item.value} className={cn("relative flex min-h-12 cursor-pointer items-center justify-center rounded-xl border px-2 text-center text-sm",precision===item.value?"border-[#e6c58d] bg-[#e6c58d]/10 text-[#efd4a7]":"border-[#9dafcc]/30 text-[#c4d0e4]")}><input className="absolute inset-0 size-full cursor-pointer opacity-0 focus-visible:opacity-20" type="radio" name="time-precision" value={item.value} checked={precision===item.value} onChange={()=>setPrecision(item.value)}/>{item.label}</label>)}</fieldset>
        {precision==="exact"&&<div><label htmlFor="birth-time" className="mb-2 block text-sm">出生记录上的时间</label><input id="birth-time" type="time" required value={time} onChange={e=>setTime(e.target.value)} className={spaceField}/><p className="mt-3 text-xs leading-relaxed text-[#b9c7de]">夏令时会自动换算。</p></div>}
        {precision==="approximate"&&<div className="grid grid-cols-2 gap-3"><label className="text-sm" htmlFor="birth-from">最早时间<input id="birth-from" type="time" required className={cn(spaceField,"mt-2")} value={from} onChange={e=>setFrom(e.target.value)}/></label><label className="text-sm" htmlFor="birth-to">最晚时间<input id="birth-to" type="time" required className={cn(spaceField,"mt-2")} value={to} onChange={e=>setTo(e.target.value)}/></label></div>}
        {precision!=="exact"&&<p className="rounded-xl bg-[#91a8cd]/10 p-4 text-sm leading-relaxed text-[#c8d5e9]">只解读时段内稳定的星象。上升和宫位需准确时间。</p>}
        {showFold&&precision==="exact"&&<fieldset className="space-y-2 text-sm"><legend className="mb-2 text-[#efd4a7]">同一钟表时间出现两次，请核对记录</legend>{(["earlier","later"] as const).map(value=><label key={value} className="flex min-h-11 items-center gap-2"><input type="radio" name="time-fold" required checked={fold===value} onChange={()=>setFold(value)} className="accent-[#e6c58d]"/>{value==="earlier"?"时钟拨回前（第一次）":"时钟拨回后（第二次）"}</label>)}</fieldset>}
      </div>}
      {step===3&&<dl className="my-6 space-y-4 text-sm"><div className="flex justify-between gap-4"><dt className="text-[#aebed7]">公历生日</dt><dd className="m-0 tabular-nums">{date}</dd></div><div className="flex justify-between gap-4"><dt className="shrink-0 text-[#aebed7]">出生地点</dt><dd className="m-0 text-right">{place?.label}</dd></div><div className="flex justify-between gap-4"><dt className="shrink-0 text-[#aebed7]">出生时间</dt><dd className="m-0 text-right tabular-nums">{timeLabel}</dd></div><div className="flex justify-between gap-4"><dt className="text-[#aebed7]">规则体系</dt><dd className="m-0">回归黄道 · 整宫制</dd></div><p className="pt-2 text-xs leading-relaxed text-[#aebed7]">{signedIn?"出生资料、星盘和解读将存入账号。":"游客星盘仅本次可见。"}</p></dl>}
      {((step!==0&&localError)||error)&&<p role="alert" className="mt-4 rounded-xl bg-[#c77f68]/15 p-3 text-sm leading-relaxed text-[#ffc6ae]">{localError||error?.message}</p>}
      <button type="submit" disabled={busy||(step===1&&(!place||!clock))} className={cn(spaceButton,"mt-6 w-full bg-[#ead0a4] text-[#172133] hover:bg-[#f5dfb9]")}>{busy?<LoaderCircle className="size-4 animate-spin motion-reduce:animate-none"/>:step===3?<Globe2 className="size-4"/>:null}{busy?"正在计算星盘…":step===3?"展开我的星盘":"继续"}{!busy&&step<3&&<ArrowRight className="size-4"/>}</button>
    </form>
  </section>;
}
