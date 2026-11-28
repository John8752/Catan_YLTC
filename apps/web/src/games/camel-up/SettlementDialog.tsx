import { CAMEL_NAMES, type CamelGameView } from "@catan/protocol/camel-up";
import { Button } from "../../components/ui/button.js";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "../../components/ui/dialog.js";
import { cn } from "../../lib/utils.js";
import { CamelPiece } from "./CamelPiece.js";
const signed = (amount: number) => `${amount >= 0 ? "+" : ""}${amount}`;
type Receipt = NonNullable<CamelGameView["lastLeg"]> | NonNullable<CamelGameView["finalResult"]>;
interface Props {
  game: CamelGameView; selection: string | null;
  onClose: () => void; onSelect: (key: string) => void;
}
export function SettlementDialog({ game, selection, onClose, onSelect }: Props) {
  const final = selection === "final";
  const leg = game.legResults?.find(result => `leg:${result.leg}` === selection);
  const result = final ? game.finalResult : leg;
  const name = (id: string) => game.players.find(player => player.id === id)?.name ?? "玩家";
  return <Dialog open={Boolean(selection && result)} onOpenChange={open => { if (!open) onClose(); }}>
    <DialogContent className="camel-font flex max-h-[85dvh] min-h-0 flex-col overflow-hidden sm:max-w-2xl">
      <DialogHeader>
        <DialogTitle>{final ? "终局投注结算" : `第 ${leg?.leg ?? ""} 赛段结算`}</DialogTitle>
        <DialogDescription>{final ? "冠军和末名暗投已揭晓，按提交顺序核算奖励。" : "按骆驼核对赛段票：第一名按票面，第二名 +1，其他 −1。"}</DialogDescription>
      </DialogHeader>
      {result && <div key={selection} className="min-h-0 flex-1 space-y-4 overflow-y-auto pr-1" data-settlement-scroll>
        <nav className="flex flex-wrap gap-2" aria-label="选择结算记录">
          {game.legResults?.map(receipt => <Button key={receipt.leg} variant={selection === `leg:${receipt.leg}` ? "default" : "outline"} size="sm" onClick={() => onSelect(`leg:${receipt.leg}`)}>第 {receipt.leg} 段</Button>)}
          {game.finalResult && <Button variant={final ? "default" : "outline"} size="sm" onClick={() => onSelect("final")}>终局投注</Button>}
        </nav>
        {final && game.phase.kind === "finished" && <p className="mb-0 rounded-xl bg-amber-50 p-3 font-semibold text-amber-900">{game.phase.winnerIds.map(name).join("、")} 获胜</p>}
        {result.ranking.map((camel, index) => {
          const lines = result.lines.filter(line => line.camel === camel);
          return <section key={camel} className="rounded-xl border p-3" aria-label={`${CAMEL_NAMES[camel]}结算`}>
            <h3 className="mb-2 flex items-center gap-2 font-semibold"><CamelPiece camel={camel} className="size-8" />{CAMEL_NAMES[camel]}<span className="text-sm text-muted-foreground">第 {index + 1} 名</span></h3>
            {lines.length ? lines.map((line, i) => <div key={i} className="flex items-start justify-between gap-3 border-t py-2 text-sm">
              <span className="min-w-0 break-words">{name(line.playerId)}
                <span className="block text-muted-foreground">{line.kind === "leg-ticket" ? `赛段票 · 票面 ${line.faceValue}` : `${line.kind === "winner" ? "冠军" : "末名"}暗投 · 第 ${line.order} 张 · ${line.amount > 0 ? "押中" : "未押中"}`}</span>
              </span><Amount value={line.amount} />
            </div>) : <p className="mb-0 text-sm text-muted-foreground">没有结算票据</p>}
          </section>;
        })}
        <section className="rounded-xl border p-3" aria-label="其他收益与修正">
          <h3 className="font-semibold">其他收益与修正</h3>
          {result.lines.filter(line => !line.camel).map((line, index) => <div key={index} className="flex items-start justify-between gap-3 border-t py-2 text-sm">
            <span className="min-w-0 break-words">{name(line.playerId)}<span className="block text-muted-foreground">{line.kind === "roll-ticket" ? `摇骰票 · ${line.amount} 张，每张 +1` : line.kind === "partner" ? `合伙收益 · 复制 ${name(line.partnerId!)} 的最好单票` : "余额下限修正 · 金币最低为 0"}</span></span><Amount value={line.amount} />
          </div>)}
          {!result.lines.some(line => !line.camel) && <p className="mb-0 text-sm text-muted-foreground">本次没有额外收益或修正</p>}
        </section>
        {leg && leg.immediateLines.length > 0 && <section className="rounded-xl border p-3" aria-label="观众牌已到账收入">
          <h3 className="font-semibold">观众牌收入 · 已到账</h3><p className="text-sm text-muted-foreground">踩牌时已加入金币，不重复计入下方本次结算增减。</p>
          {leg.immediateLines.map((line, index) => <div key={index} className="flex justify-between gap-3 py-1 text-sm"><span className="min-w-0 break-words">{name(line.playerId)}</span><Amount value={line.amount} /></div>)}
        </section>}
        <Totals result={result} name={name} />
      </div>}
      <Button className="h-11 shrink-0" onClick={onClose}>{final ? "看完了" : "确认本段结算"}</Button>
    </DialogContent>
  </Dialog>;
}
function Amount({ value }: { value: number }) {
  return <strong className={cn("shrink-0 tabular-nums", value > 0 ? "text-emerald-700" : value < 0 ? "text-red-700" : "text-muted-foreground")}>{signed(value)} 金币</strong>;
}
function Totals({ result, name }: { result: Receipt; name: (id: string) => string }) {
  return <section className="rounded-xl bg-muted p-3" aria-label="金币合计">
    <h3 className="font-semibold">金币合计</h3>
    {result.totals.map(total => <div key={total.playerId} className="flex items-start justify-between gap-3 border-b py-2 text-sm">
      <span className="min-w-0 break-words">{name(total.playerId)}<span className="block text-muted-foreground">结算前 {total.before} → 结算后 {total.after} 金币</span></span><Amount value={total.delta} />
    </div>)}
  </section>;
}
