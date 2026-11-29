import { useMemo, useRef, useState } from "react";
import { actPoker, createPoker, DEFAULT_POKER_SETTINGS, freshDeck, type Card } from "@catan/game-core/texas-holdem";
import { projectPoker, type PokerAction } from "@catan/protocol/texas-holdem";
import { PracticeDialog } from "../../components/practice/PracticeDialog.js";
import { CoachSpotlight, type Lesson } from "../../components/practice/CoachSpotlight.js";
import { PokerPlayfield } from "./PokerPlayfield.js";
import { PokerTurnControls } from "./PokerTurnControls.js";

const members = [
  { id: "you", name: "你", color: "terracotta", isHost: true },
  { id: "lin", name: "小林", color: "ocean", isHost: false },
] as const;
function firstHand() {
  const top: Card[] = ["AS", "KH", "AD", "KC", "2H", "3D", "7S", "8C", "4H", "2C", "5H", "JD"];
  return createPoker("practice-hand", members, DEFAULT_POKER_SETTINGS, [...top, ...freshDeck().filter(card => !top.includes(card))]);
}

function Hand({ leave }: { leave: () => void }) {
  const [state, setState] = useState(firstHand);
  const [seenHole, setSeenHole] = useState(false), [seenFlop, setSeenFlop] = useState(false);
  const stage = useRef<HTMLDivElement>(null), scene = useRef<HTMLDivElement>(null);
  const game = useMemo(() => projectPoker(state, "you"), [state]);
  const phase = game.phase;
  function lesson(): Lesson {
    if (!seenHole) return { target: "hole", title: "先看你自己的两张底牌", text: "你拿到了两张 A。现在只有你能看见它们。朋友面前的牌还扣着，等摊牌才知道他拿了什么。", next: "轮到我了" };
    if (phase.kind !== "betting") {
      const paid = game.result!.pots.flatMap(pot => pot.shares).filter(share => share.playerId === "you").reduce((sum, share) => sum + share.amount, 0);
      return { target: "winner", title: `你赢下了 ${paid} 枚筹码`, text: `小林亮出一对 K。你的一对 A 更大，拿走底池里的 ${paid} 枚。你自己投了 20 枚，这手净赚 ${paid - 20} 枚。`, next: "结束练习" };
    }
    if (phase.street === "preflop" && phase.actorId === "you") return { target: "call", title: `点「跟注 ${game.legal.call}」`, text: "你已下了 10 枚小盲注，小林下了 20 枚大盲注。补齐差额就能留在这手牌里。" };
    if (phase.actorId === "lin") return { target: "pot", title: `底池现在有 ${game.pot} 枚`, text: "你和小林各放了 20 枚。小林选择过牌，这一轮双方押的一样多，可以翻公共牌了。", next: "翻开前三张" };
    if (phase.street === "flop" && !seenFlop) return { target: "board", title: "这三张牌，你们都能用", text: "公共牌是两个人共用的。最后从自己的两张和桌上的五张里，挑出最强的五张比大小。", next: "看看能怎么行动" };
    return { target: "check", title: phase.street === "river" ? "最后一次过牌，亮牌比大小" : "小林过牌了，你也可以过牌", text: phase.street === "river" ? "五张公共牌都发齐了。你点「过牌」后，两个人就会摊开底牌，看谁收池。" : "这轮小林没有下注。点「过牌」就能继续看牌，不用再放筹码。" };
  }
  function advanceOpponent() {
    setState(old => {
      let next = old;
      while (next.phase.kind === "betting" && next.phase.actorId === "lin") next = actPoker(next, "lin", { type: "check" });
      return next;
    });
  }
  async function act(action: PokerAction) {
    setState(old => {
      let next = actPoker(old, "you", action);
      if (action.type === "check" && next.phase.kind === "betting" && next.phase.actorId === "lin") next = actPoker(next, "lin", { type: "check" });
      return next;
    });
  }
  function next() {
    if (!seenHole) setSeenHole(true);
    else if (phase.kind !== "betting") leave();
    else if (phase.actorId === "lin") advanceOpponent();
    else setSeenFlop(true);
  }
  return <>
    <div ref={scene} className="flex h-dvh min-h-[540px] flex-col overflow-hidden bg-[#081c16] p-2 text-[#e7eee3]">
      <h1 className="mx-auto w-full max-w-5xl py-1 font-display text-lg font-semibold">德州扑克</h1>
      <PokerPlayfield members={members} game={game} viewerId="you" stageRef={stage} skin="green" onResults={leave}
        controls={phase.kind === "betting" && <PokerTurnControls key={phase.street} game={game} busy={false} connected onAction={act}/>}/>
    </div>
    <CoachSpotlight scene={scene} lesson={lesson()} next={next} leave={leave} retry={false}/>
  </>;
}

export function PokerPractice() {
  return <PracticeDialog title="德州扑克教学牌桌" description="打一手练习牌，试试跟注、过牌和摊牌。">
    {leave => <Hand leave={leave}/>}
  </PracticeDialog>;
}
