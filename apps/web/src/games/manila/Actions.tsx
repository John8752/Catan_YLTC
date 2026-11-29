import { useState, type ReactNode } from "react";
import { creditLimit } from "@catan/game-core/manila";
import {
  cargoTerms,
  shoreTerms,
  wares,
  type ManilaAction,
  type ManilaView,
  type Ware,
} from "@catan/protocol/manila";
import { Button } from "../../components/ui/button.js";
import { AssignmentChoices } from "./AssignmentChoices.js";
import { labels } from "./labels.js";

const field = "min-h-11 rounded-md border border-[#c9c0aa] bg-white px-2 py-1 text-base";
const hint = "text-sm leading-snug text-[#4d625b]";
function Decision({
  children,
  buttons,
  summary,
}: {
  children: ReactNode;
  buttons: ReactNode;
  summary?: ReactNode;
}) {
  return (
    <div className="flex min-h-0 flex-col gap-2 max-lg:h-full">
      <div className="min-h-0 space-y-2 overflow-y-auto overscroll-contain px-0.5 py-0.5 max-lg:flex-1">
        {children}
      </div>
      <div
        data-decision-footer
        className="flex shrink-0 flex-wrap gap-2 border-t border-[#ddd1b9] pt-2 [&_button]:min-h-11 [&_button]:flex-1"
      >
        {summary && <p className={hint + " w-full"}>{summary}</p>}
        {buttons}
      </div>
    </div>
  );
}
export function Actions({ g, send }: { g: ManilaView; send: (action: ManilaAction) => void }) {
  const phase = g.phase;
  const [amount, setAmount] = useState(phase.kind === "auction" ? String(phase.highest + 1) : "1");
  const [purchase, setPurchase] = useState<Ware | "">("");
  const [omit, setOmit] = useState<Ware>("ginseng");
  const [offsets, setOffsets] = useState([3, 3, 3]);
  const [moves, setMoves] = useState<Partial<Record<Ware, number>>>({});
  const [target, setTarget] = useState("");
  const [leaving, setLeaving] = useState(false);
  if (phase.kind === "finished" || phase.actor !== g.you.id) return null;
  const funds = creditLimit(g.you);
  switch (phase.kind) {
    case "auction": {
      const n = Number(amount),
        minimum = phase.highest + 1;
      const valid = Number.isSafeInteger(n) && n >= minimum && n <= funds;
      return (
        <Decision
          buttons={
            <>
              <Button data-coach="bid" onClick={() => send({ type: "bid", amount: n })} disabled={!valid}>
                出价
              </Button>
              <Button variant="outline" onClick={() => send({ type: "bid", amount: null })}>
                放弃竞价
              </Button>
            </>
          }
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label htmlFor="manila-bid">
              当前最高 <strong>{phase.highest}</strong> 比索
            </label>
            <div className="flex items-center gap-1">
              <Button
                variant="outline"
                aria-label="减一比索"
                className="size-11"
                disabled={n <= minimum}
                onClick={() => setAmount(String(Math.max(minimum, n - 1)))}
              >
                −
              </Button>
              <input
                id="manila-bid"
                aria-label="出价"
                type="number"
                inputMode="numeric"
                min={minimum}
                max={funds}
                className={field + " w-17 text-center"}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
              <Button
                variant="outline"
                aria-label="加一比索"
                className="size-11"
                disabled={n >= funds}
                onClick={() => setAmount(String(Math.min(funds, Math.max(minimum, n + 1))))}
              >
                ＋
              </Button>
            </div>
          </div>
          <p className={hint}>
            {funds < minimum
              ? "可用资金不足以继续叫价，可以放弃竞价。"
              : !valid
                ? `可叫价 ${minimum} 至 ${funds} 比索。`
                : n > g.you.cash
                  ? "成交时将自动抵押股票补足现金。"
                  : "得标后可买股、选货并安排起点。先看看自己的持股，记得留钱派工。"}
          </p>
        </Decision>
      );
    }
    case "outfit": {
      const laden = wares.filter((w) => w !== omit),
        total = offsets.reduce((a, b) => a + b, 0);
      return (
        <Decision
          buttons={
            <Button
              data-coach="launch"
              disabled={total !== 9 || (!!purchase && Math.max(5, g.prices[purchase]) > funds)}
              onClick={() =>
                send({
                  type: "launch",
                  purchase: purchase || null,
                  courses: laden.map((ware, i) => ({ ware, position: offsets[i]! })),
                })
              }
            >
              确认启航 · 起点合计 {total} / 9
            </Button>
          }
        >
          <div className="grid grid-cols-2 gap-2 [&_label]:grid [&_label]:min-w-0 [&_label]:gap-1 [&_label]:text-sm [&_select]:w-full">
            <label>
              买入一股{" "}
              <select
                className={field}
                data-coach="purchase"
                value={purchase}
                onChange={(e) => setPurchase(e.target.value as Ware | "")}
              >
                <option value="">不购买</option>
                {wares
                  .filter((w) => g.supply[w] > 0)
                  .map((w) => (
                    <option key={w} value={w} disabled={Math.max(5, g.prices[w]) > funds}>
                      {labels[w]} · {Math.max(5, g.prices[w])} 比索
                    </option>
                  ))}
              </select>
            </label>
            <label>
              留岸货物{" "}
              <select className={field} value={omit} onChange={(e) => setOmit(e.target.value as Ware)}>
                {wares.map((w) => (
                  <option key={w} value={w}>
                    {labels[w]}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {laden.map((w, i) => (
              <label key={w} className="grid min-w-0 gap-1 text-sm">
                {labels[w]}起点
                <select
                  className={field}
                  data-coach={"start-" + w}
                  value={offsets[i]}
                  onChange={(e) => setOffsets(offsets.map((n, j) => (j === i ? Number(e.target.value) : n)))}
                >
                  {[0, 1, 2, 3, 4, 5].map((n) => (
                    <option key={n}>{n}</option>
                  ))}
                </select>
              </label>
            ))}
          </div>
          {total !== 9 && (
            <p className={hint}>{total < 9 ? `还可分配 ${9 - total} 格` : `需收回 ${total - 9} 格`}</p>
          )}
        </Decision>
      );
    }
    case "place": {
      const o = g.placements.find((o) => o.target === target) ?? g.placements[0];
      if (leaving)
        return (
          <Decision
            buttons={
              <>
                <Button variant="outline" onClick={() => setLeaving(false)}>
                  继续选岗位
                </Button>
                <Button data-coach="confirm-stop" onClick={() => send({ type: "place", target: null })}>
                  确认停止派工
                </Button>
              </>
            }
          >
            <p>本航次余下轮次都不能再派伙计。已占岗位会保留并照常结算。</p>
          </Decision>
        );
      const boat = g.punts.find((p) => p.ware === o?.target);
      const reward =
        o &&
        (boat
          ? `${boat.crew.length ? "船上已有 " + boat.crew.map((id) => g.players.findIndex((p) => p.id === id) + 1 + " 席").join("、") : "船上暂无伙计"}。若按当前人数到港，你新派的伙计可分 ${cargoTerms[boat.ware].income / (boat.crew.length + 1)} 比索。`
          : o.target === "insurance"
            ? "立即领取 10 比索，结算时承担全部修船费。"
            : o.target === "pirate"
              ? "第二掷可登船，第三掷留船可参与劫货。"
              : o.target.endsWith("Pilot")
                ? `末掷前可调度 ${o.target === "smallPilot" ? 1 : 2} 格。`
                : `至少 ${"ABC".indexOf(o.target.slice(-1)) + 1} 艘船${o.target.startsWith("port") ? "到港" : "进厂"}可领 ${shoreTerms[o.target as keyof typeof shoreTerms].income} 比索。`);
      return (
        <Decision
          summary={
            o && (
              <>
                {reward}
                {o.cost > g.you.cash && " 派工费将自动抵押补足。"}
              </>
            )
          }
          buttons={
            <>
              {o && (
                <Button data-coach="assign" onClick={() => send({ type: "place", target: o.target })}>
                  派往{labels[o.target]}
                </Button>
              )}
              <Button data-coach="stop" variant="outline" onClick={() => setLeaving(true)}>
                本航次停止派工
              </Button>
            </>
          }
        >
          {o && <AssignmentChoices options={g.placements} selected={o.target} onChange={setTarget} />}
        </Decision>
      );
    }
    case "pilot": {
      const changes = g.punts
        .map((p) => ({ ware: p.ware, steps: moves[p.ware] ?? 0 }))
        .filter((m) => m.steps !== 0);
      const used = changes.reduce((n, m) => n + Math.abs(m.steps), 0);
      return (
        <Decision
          buttons={
            <Button disabled={used > phase.size} onClick={() => send({ type: "pilot", moves: changes })}>
              {used ? "确认领航" : "保持船位"}
            </Button>
          }
        >
          <p className={hint}>
            {phase.size === 1 ? "小" : "大"}领航员 · 剩余 {phase.size - used} / {phase.size} 格
          </p>
          <div className="grid grid-cols-3 gap-2 [&_select]:min-w-0 [&_select]:w-full">
            {g.punts
              .filter((p) => p.destination === "sea")
              .map((p) => {
                const current = moves[p.ware] ?? 0;
                return (
                  <label key={p.ware} className="grid gap-1 text-sm">
                    {labels[p.ware]} · {p.position} 格
                    <select
                      aria-label={labels[p.ware] + "领航"}
                      className={field}
                      value={current}
                      onChange={(e) => setMoves({ ...moves, [p.ware]: Number(e.target.value) })}
                    >
                      {[-2, -1, 0, 1, 2]
                        .filter((n) => Math.abs(n) <= phase.size && p.position + n >= 0)
                        .map((n) => (
                          <option
                            key={n}
                            value={n}
                            disabled={used - Math.abs(current) + Math.abs(n) > phase.size}
                          >
                            {n === 0
                              ? "原位"
                              : (n > 0 ? "前进" : "后退") +
                                Math.abs(n) +
                                " · " +
                                (p.position + n >= 14 ? "入港" : p.position + n + " 格")}
                          </option>
                        ))}
                    </select>
                  </label>
                );
              })}
          </div>
        </Decision>
      );
    }
    case "board":
    case "plunder": {
      const board = phase.kind === "board";
      const choices = g.punts.filter(
        (p) =>
          p.destination === "sea" &&
          p.position === 13 &&
          (!board || p.crew.length < cargoTerms[p.ware].seats.length),
      );
      const selected = choices.find((p) => p.ware === target) ?? choices[0];
      if (!selected) return null;
      return (
        <Decision
          buttons={
            board ? (
              <>
                <Button onClick={() => send({ type: "board", ware: selected.ware })}>
                  登上{labels[selected.ware]}船
                </Button>
                <Button variant="outline" onClick={() => send({ type: "board", ware: null })}>
                  留在海盗船
                </Button>
              </>
            ) : (
              <>
                {(["port", "yard"] as const).map((d) => (
                  <Button
                    key={d}
                    variant={d === "port" ? "default" : "outline"}
                    onClick={() => send({ type: "plunder", ware: selected.ware, destination: d })}
                  >
                    {labels[selected.ware]}
                    {d === "port" ? "送到码头" : "送往船厂"}
                  </Button>
                ))}
              </>
            )
          }
        >
          <fieldset className="flex flex-wrap gap-2">
            <legend className="mb-1 text-sm">{board ? "选择要登上的货船" : "选择要分配的劫船"}</legend>
            {choices.map((p) => (
              <label
                key={p.ware}
                className="flex min-h-11 items-center gap-1 rounded-lg border border-[#c9c0aa] px-3 has-checked:border-[#356155] has-checked:bg-[#e3eddf]"
              >
                <input
                  type="radio"
                  name="prize"
                  checked={p.ware === selected.ware}
                  onChange={() => setTarget(p.ware)}
                />
                {labels[p.ware]}
              </label>
            ))}
          </fieldset>
          <p className={hint}>
            {board
              ? "登船的伙计改为分享该船的到港收益；留船的海盗仍可参与劫货。"
              : "入港会推高该货物股价，进厂计入本航次修船数。"}
          </p>
        </Decision>
      );
    }
    case "roll":
      return (
        <Decision
          buttons={
            <Button data-coach="roll" onClick={() => send({ type: "roll" })}>
              掷第 {g.rolls + 1} 次航行骰
            </Button>
          }
        >
          <p className={hint}>
            {g.rolls === 0
              ? "三枚航行骰分别推进对应的货船。"
              : g.rolls === 1
                ? "本掷停在 13 格且有空位，海盗可以登船。"
                : "本次为末掷，将决定入港、进厂和劫船。"}
          </p>
        </Decision>
      );
    case "settle":
      return (
        <Decision
          buttons={
            <Button data-coach="settle" onClick={() => send({ type: "settle" })}>
              分配收益并更新股价
            </Button>
          }
        >
          <div className="flex flex-wrap gap-2">
            {g.punts.map((p) => (
              <span key={p.ware} className="rounded-md bg-[#ede7d5] px-2 py-1 text-sm">
                {labels[p.ware]} · {p.destination === "port" ? "到港涨价" : "进厂"}
                {p.plundered ? " · 遭劫" : ""}
              </span>
            ))}
          </div>
        </Decision>
      );
  }
}
