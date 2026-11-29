import { useState } from "react";
import { BookOpen, Compass } from "lucide-react";
import type { ManilaView } from "@catan/protocol/manila";
import { Button } from "../../components/ui/button.js";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "../../components/ui/dialog.js";
import { guidance, voyageGoal } from "./guide-content.js";
import { phases } from "./labels.js";
import { PracticeVoyage } from "./PracticeVoyage.js";

type Phase = ManilaView["phase"]["kind"];
function Reference({ phase }: { phase: Phase | undefined }) {
  const [expanded, setExpanded] = useState<string | null>(phase ?? "auction");
  const topics = { ...phases, credit: "资金不足，抵押有什么代价？", insurance: "保险人怎样收钱和赔付？" };
  const notes = {
    ...guidance,
    place: guidance.place + "三人局在第一掷前派两轮，四、五人局派一轮。",
    credit: "每抵押一股获得 12 比索，赎回需 15。未还贷款会从最终财富扣除。派工费用不够时会自动按需借款。",
    insurance: "保险人先领 10 比索。结算时按进厂船数支付启用船厂席位的修理费，船进厂越多，赔得越多。",
  };
  const keys = Object.keys(topics) as (keyof typeof topics)[];
  if (phase) {
    keys.splice(keys.indexOf(phase), 1);
    keys.unshift(phase);
  }
  return (
    <div className="space-y-3">
      <p>{voyageGoal}</p>
      <p className="rounded-lg bg-[#e4eee6] p-3 text-sm">竞价 → 备航 → 派工与掷骰 → 结算 → 下一航次</p>
      {keys.map((key) => (
        <div key={key} className="border-b border-[#ded4be]">
          <button
            className="flex min-h-11 w-full items-center justify-between text-left font-medium"
            aria-expanded={expanded === key}
            onClick={() => setExpanded(expanded === key ? null : key)}
          >
            {topics[key]}
            {phase === key && " · 当前阶段"}
            <span aria-hidden>{expanded === key ? "−" : "＋"}</span>
          </button>
          {expanded === key && <p className="pb-3 text-sm leading-relaxed">{notes[key]}</p>}
        </div>
      ))}
    </div>
  );
}
export function ManilaGuide({
  practice = false,
  phase,
  turn,
}: {
  practice?: boolean;
  phase?: Phase;
  turn?: string;
}) {
  const [mode, setMode] = useState(practice);
  const [open, setOpen] = useState(false);
  return (
    <Dialog
      open={open}
      onOpenChange={(open) => {
        if (open) setMode(practice);
        setOpen(open);
      }}
    >
      <DialogTrigger asChild>
        <Button type="button" variant="outline" className="min-h-11 text-[#254b41]">
          {practice ? <Compass /> : <BookOpen />}
          {phase ? "玩法" : practice ? "跟着玩一轮" : "怎么玩"}
        </Button>
      </DialogTrigger>
      {mode ? (
        <DialogContent
          showCloseButton={false}
          className="inset-0 block h-dvh w-screen max-w-none translate-x-0 translate-y-0 overflow-y-auto rounded-none border-0 bg-[#f3ecda] p-0 sm:max-w-none data-[state=open]:animate-none data-[state=closed]:animate-none"
        >
          <DialogTitle className="sr-only">马尼拉教学牌桌</DialogTitle>
          <DialogDescription className="sr-only">跟着手指在牌桌上走一趟。可随时退出教学。</DialogDescription>
          <PracticeVoyage leave={() => setOpen(false)} />
        </DialogContent>
      ) : (
        <DialogContent
          showCloseButton={false}
          className="flex max-h-[calc(100dvh-3rem)] flex-col gap-0 overflow-hidden rounded-2xl bg-[#fffbee] p-0 text-[#203c3c] motion-reduce:animate-none"
        >
          <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[#d7c9ad] p-4">
            <div>
              <DialogTitle>马尼拉玩法</DialogTitle>
              <DialogDescription>
                {phase ? turn || "本局规则速查" : "从第一次叫价到航次结算"}
              </DialogDescription>
            </div>
            <DialogClose asChild>
              <Button className="min-h-11" variant="outline">
                {phase ? "回到牌桌" : "关闭"}
              </Button>
            </DialogClose>
          </div>
          <div className="min-h-0 space-y-4 overflow-y-auto overscroll-contain p-4">
            {!phase && (
              <Button className="min-h-11" onClick={() => setMode(true)}>
                跟着玩一轮
              </Button>
            )}
            <Reference key={phase} phase={phase} />
          </div>
        </DialogContent>
      )}
    </Dialog>
  );
}
