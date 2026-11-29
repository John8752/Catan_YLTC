import { useMemo, useState } from "react";
import { createCarcassonne, executeCarcassonne } from "@catan/game-core/carcassonne";
import { projectCarcassonne, type CarcassonneView } from "@catan/protocol/carcassonne";
import { PracticeDialog } from "../../components/practice/PracticeDialog.js";
import { CoachSpotlight, type Lesson } from "../../components/practice/CoachSpotlight.js";
import { CarcassonneSurface, type PlacementDraft } from "./CarcassonneSurface.js";

function lesson(game: CarcassonneView, draft: PlacementDraft): Lesson {
  const city = game.scores.find(score => score.kind === "city" && score.playerIds.includes(game.you.id));
  if (city) {
    const player = game.players.find(p => p.id === game.you.id)!;
    return { target: "score", title: `这座城给你赚了 ${city.points} 分`, text: `城墙合上了。城里有你的随从，两块城各得 2 分。看你的座位，随从也回来了，下回合还有 ${player.availableMeeples} 个可用。`, next: "结束练习" };
  }
  if (draft.step === "meeple") {
    if (draft.meeple === "c0") return { target: "submit", title: "点「完成回合」，看看得几分", text: "板块和随从会一起落下。刚围好的城现在就能算分。" };
    return { target: "meeple-c0", title: "把随从放进城里", text: "点「城市」。这座城里还没有别人的随从，派一个进去，合城的分就归你。" };
  }
  if (draft.selected) return { target: "place", title: "两段城墙接上了", text: "看看预览，中间已经围成一座小城。点「放在这里」，接着选随从站在哪儿。" };
  if (draft.rotation === 2) return { target: "cell-0,-1", title: "点紧挨着城墙的加号", text: "让两块板的城墙贴在一起。如果加号旁有数字，先点它放大，再点城墙边的加号。" };
  return { target: "rotate", title: draft.rotation === 0 ? "试着拼一座能得分的城" : "再转一下，让城墙朝下", text: draft.rotation === 0 ? "你手里和桌上各有半座城。先点一次「旋转」，看看手里这块的城墙转到了哪一边。" : "两块板的城墙边要面对面。再点一次「旋转」，就能放到桌上那半座城旁边。" };
}

function PracticeTable({ leave }: { leave: () => void }) {
  const [state, setState] = useState(() => createCarcassonne("practice-city", [
    { id: "learner", name: "你", color: "terracotta" },
    { id: "neighbor", name: "小林", color: "ocean" },
  ], 4));
  const game = useMemo(() => projectCarcassonne(state, "learner"), [state]);
  return <CarcassonneSurface game={game} snapshotEpoch={0} busy={false} connectionState="live"
    onPlace={command => setState(previous => executeCarcassonne(previous, game.you.id, command))}
    coach={(scene, draft) => <CoachSpotlight scene={scene} lesson={lesson(game, draft)} retry={false} next={leave} leave={leave}/>}
  />;
}

export function CarcassonnePractice() {
  return <PracticeDialog title="卡卡颂教学牌桌" description="跟着手指拼好一座城，派随从得分。可以随时退出。">
    {leave => <PracticeTable leave={leave}/>}
  </PracticeDialog>;
}
