import { ASPECTS, BODIES, bodyName, signName, type AspectFact, type NatalChart, type PlacementFact } from "@catan/protocol/astrology";
import { BookOpen, X } from "lucide-react";
import { useState } from "react";
import { Popover, PopoverContent, PopoverTrigger } from "../../components/ui/popover.js";
import { houseKeys } from "./DialIcons.js";

const aspectMeaning: Record<AspectFact["aspect"], string> = {
  conjunction: "常常一同浮现。你在什么时候同时感受到它们？",
  sextile: "有机会彼此支持。你会怎样让它们配合起来？",
  square: "可能互相牵制。两种需要碰到一起时，你会怎样协调？",
  trine: "可能配合得很自然。哪些事你做起来格外顺手？",
  opposition: "可能把你拉向两个方向。怎样给两边都留出空间？",
};

export function ChartGuide({chart, placement, signStyle, reflection}: {chart: NatalChart; placement: PlacementFact | undefined; signStyle: string | null; reflection: string | null}) {
  const [open, setOpen] = useState(false);
  const asc = chart.angles.find(a => a.angle === "ascendant");
  const house = placement?.house;
  const peers = house ? chart.placements.filter(p => p.house === house && p.body !== placement?.body) : [];
  const aspects = placement ? chart.aspects.filter(a => a.bodies.includes(placement.body)) : [];
  return <Popover open={open} onOpenChange={setOpen}>
    <PopoverTrigger asChild><button type="button" className="pointer-events-auto inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-md px-2 text-xs text-[#ead0a4] focus-visible:ring-2 md:min-h-9 md:px-1 md:underline md:decoration-[#a58e6a] md:underline-offset-4">
      <BookOpen size={14}/><span className="md:hidden">读盘</span><span className="hidden md:inline">{placement ? "读懂这个落点" : "星盘怎么看"}</span>
    </button></PopoverTrigger>
    <PopoverContent align="end" side="top" collisionPadding={12} aria-label="星盘读图说明"
      className="pointer-events-auto flex max-h-[min(52vh,var(--radix-popover-content-available-height))] w-[min(22rem,calc(100vw-2rem))] flex-col border-white/15 bg-[#0b1525] p-4 text-sm leading-relaxed text-[#d9e2ef] md:max-h-[min(26rem,var(--radix-popover-content-available-height))]">
      <div className="mb-2 flex items-center justify-between gap-2">
        <h3 className="m-0 font-medium text-[#f2e4cf]">{placement ? bodyName(placement.body) + "的盘面线索" : "从外圈读到盘心"}</h3>
        <button type="button" aria-label="关闭读图说明" onClick={()=>setOpen(false)} className="grid size-11 shrink-0 place-items-center rounded-full hover:bg-white/10 focus-visible:ring-2"><X size={16}/></button>
      </div>
      <div className="min-h-0 overflow-y-auto overscroll-contain" role="region" aria-label="读图正文" tabIndex={0}>
      {reflection && <p className="mb-2 text-[#ead0a4] md:hidden">{reflection}</p>}
      {placement ? <p>{bodyName(placement.body)}象征{BODIES.find(b=>b.id===placement.body)!.theme}。
        {signStyle ? `落在${signName(placement.signs[0]!)}时，可以从「${signStyle}」来理解它的表达方式。` : "出生时段内的星座未确定，暂时只看行星本身的主题。"}
        {house ? `在你的盘里，第 ${house} 宫让这个问题落在「${houseKeys[house-1]!.label}」上。` : "宫位需要更准确的出生时间。"}
      </p> : <><p>外圈是星座，描述表达方式。带数字的扇区是宫位，代表生活领域。行星旁的小圆点标出它在盘上的位置。</p>
        <p className="mt-2">{asc ? `每宫占 30°。这张盘从上升所在的${signName(asc.sign)}算第一宫，再依次排列。` : "整宫制从上升星座算第一宫，每宫占 30°。这张盘的出生时间不够精确，因此省略宫位。"}</p></>}
      {house && placement && <section className="mt-3 border-t border-white/15 pt-3">
        <h4 className="font-medium text-[#ead0a4]">第 {house} 宫 · {houseKeys[house-1]?.label}</h4>
        {peers.length ? <><p className="mt-1">同宫的行星关注同一生活领域，各有侧重。</p>
          <ul className="mt-1 space-y-1">{[placement, ...peers].map(p=>{
            const body = BODIES.find(b=>b.id===p.body)!;
            return <li key={p.id}>{body.name} · {body.theme}</li>;
          })}</ul></> : <p className="mt-1">这张盘中，只有{bodyName(placement.body)}落在这一宫。</p>}
      </section>}
      <section className="mt-3 border-t border-white/15 pt-3">
        <h4 className="font-medium text-[#ead0a4]">{placement ? bodyName(placement.body) + "的连线" : "盘心的连线"}</h4>
        <p className="mt-1">长线连接形成特定夹角的两颗星，称为相位。名字旁的短线只用来找对应的圆点。</p>
        {placement ? (aspects.length ? <ul className="mt-2 space-y-3">{aspects.map(a=>{
          const type = ASPECTS.find(t=>t.id===a.aspect)!;
          const other = a.bodies.find(id=>id!==placement.body)!;
          const themes = a.bodies.map(id=>BODIES.find(b=>b.id===id)!.theme);
          const warm = a.aspect==="square" || a.aspect==="opposition";
          return <li key={a.id}><strong className={warm?"font-medium text-[#e4b297]":"font-medium text-[#b6cfe9]"}>{bodyName(placement.body)}与{bodyName(other)} · {type.name}（约 {type.angle}°）</strong><br/>「{themes[0]}」和「{themes[1]}」{aspectMeaning[a.aspect]}</li>;
        })}</ul> : <p className="mt-2">这张盘中没有可确定的{bodyName(placement.body)}相位线。</p>)
        : <p className="mt-2">橙线表示刑相或对冲，蓝线表示合相、六合或拱相。点选一颗星，就能查看与它相连的天体。</p>}
      </section>
      </div>
    </PopoverContent>
  </Popover>;
}
