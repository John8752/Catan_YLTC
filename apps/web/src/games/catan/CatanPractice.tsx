import { useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  createBaseGame, executeGameCommand, legalInitialRoadEdges, legalInitialSettlementVertices, type GameEventRecord,
} from "@catan/game-core/catan";
import { projectGameForPlayer, type GameCommand } from "@catan/protocol/catan";
import { PracticeDialog } from "../../components/practice/PracticeDialog.js";
import { CoachSpotlight, type Lesson } from "../../components/practice/CoachSpotlight.js";
import { useMediaQuery } from "../../hooks/use-media-query.js";
import { Board } from "./components/Board.js";
import { PlayerDock } from "./components/PlayerDock.js";
import { OpponentStrip } from "./components/OpponentStrip.js";
import { GameSidebar } from "./components/GameSidebar.js";

const village = "vertex_33", road = "edge_48", field = "hex_0_0";
function opening() {
  let state = createBaseGame({ id: "practice-island", seed: 42, players: [
    { id: "you", name: "你", color: "terracotta" }, { id: "lin", name: "小林", color: "ocean" }, { id: "an", name: "小安", color: "pine" },
  ] });
  // Play up to the last opening settlement. Its owner takes the first normal turn.
  while (state.phase.kind === "setup" && state.phase.placementIndex < state.phase.placementOrder.length - 1) {
    const actor = state.phase.placementOrder[state.phase.placementIndex]!;
    const command: GameCommand = state.phase.step === "settlement"
      ? { type: "PlaceInitialSettlement", vertexId: legalInitialSettlementVertices(state, actor)[0]! }
      : { type: "PlaceInitialRoad", edgeId: legalInitialRoadEdges(state, actor)[0]! };
    const result = executeGameCommand(state, actor, command);
    if (!result.accepted) throw Error(result.error.code);
    state = result.state;
  }
  return { state, records: [] as GameEventRecord[], wheatBeforeRoll: 0 };
}
function Island({ leave }: { leave: () => void }) {
  const [match, setMatch] = useState(opening);
  const [seenField, setSeenField] = useState(false), [seenDice, setSeenDice] = useState(false);
  const [overlay, setOverlay] = useState<HTMLDivElement | null>(null);
  const scene = useRef<HTMLDivElement>(null), compact = useMediaQuery("(max-width: 1023px)");
  const game = useMemo(() => projectGameForPlayer(match.state, "you", match.records), [match]);
  function lesson(confirming: boolean): Lesson {
    switch (game.interaction.kind) {
      case "setup-settlement":
        if (!seenField) return { target: field, title: "看中间这块写着 3 的麦田", text: "你已经有一座村庄了。把第二座放在这块麦田旁，以后不管谁掷出 3，你都能收麦。", next: "去选村庄位置" };
        return confirming
          ? { target: "confirm", title: "看一眼相邻地块，再确认放置", text: "列表里有「麦 3」，说明位置选对了。点「确认放置」把村庄建在这里。" }
          : { target: village, title: "点麦田旁亮着的圆点", text: "这个路口还挨着森林和牧场。村庄建在路口上，可以收相邻地块的资源。" };
      case "setup-road":
        return confirming
          ? { target: "confirm", title: "确认这段路的位置", text: "这条路从你的新村庄出发。点「确认放置」，开局摆放就完成了。" }
          : { target: road, title: "点村庄旁高亮的这段路", text: "起始道路要接在刚放好的村庄上。以后可以沿这条路继续往外修。" };
      case "turn-roll":
        return { target: "roll", title: "轮到你掷骰子", text: "第二座村庄已领到相邻地块的起始资源。现在点「掷骰子」，看看这回哪些地块会生产。" };
      default:
        if (!seenDice) return { target: field, title: "骰子是 1 和 2，正好是 3", text: "你选的麦田就是 3 号地块。旁边有你的村庄，银行发给你 1 张麦。", next: "去手牌里看看" };
        return { target: "you:grain", title: `你的麦从 ${match.wheatBeforeRoll} 张变成了 ${game.you.resources.grain} 张`, text: "刚多出来的这张，就是麦田生产的。下次别人掷出 3，只要强盗没有挡住这里，你也照收。", next: "结束练习" };
    }
  }
  function command(command: GameCommand) {
    if (!(command.type === "PlaceInitialSettlement" && seenField && command.vertexId === village
      || command.type === "PlaceInitialRoad" && command.edgeId === road || command.type === "RollDice")) return;
    const faces = [1, 2];
    const result = executeGameCommand(match.state, "you", command, { next: () => (faces.shift()! - .5) / 6 });
    if (result.accepted) setMatch({ state: result.state, records: result.events.map(event => ({ revision: result.state.revision, event })),
      wheatBeforeRoll: command.type === "RollDice" ? game.you.resources.grain : match.wheatBeforeRoll });
  }
  function next() {
    if (!seenField) setSeenField(true);
    else if (!seenDice) setSeenDice(true);
    else leave();
  }
  return <><div ref={scene} className="game-layout live-game-layout grid h-dvh min-h-0 grid-rows-[auto_minmax(0,1fr)_auto] gap-1.5 overflow-hidden p-2 lg:grid-cols-[minmax(0,1fr)_var(--game-rail-width)] lg:grid-rows-[auto_minmax(0,1fr)]">
    <div className="seat-column min-w-0"><OpponentStrip game={game}/></div>
    <div className="playfield live-playfield col-start-1 row-start-2 min-h-0 min-w-0 overflow-hidden">
      <Board game={game} compact={compact} toolsInMenu onCommand={command} placementCoach={confirmation => {
        const coach = <CoachSpotlight scene={confirmation ?? scene} lesson={lesson(Boolean(confirmation))} retry={false} leave={leave} next={next}/>;
        return confirmation ? coach : overlay && createPortal(coach, overlay);
      }}/>
    </div>
    <GameSidebar><PlayerDock game={game} compact={compact} busy={false} onCommand={command} buildMode={null}
      selectedRobberHexId={null} onBuildModeChange={() => {}}/></GameSidebar>
  </div><div ref={setOverlay}/></>;
}
export function CatanPractice() {
  return <PracticeDialog title="卡坦教学棋盘" description="放置村庄和道路，掷骰看麦田给你的村庄生产资源。">
    {leave => <Island leave={leave}/>}
  </PracticeDialog>;
}
