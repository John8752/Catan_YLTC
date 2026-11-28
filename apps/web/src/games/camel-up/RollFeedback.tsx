import { useEffect, useState } from "react";
import { Dices } from "lucide-react";
import { CAMEL_NAMES, type CamelGameView } from "@catan/protocol/camel-up";
import { useMediaQuery } from "../../hooks/use-media-query.js";
import { cn } from "../../lib/utils.js";
import { MOVE_START, ROLL_END, SHAKE_END, STEP_MS, TILE_PAUSE, rollStage } from "./roll-timeline.js";
import { CAMEL_COLORS } from "./palette.js";
export function RollFeedback({ game, effect }: { game: CamelGameView; effect: NonNullable<CamelGameView["effect"]> }) {
  const reduced = useMediaQuery("(prefers-reduced-motion: reduce)");
  const [elapsed, setElapsed] = useState(0);
  const movement = game.lastRoll?.movement;
  const tileAt = MOVE_START + Math.abs((movement?.landing ?? 0) - (game.lastRoll?.from ?? 0)) * STEP_MS;
  useEffect(() => {
    const timers = [SHAKE_END, ROLL_END, MOVE_START, ...(movement?.tile ? [tileAt, tileAt + TILE_PAUSE, tileAt + TILE_PAUSE + STEP_MS] : [])].map(time => setTimeout(() => setElapsed(time), time));
    return () => timers.forEach(clearTimeout);
  }, []);
  const stage = reduced ? "result" : rollStage(elapsed), revealed = stage === "result" || stage === "moving";
  const tileActive = !reduced && movement?.tile && elapsed >= tileAt && elapsed < tileAt + TILE_PAUSE + STEP_MS;
  const tileOwner = game.players.find(p => p.id === movement?.tile?.playerId)?.name ?? "观众牌主人";
  const tileTitle = movement?.tile?.side === "boo" ? "倒彩 · 退回 1 格，落到叠底" : "欢呼 · 再走 1 格";
  const name = effect.camel ? CAMEL_NAMES[effect.camel] : "骆驼";
  const actor = game.players.find(p => p.id === effect.playerId)?.name ?? "朋友";
  const crazy = effect.camel === "black" || effect.camel === "white";
  const result = `${name} · ${crazy ? "后退" : "前进"} ${effect.value} 格`;
  return <div role="status" data-camel-feedback="roll" data-roll-stage={stage} data-tile-stage={tileActive ? "triggered" : "idle"} className="pointer-events-none absolute top-16 left-1/2 z-10 flex w-max max-w-[94%] -translate-x-1/2 items-center gap-3 rounded-2xl border border-[#edc46b]/50 bg-[#173f3c]/95 px-4 py-3 text-[#fff0c9] shadow-xl">
    <span aria-hidden="true" className={cn("grid size-14 shrink-0 place-items-center rounded-xl border-2 border-[#fff4cd]/70 shadow-inner", !revealed && "motion-safe:animate-pulse")} style={{ backgroundColor: revealed && effect.camel ? CAMEL_COLORS[effect.camel] : "#b98936" }}>
      {revealed ? <span className="flex gap-1">{Array.from({ length: effect.value ?? 1 }, (_, i) => <span key={i} className={cn("size-2.5 rounded-full shadow-sm", effect.camel === "white" || effect.camel === "yellow" ? "bg-[#173f3c]" : "bg-[#fff8df]")} />)}</span> : <Dices className={cn("size-8", stage === "rolling" && "motion-safe:animate-spin")} />}
    </span>
    <span className="min-w-0"><strong className="block text-base">{tileActive ? tileTitle : revealed ? result : stage === "shaking" ? "正在摇金字塔…" : "骰子滚出，等待停稳…"}</strong><span className="block text-sm text-[#dfd3ae]">{tileActive ? `${tileOwner} +1 金币 · ${result}` : revealed ? stage === "moving" ? `移动到第 ${effect.space} 格${effect.finished ? " · 冲过终点！" : effect.legEnded ? " · 本段结算" : ""}` : "骰子已停稳，准备移动" : `${actor} 正在摇骰`}</span></span>
  </div>;
}
