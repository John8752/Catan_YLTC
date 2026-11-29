import { wares, type ManilaView, type ManilaAction } from "@catan/protocol/manila";
import { Button } from "../../components/ui/button.js";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
  DialogTrigger,
  DialogClose,
} from "../../components/ui/dialog.js";
import { labels } from "./labels.js";
export function VoyageAccount({
  g,
  name,
  disabled,
  error,
  send,
}: {
  g: ManilaView;
  name: (id: string) => string;
  disabled: boolean;
  error: string | null;
  send: (action: ManilaAction) => void;
}) {
  const finished = g.phase.kind === "finished";
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button data-coach="balance" className="min-h-11" variant="outline">
          我的资产 · {g.you.cash} 比索
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[84dvh] overflow-y-auto bg-[#fffbee] [&_button]:min-h-11">
        <DialogTitle>个人账本</DialogTitle>
        <DialogDescription>
          可用现金 {g.you.cash} 比索 · 第 {g.voyage} 航次
        </DialogDescription>
        <p>
          股票：{g.you.shares.map((w) => labels[w]).join("、")} · 抵押 {g.you.loans} 股
        </p>
        {error && <p role="alert">{error}</p>}
        {!finished && (
          <fieldset className="flex flex-wrap gap-2" disabled={disabled}>
            <Button
              variant="outline"
              disabled={g.you.loans >= g.you.shares.length}
              onClick={() => send({ type: "credit", operation: "borrow" })}
            >
              抵押借 12
            </Button>
            <Button
              variant="outline"
              disabled={!g.you.loans || g.you.cash < 15}
              onClick={() => send({ type: "credit", operation: "repay" })}
            >
              付 15 赎回
            </Button>
          </fieldset>
        )}

        <details>
          <summary className="cursor-pointer py-2">股市与派工</summary>
          {wares.map((w) => (
            <p key={w}>
              {labels[w]} · 股价 {g.prices[w]} · 余 {g.supply[w]} 股
            </p>
          ))}
          {g.punts.map((p) => (
            <p key={p.ware}>
              {labels[p.ware]}船 · {p.crew.map(name).join("、") || "空船"}
            </p>
          ))}
          {Object.entries(g.posts).map(([k, id]) => (
            <p key={k}>
              {labels[k as keyof typeof g.posts]} · {name(id)}
            </p>
          ))}
          <p>海盗 · {g.pirates.map(name).join("、") || "空位"}</p>
        </details>
        {g.lastVoyage && (
          <details>
            <summary className="cursor-pointer py-2">
              第 {g.lastVoyage.number} 航次结算 · 现金 {g.lastVoyage.cashChange >= 0 ? "+" : ""}
              {g.lastVoyage.cashChange}
            </summary>
            {g.lastVoyage.cargo.map((p) => (
              <p key={p.ware}>
                {labels[p.ware]} · {p.plundered ? "遭劫 · " : ""}
                {p.destination === "port" ? "入港涨价" : "进入船厂"}
              </p>
            ))}
            {g.lastVoyage.newLoans > 0 && <p>为支付修理费新增抵押 {g.lastVoyage.newLoans} 股。</p>}
          </details>
        )}
        <details>
          <summary className="cursor-pointer py-2">怎么玩</summary>
          <p>
            争当港务长来决定货物和起点。派伙计上船可分到港收益，也能押码头或船厂。三掷后结算。货物入港推动股价，有一种涨到
            30 即结束，现金与股票合计最高者胜。
          </p>
        </details>
        <DialogClose asChild>
          <Button variant="outline">
            {g.phase.kind !== "finished" && g.phase.actor === g.you.id ? "轮到你了 · 返回棋盘" : "返回棋盘"}
          </Button>
        </DialogClose>
      </DialogContent>
    </Dialog>
  );
}
