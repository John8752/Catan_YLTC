import { useState } from "react";
import type { PokerView } from "@catan/protocol/texas-holdem";
import { Button } from "../../components/ui/button.js";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "../../components/ui/dialog.js";
import { PlayingCard } from "./PlayingCard.js";
import { PokerResults } from "./PokerResults.js";

export function PokerHistory({ game }: { game: PokerView }) {
  const [hand, setHand] = useState<number | null>(null), [list, setList] = useState(false);
  const index = Math.max(0, hand === null ? game.history.length - 1 : game.history.findIndex((h) => h.handNumber === hand));
  const selected = game.history[index];
  const name = (id: string) => game.players.find((p) => p.id === id)?.name ?? "玩家";
  return <Dialog><DialogTrigger asChild><Button variant="ghost" className="min-h-11 px-2 text-xs text-[#f1dfae]" onClick={() => { setList(false); setHand(null); }}>本局记录</Button></DialogTrigger>
    <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto border-[#58725b] bg-[#10291f] text-[#e7eee3] sm:max-w-xl"><DialogHeader><DialogTitle>本局记录</DialogTitle><DialogDescription className="text-[#adc3ae]">仅含已公开的牌和结算，返回大厅后清空。</DialogDescription></DialogHeader>
      {!selected ? <p>还没有已结算的手牌</p> : list ? <div className="grid gap-2" aria-label="选择手牌">{[...game.history].reverse().map((h) => <button key={h.handNumber} className="grid gap-2 rounded-xl border border-[#58725b] bg-[#193c2d] p-3 text-left outline-none hover:bg-[#28503a] focus-visible:ring-2 focus-visible:ring-[#e5c680]" onClick={() => { setHand(h.handNumber); setList(false); }}><span className="flex justify-between text-sm"><strong>第 {h.handNumber} 手</strong><span className="text-[#e5c680]">底池 {h.result.pots.reduce((n, p) => n + p.amount, 0)}</span></span><span className="flex gap-1">{h.board.map((c) => <PlayingCard key={c} card={c} size="small" />)}{h.board.length === 0 && <span className="text-xs text-[#adc3ae]">未发公共牌</span>}</span><span className="truncate text-xs text-[#adc3ae]">{[...new Set(h.result.pots.flatMap((p) => p.winnerIds))].map(name).join("、")} 收池 · {h.result.reason === "showdown" ? "比牌摊牌" : h.result.voluntaryShow ? "主动亮牌" : "未亮牌"}</span></button>)}</div> : <>
        <nav className="flex items-center justify-between gap-2" aria-label="翻阅牌谱"><Button variant="ghost" className="min-h-11 text-[#e5c680]" disabled={index === 0} onClick={() => setHand(game.history[index - 1]!.handNumber)}>上一手</Button><Button variant="ghost" className="min-h-11 text-[#e5c680]" onClick={() => setList(true)}>全部手牌 · {game.history.length}</Button><Button variant="ghost" className="min-h-11 text-[#e5c680]" disabled={index === game.history.length - 1} onClick={() => setHand(game.history[index + 1]!.handNumber)}>下一手</Button></nav>
        <h2 className="font-semibold">第 {selected.handNumber} 手 · 公共牌</h2><div className="flex flex-wrap gap-1">{selected.board.map((c) => <PlayingCard key={c} card={c} size="small" />)}{selected.board.length === 0 && <p className="text-sm">未发公共牌</p>}</div><PokerResults game={{ players: game.players, result: selected.result }} />
      </>}
    </DialogContent>
  </Dialog>;
}
