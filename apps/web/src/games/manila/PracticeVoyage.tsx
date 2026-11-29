import { fortune } from "@catan/game-core/manila";
import { useState } from "react";
import { cargoTerms, projectManila, type ManilaAction } from "@catan/protocol/manila";
import { Button } from "../../components/ui/button.js";
import { Actions } from "./Actions.js";
import { VoyageTracks } from "./VoyageTracks.js";
import { labels, phases } from "./labels.js";
import { guidance, voyageGoal } from "./guide-content.js";
import { firstVoyage, learner, masterExample, practiceMove } from "./practice-voyage.js";

export function PracticeVoyage() {
  const [state, setState] = useState(firstVoyage);
  const [feedback, setFeedback] = useState("林船长已叫价 2 比索。你想掌舵，还是让他付钱？");
  const [ledger, setLedger] = useState<string[]>([]);
  const g = projectManila(state, learner);
  const done = g.lastVoyage;
  function send(action: ManilaAction) {
    const next = practiceMove(state, action);
    const after = projectManila(next, learner);
    const cash = after.you.cash - g.you.cash;
    const note = (() => {
      switch (action.type) {
        case "bid":
          return after.master === learner
            ? "其他商人退出，你赢得竞价。"
            : "林船长得标，你保留现金，稍后仍可派工。";
        case "launch":
          return "三艘船已就位。先比较起点，再看各船的空位。";
        case "place":
          return action.target
            ? "你的伙计已到" + labels[action.target] + "。其他商人也已完成本轮选择。"
            : "你停止了本航次派工，已有岗位保留。";
        case "roll":
          return after.rolls === 3
            ? "第三掷结束。看哪些船到了码头，哪些还需海盗决定去向或送修。"
            : "第 " + after.rolls + " 掷结束。对照船位，看哪些货物更可能到港。";
        case "settle":
          return "本航次结算完成。";
        default:
          return "船位和岗位已按你的决定更新。";
      }
    })();
    setFeedback(note + (cash ? ` 现金${cash > 0 ? "+" : ""}${cash} 比索。` : ""));
    if (action.type === "settle") {
      const crew = g.punts.flatMap((p) => {
        const mine = p.crew.filter((id) => id === learner).length;
        if (!mine) return [];
        return [
          p.destination === "port" && !p.plundered
            ? labels[p.ware] +
              "到港，" +
              p.crew.length +
              " 名伙计平分 " +
              cargoTerms[p.ware].income +
              " 比索，其中 " +
              mine +
              " 名是你的。"
            : labels[p.ware] + "未带回船员货款。",
        ];
      });
      setLedger((lines) => [
        ...lines,
        ...crew,
        "结算收支 " + cash + " 比索（含岗位收益、修船赔付和新增借款）。",
      ]);
    } else if (cash || after.you.loans !== g.you.loans) {
      const item = action.type === "place" && action.target ? labels[action.target] : phases[g.phase.kind];
      setLedger((lines) => [
        ...lines,
        item +
          " · 现金 " +
          g.you.cash +
          " → " +
          after.you.cash +
          " 比索" +
          (after.you.loans > g.you.loans ? "（含自动抵押借款）" : ""),
      ]);
    }
    setState(next);
  }
  return (
    <div className="space-y-3">
      {!done && g.phase.kind === "auction" && <p className="text-sm leading-relaxed">{voyageGoal}</p>}
      <div className="rounded-xl bg-[#193f45] p-3 text-[#fff5db]">
        <p className="text-sm">
          你的现金 <strong className="text-lg">{g.you.cash}</strong> 比索 · 贷款 {g.you.loans} 笔
        </p>
        <p className="text-sm">持股 · {g.you.shares.map((w) => labels[w]).join("、")}</p>
        {!!g.punts.length && (
          <figure className="mt-2 border-t border-white/20">
            <VoyageTracks game={g} />
          </figure>
        )}
      </div>
      <p role="status" className="rounded-lg border-l-4 border-[#b18a47] bg-[#f3ead7] p-2 text-sm">
        {feedback}
      </p>
      {done ? (
        <>
          <h3>你的第一份航次账本</h3>
          {done.cargo.map((p) => (
            <p key={p.ware}>
              {labels[p.ware]} ·{" "}
              {p.destination === "port" ? "到港，股价升至 " + g.prices[p.ware] : "进厂，股价不变"}
              {p.plundered && " · 海盗分走货款"}
            </p>
          ))}
          <ul className="space-y-1 rounded-lg bg-[#f3ead7] p-3 text-sm" aria-label="本航次个人收支">
            {ledger.map((line, i) => (
              <li key={i}>{line}</li>
            ))}
          </ul>
          <p>
            结算前现金 {g.you.cash - done.cashChange}，结算后 {g.you.cash}。对比开航前的 30
            比索，还要计入持股市值和贷款，才能看出总财富。
          </p>
          <p>
            本次财富 <strong>{fortune(state, g.you)}</strong> 比索。实战将进入下一次竞价，直到一种货物涨到
            30。
          </p>
          <Button
            variant="outline"
            className="min-h-11"
            onClick={() => {
              setState(firstVoyage());
              setLedger([]);
              setFeedback("换一种选择，比较这次的船位与收益。");
            }}
          >
            重新练习
          </Button>
        </>
      ) : (
        <>
          <h3 className="font-semibold">
            {phases[g.phase.kind]} ·{" "}
            {g.phase.kind !== "finished" && g.phase.actor === learner ? "轮到你了" : "观察港务长"}
          </h3>
          <p className="text-sm leading-relaxed">{guidance[g.phase.kind]}</p>
          {g.phase.kind !== "finished" && g.phase.actor === learner ? (
            <Actions key={g.revision} g={g} send={send} />
          ) : (
            <Button className="min-h-11" onClick={() => send(masterExample(state))}>
              观看港务长{phases[g.phase.kind]}
            </Button>
          )}
        </>
      )}
    </div>
  );
}
