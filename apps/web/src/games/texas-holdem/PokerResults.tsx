import { HAND_NAMES, type PokerView } from "@catan/protocol/texas-holdem";
import { PlayingCard } from "./PlayingCard.js";
export function PokerResults({ game }: { game: Pick<PokerView, "result" | "players"> }) {
  const result = game.result;
  if (!result) return null;
  const name = (id: string) => game.players.find((p) => p.id === id)?.name ?? "玩家";
  return <section className="grid gap-3 text-[#f7ecd6]" aria-label="本手结算">
    <h2 className="text-center text-lg font-bold">{result.reason === "fold" ? "其他玩家弃牌，直接收池" : "摊牌结算"}</h2>
    <ul className="space-y-1 text-center text-sm">{result.pots.map((pot, i) => <li key={i} className="break-words">{i === 0 ? "主池" : `边池 ${i}`} {pot.amount} · {pot.shares.map((s) => `${name(s.playerId)} +${s.amount}`).join("、")}</li>)}</ul>
    {result.refunds.length > 0 && <p className="text-center text-xs text-[#d7e2d8]">{result.refunds.map((r) => `${name(r.playerId)} 退回未跟注筹码 ${r.amount}`).join("；")}</p>}
    {result.voluntaryShow && <div className="rounded-xl border border-[#e5c680]/50 bg-[#224333] p-3"><p className="mb-2 break-words text-sm text-[#eed095]">{name(result.voluntaryShow.playerId)} · 主动亮牌</p><div className="flex gap-1">{result.voluntaryShow.hole.map((c) => <PlayingCard key={c} card={c} />)}</div></div>}
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">{result.shown.map((p) => <div key={p.playerId} className="flex flex-wrap items-center gap-3 rounded-xl border border-[#a7c0ad]/30 bg-[#224333] p-3"><div className="flex gap-1">{p.hole.map((c) => <PlayingCard key={c} card={c} highlighted={p.rank.cards.includes(c)} />)}</div><div className="min-w-0"><p className="truncate text-sm font-bold" title={name(p.playerId)}>{name(p.playerId)}</p><p className="text-sm text-[#eed095]">{HAND_NAMES[p.rank.category]}</p>{result.pots.some((pot) => pot.winnerIds.includes(p.playerId)) && <p className="mt-1 text-sm font-bold text-[#f3d087]">收池 +{result.pots.flatMap((pot) => pot.shares).filter((s) => s.playerId === p.playerId).reduce((n, s) => n + s.amount, 0)}</p>}<p className="mt-1 text-xs text-[#d7e2d8]">最佳五张</p><div className="mt-1 flex flex-wrap gap-1">{p.rank.cards.map((c) => <PlayingCard key={c} card={c} size="small" />)}</div></div></div>)}</div>
  </section>;
}
