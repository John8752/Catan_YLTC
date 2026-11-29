import { useEffect, useState } from "react";
import type { PokerAction, PokerView } from "@catan/protocol/texas-holdem";
import { Button } from "../../components/ui/button.js";
import { Popover, PopoverContent, PopoverTrigger } from "../../components/ui/popover.js";

const potPresets = [
  { label: "0.3", ratio: 0.3 }, { label: "1/2", ratio: 0.5 }, { label: "0.75", ratio: 0.75 },
  { label: "1", ratio: 1 }, { label: "1.5", ratio: 1.5 },
];

export function PokerActions({ game, busy, onAction }: { game: PokerView; busy: boolean; onAction: (a: PokerAction) => Promise<void> }) {
  const legal = game.legal, [amount, setAmount] = useState(legal.minRaiseTo ?? legal.maxRaiseTo), [open, setOpen] = useState(false);
  useEffect(() => { setAmount(legal.minRaiseTo ?? legal.maxRaiseTo); setOpen(false); }, [game.revision, legal.minRaiseTo, legal.maxRaiseTo]);
  const raise = legal.minRaiseTo !== null;
  const allInCall = legal.call !== null && legal.maxRaiseTo <= game.currentBet;
  const opening = game.currentBet === 0;
  const presets = potPresets.map(({ label, ratio }) => ({
    label, value: game.currentBet + Math.floor((game.pot + (legal.call ?? 0)) * ratio),
  }));
  const clamp = (n: number) => Math.min(legal.maxRaiseTo, Math.max(legal.minRaiseTo ?? legal.maxRaiseTo, n));
  const valid = Number.isSafeInteger(amount) && amount >= (legal.minRaiseTo ?? Infinity) && amount <= legal.maxRaiseTo;
  const choose = (n: number) => { setAmount(clamp(n)); setOpen(true); };
  return <section className="pointer-events-none absolute inset-y-0 left-1/2 z-20 w-full max-w-[440px] -translate-x-1/2" aria-label="你的行动">
    {raise && <div className="pointer-events-auto absolute bottom-[190px] left-1/2 grid w-[236px] -translate-x-1/2 grid-cols-5 gap-1" aria-label="快捷加注">{presets.map((p) => <Button key={p.label} aria-label={`${p.label} 倍底池 ${clamp(p.value)}`} variant="ghost" className="min-h-11 first:translate-y-3 last:translate-y-3 nth-2:translate-y-1 nth-4:translate-y-1 flex-col gap-0 rounded-2xl border border-[#7caa92]/35 bg-[#133d30] px-0.5 text-[10px] text-[#c7dfce] hover:bg-[#28543f] hover:text-white" disabled={busy} onClick={() => choose(p.value)}>{p.label}<span className="font-mono text-xs text-[#f2d18f]">{clamp(p.value)}</span></Button>)}</div>}
    <div className="contents">
      <Button variant="ghost" className="pointer-events-auto absolute bottom-9 left-[3%] min-h-14 w-[calc(50%-72px)] max-w-28 rounded-full border border-[#c78072]/70 bg-[#743f39] text-[#ffece4] shadow-md hover:bg-[#96534a] hover:text-white" disabled={busy || !legal.fold} onClick={() => void onAction({ type: "fold" })}>弃牌</Button>
      {!raise ? !allInCall && <Button className="pointer-events-auto absolute bottom-[112px] left-1/2 min-h-16 w-16 -translate-x-1/2 rounded-full bg-[#d8b979] font-semibold text-[#322719] hover:bg-[#edcf94]" disabled={busy || !legal.allIn} onClick={() => void onAction({ type: "all-in" })}>全下</Button> : <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild><Button className="pointer-events-auto absolute bottom-[112px] left-1/2 min-h-16 w-16 -translate-x-1/2 rounded-full bg-[#278abe] font-semibold text-white shadow-md hover:bg-[#40a0d1]" disabled={busy}>{opening ? "下注" : "加注"}</Button></PopoverTrigger>
        <PopoverContent side="top" align="center" sideOffset={12} className="w-[min(360px,calc(100vw-24px))] space-y-3 rounded-2xl border-[#698171] bg-[#102b23] p-4 text-[#edf1e4]">
          <h3 className="text-base font-semibold">加注到 <span className="float-right font-mono text-[#edcf94]">{Number.isFinite(amount) ? amount : "—"}</span></h3>
          <div className="grid grid-cols-3 gap-2">{[{ text: "最小加注", value: legal.minRaiseTo! }, { text: "半个底池", value: game.currentBet + Math.floor((game.pot + (legal.call ?? 0)) / 2) }, { text: "一个底池", value: game.currentBet + game.pot + (legal.call ?? 0) }].map((p) => <Button key={p.text} variant="ghost" className="min-h-11 border border-[#577362] text-xs hover:bg-[#294b3d] hover:text-white" disabled={busy} onClick={() => setAmount(clamp(p.value))}>{p.text}</Button>)}</div>
          <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); if (raise && valid && !busy) void onAction({ type: "raise", to: amount }); }}>
            <label className="flex items-center justify-between gap-4 text-sm">本轮下注总额<input type="number" inputMode="numeric" className="h-12 w-36 rounded-lg border border-[#78967d] bg-[#071e16] px-3 text-right text-lg tabular-nums text-white outline-none focus-visible:ring-2 focus-visible:ring-[#d8b979]" min={legal.minRaiseTo!} max={legal.maxRaiseTo} step={1} value={Number.isFinite(amount) ? amount : ""} disabled={busy} onChange={(e) => setAmount(e.target.value === "" ? NaN : Number(e.target.value))} aria-label="加注总额" /></label>
            <input type="range" aria-label="调整加注总额" min={legal.minRaiseTo!} max={legal.maxRaiseTo} step={1} value={Number.isFinite(amount) ? clamp(amount) : legal.minRaiseTo!} className="h-11 w-full accent-[#d8b979]" disabled={busy} onChange={(e) => setAmount(Number(e.target.value))} />
            <div className="grid grid-cols-2 gap-2"><Button type="button" variant="ghost" className="min-h-12 border border-[#bf9466] text-[#f1cf9a] hover:bg-[#50362a] hover:text-white" disabled={busy || !legal.allIn} onClick={() => void onAction({ type: "all-in" })}>全下 {legal.maxRaiseTo}</Button><Button type="submit" className="min-h-12 bg-[#d8b979] font-semibold text-[#322719] hover:bg-[#edcf94]" disabled={busy || !valid}>确认加注</Button></div>
          </form>
          <p className="text-xs text-[#adc3b0]">再投入 {valid ? Math.max(0, amount - (game.players.find((p) => p.id === game.you.id)?.streetBet ?? 0)) : "—"} · 本轮总额 {legal.minRaiseTo}–{legal.maxRaiseTo}</p>
        </PopoverContent>
      </Popover>}
      {legal.check ? <Button className="pointer-events-auto absolute bottom-9 right-[3%] min-h-14 w-[calc(50%-72px)] max-w-28 rounded-full bg-[#439c87] font-semibold text-white shadow-md hover:bg-[#56b59e]" disabled={busy} data-coach="check" onClick={() => void onAction({ type: "check" })}>过牌</Button>
        : allInCall ? <Button className="pointer-events-auto absolute bottom-9 right-[3%] min-h-14 w-[calc(50%-72px)] max-w-28 rounded-full bg-[#278abe] font-semibold text-white shadow-md hover:bg-[#40a0d1]" disabled={busy || !legal.allIn} onClick={() => void onAction({ type: "all-in" })}>全下 {legal.call}</Button>
        : <Button className="pointer-events-auto absolute bottom-9 right-[3%] min-h-14 w-[calc(50%-72px)] max-w-28 rounded-full bg-[#278abe] font-semibold text-white shadow-md hover:bg-[#40a0d1]" disabled={busy || legal.call === null} data-coach="call" onClick={() => void onAction({ type: "call" })}>跟注 {legal.call ?? 0}</Button>}
    </div>
  </section>;
}
