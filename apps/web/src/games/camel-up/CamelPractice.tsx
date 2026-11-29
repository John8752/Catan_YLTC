import { useMemo, useRef, useState, type RefObject } from "react";
import { createCamelUp, executeCamelUp, type CamelAction, type CamelState, type RollInput } from "@catan/game-core/camel-up";
import { CAMEL_NAMES, projectCamelUp } from "@catan/protocol/camel-up";
import { CoachSpotlight, type Lesson } from "../../components/practice/CoachSpotlight.js";
import { PracticeDialog } from "../../components/practice/PracticeDialog.js";
import { useMediaQuery } from "../../hooks/use-media-query.js";
import { DesktopRaceTurn } from "./DesktopRaceTurn.js";
import { MobileRaceTable } from "./MobileRaceTable.js";
import type { RaceActionMode } from "./RaceActions.js";
import { RaceBoard } from "./RaceBoard.js";

function firstLeg() {
  return createCamelUp("practice-race", [{ id: "you", name: "你" }, { id: "lin", name: "小林" }, { id: "an", name: "小安" }], {
    positions: [3, 1, 1, 3, 1], order: ["yellow", "purple", "green", "blue", "red"], crazyPositions: [1, 2],
  });
}
const dice: readonly RollInput[] = [
  { die: "green", value: 1, crazy: "black" }, { die: "purple", value: 1, crazy: "black" },
  { die: "yellow", value: 1, crazy: "black" }, { die: "grey", value: 1, crazy: "white" },
  { die: "blue", value: 3, crazy: "black" },
];
function act(state: CamelState, player: string, action: CamelAction) {
  return executeCamelUp(state, player, { ...action, matchId: state.id, expectedRevision: state.revision },
    action.type === "roll" ? dice[state.rolls.length] : undefined);
}

function Leg({ leave }: { leave: () => void }) {
  const [state, setState] = useState(firstLeg), [started, setStarted] = useState(false);
  const [showMoney, setShowMoney] = useState(false);
  const [tileMode, setTileMode] = useState<"cheer" | "boo" | null>(null);
  const mobile = useMediaQuery("(max-width: 1023px)");
  const desktop = useRef<HTMLDivElement>(null);
  const game = useMemo(() => projectCamelUp(state, "you"), [state]);
  const own = game.players.find(player => player.id === "you")!;
  function lesson(mode: RaceActionMode | null): Lesson {
    if (!started) return { target: "track", title: "第 3 格的两只骆驼，谁在前面？", text: "红驼站在蓝驼背上。同一格里，上面的算领先。要是蓝驼跑起来，红驼还能搭它一程。", next: "我押红驼" };
    if (game.lastLeg) {
      const roll = game.lastRoll!, result = game.lastLeg;
      if (!showMoney) return { target: "track", title: `蓝驼背着红驼到了第 ${roll.to} 格`, text: `蓝骰摇出 ${roll.value}，正好踩中第 ${roll.movement.landing} 格的欢呼牌，又往前走了一格。红驼一直在上面，这一段它拿第一。`, next: "看看我赚了多少" };
      const amount = (kind: "leg-ticket" | "roll-ticket") => result.lines.find(line => line.playerId === own.id && line.kind === kind)!.amount;
      return { target: "wallet", title: `你的 3 枚金币变成了 ${own.coins} 枚`, text: `押中红驼赚 ${amount("leg-ticket")} 枚，摇骰赚 ${amount("roll-ticket")} 枚。欢呼牌被踩中时已经收了 ${result.immediateLines.find(line => line.playerId === own.id)!.amount} 枚。正式比赛也这样一段一段算钱。`, next: "结束练习" };
    }
    if (game.legal.roll) {
      if (!own.tickets.length) {
        if (mobile && !mode) return { target: "open-ticket", title: "点「赛段票」", text: "你要押红驼在这一段跑第一。先打开票堆，看看还有多少钱的票。" };
        return { target: "ticket-red", title: "拿红驼的 +5 票", text: "红驼拿第一，这张票就能赚 5 枚金币。大家拿得越早，票面越高。" };
      }
      if (!game.tiles.length) {
        if (mobile ? !mode : tileMode === null) return { target: mobile ? "open-tile" : "tab-tile", title: "点「观众牌」", text: "又轮到你了。这次给红驼和蓝驼铺路，试试放一张欢呼牌。" };
        return { target: "space-6", title: "把欢呼牌放在第 6 格", text: "蓝驼在第 3 格。如果它摇出 3，就会踩中这张牌，多走一格，你也收 1 枚金币。" };
      }
      return { target: "roll", title: "摇动金字塔", text: "这一段已经出了四颗骰子。你摇第五颗，移动骆驼后就能知道手里的票值多少钱。" };
    }
    const nextPlayer = game.players.find(player => game.phase.kind === "racing" && player.id === game.phase.activePlayerId)!;
    const last = game.lastRoll;
    const text = game.effect?.type === "ticket" ? "红驼的 +5 票到手了。拿票用掉了你的回合，接下来两位朋友各摇一次。"
      : game.effect?.type === "tile" ? "欢呼牌放好了。先看看两位朋友摇出什么，再轮到你。"
      : `${CAMEL_NAMES[last!.camel]}刚走到第 ${last!.to} 格。这颗骰子本段不会再出。`;
    return { target: "track", title: `轮到${nextPlayer.name}摇骰`, text, next: `看${nextPlayer.name}摇骰` };
  }
  function next() {
    if (!started) setStarted(true);
    else if (game.lastLeg) { if (showMoney) leave(); else setShowMoney(true); }
    else if (game.phase.kind === "racing") setState(act(state, game.phase.activePlayerId, { type: "roll" }));
  }
  function submit(action: CamelAction) {
    const valid = !own.tickets.length ? action.type === "ticket" && action.camel === "red"
      : !game.tiles.length ? action.type === "tile" && action.space === 6 && action.side === "cheer" : action.type === "roll";
    if (!started || !game.legal.roll || game.lastLeg || !valid) return;
    setState(act(state, "you", action)); setTileMode(null);
  }
  const coach = (scene: RefObject<HTMLElement | null>, mode: RaceActionMode | null) =>
    <CoachSpotlight scene={scene} lesson={lesson(mode)} retry={false} next={next} leave={leave}/>;
  if (mobile) return <MobileRaceTable game={game} playerId="you" boardGame={game} boardEpoch={0} effect={game.effect}
    busy={false} error={null} connectionState="live" onAction={submit} tileMode={tileMode} onTileMode={setTileMode}
    roomMenu={null} rules={null} settlementControl={null} soundControl={null} onStep={() => {}} coach={coach}/>;
  return <><div ref={desktop} className="camel-font min-h-dvh bg-[#153b3d] p-5 text-[#f8edce]">
    <h1 className="mb-4 text-2xl">骆驼大赛 · 第 {game.leg} 赛段</h1>
    <div className="mx-auto grid max-w-[1440px] grid-cols-[minmax(0,1fr)_340px] items-start gap-5">
      <div data-coach="track"><RaceBoard game={game} effect={game.effect} tileSpaces={tileMode ? game.legal.tileSpaces : []}
        {...(tileMode ? { onSpace: (space: number) => submit({ type: "tile", side: tileMode, space }) } : {})}/></div>
      <aside className="grid gap-4 rounded-2xl bg-[#f8f5e9] p-5 text-[#263e35]">
        <DesktopRaceTurn manualTabs game={game} busy={false} onAction={submit} tileMode={tileMode} onTileMode={setTileMode}/>
      </aside>
    </div></div>{coach(desktop, null)}</>;
}

export function CamelPractice() {
  return <PracticeDialog title="骆驼大赛教学赛场" description="押一张赛段票，放欢呼牌，亲手摇出决定名次的第五颗骰子。">
    {leave => <Leg leave={leave}/>}
  </PracticeDialog>;
}
