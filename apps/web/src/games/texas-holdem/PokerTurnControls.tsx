import { useEffect, useRef, useState } from "react";
import type { PokerAction, PokerView } from "@catan/protocol/texas-holdem";
import { Button } from "../../components/ui/button.js";
import { PokerActions } from "./PokerActions.js";

/** Parent binds this component's lifetime to match, hand, street and connection epoch. */
export function PokerTurnControls({ game, busy, connected, onAction }: { game: PokerView; busy: boolean; connected: boolean; onAction: (action: PokerAction) => Promise<void> }) {
  const [selected, setSelected] = useState<"check" | "check-fold" | null>(null);
  const pending = useRef<typeof selected>(null);
  const player = game.players.find((p) => p.id === game.you.id);
  const acting = game.phase.kind === "betting" && game.phase.actorId === game.you.id;
  const eligible = game.phase.kind === "betting" && player && !player.folded && !player.eliminated && player.chips > 0;
  useEffect(() => {
    if (!connected || !eligible) { pending.current = null; setSelected(null); return; }
    if (!acting || !pending.current) return;
    const intent = pending.current;
    // Consume before issuing any command; duplicate renders/snapshots cannot repeat it.
    pending.current = null; setSelected(null);
    if (busy) return;
    if (game.legal.check) void onAction({ type: "check" }).catch(() => {});
    else if (intent === "check-fold" && game.legal.fold) void onAction({ type: "fold" }).catch(() => {});
  }, [acting, connected, eligible, busy, game.legal.check, game.legal.fold, onAction]);
  function choose(value: NonNullable<typeof selected>) {
    pending.current = pending.current === value ? null : value;
    setSelected(pending.current);
  }
  if (acting) return <PokerActions game={game} busy={busy || !connected} onAction={onAction} />;
  return <section className="pointer-events-none absolute inset-y-0 left-1/2 z-20 w-full max-w-[440px] -translate-x-1/2" aria-label="等待行动预选">
    {eligible ? <><p className="absolute bottom-[188px] left-1/2 w-[240px] -translate-x-1/2 text-center text-[10px] text-[#a8c0af]">{selected ? "已预选 · 再点一次取消 · 仅本轮有效" : "轮到你时执行一次，默认不自动投入筹码"}</p><div className="contents">{[{ value: "check-fold" as const, text: "过牌/弃牌" }, { value: "check" as const, text: "自动过牌" }].map((item) => <Button key={item.value} variant="ghost" aria-pressed={selected === item.value} disabled={busy || !connected} onClick={() => choose(item.value)} style={{ left: item.value === "check-fold" ? "3%" : undefined, right: item.value === "check" ? "3%" : undefined }} className="pointer-events-auto absolute bottom-9 min-h-14 w-[calc(50%-72px)] max-w-28 rounded-full border border-[#82988c]/50 bg-[#354b40] text-[#dfe9e0] hover:bg-[#496453] hover:text-white aria-pressed:border-[#e5c680] aria-pressed:bg-[#73613c] aria-pressed:text-[#fff0c9]">{item.text}</Button>)}</div></> : <p className="absolute bottom-[185px] left-1/2 w-[240px] -translate-x-1/2 text-center text-xs text-[#8da890]">{player?.folded ? "本手已弃牌，等待下一手" : "等待其他玩家行动"}</p>}
  </section>;
}
