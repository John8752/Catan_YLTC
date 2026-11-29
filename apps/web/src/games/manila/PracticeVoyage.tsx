import { useRef, useState, type ChangeEvent, type MouseEvent } from "react";
import { PLAYER_COLORS } from "@catan/game-core/primitives";
import { projectManila, type ManilaAction } from "@catan/protocol/manila";
import { TableSurface } from "./TableSurface.js";
import { firstVoyage, learner, practiceMove } from "./practice-voyage.js";
import { CoachSpotlight, type Lesson } from "../../components/practice/CoachSpotlight.js";

export function PracticeVoyage({ leave }: { leave: () => void }) {
  const [state, setState] = useState(firstVoyage);
  const [intro, setIntro] = useState(true);
  const [outfit, setOutfit] = useState<"purchase" | "start-jade" | "start-silk" | "launch">("purchase");
  const [confirmStop, setConfirmStop] = useState(false);
  const [watchRoll, setWatchRoll] = useState(false);
  const [retry, setRetry] = useState(false);
  const scene = useRef<HTMLDivElement>(null);
  const g = projectManila(state, learner);
  const seats = g.players.map((p, i) => ({
    id: p.id,
    name: p.id === learner ? "你" : p.id,
    color: PLAYER_COLORS[i]!,
    isHost: i === 0,
  }));
  const cash = g.you.cash;
  function lesson(): Lesson {
    if (g.lastVoyage)
      return {
        target: "balance",
        title: `你手里有 ${cash} 比索了`,
        text: `刚才花了 3 块竞价、5 块买股、3 块上船。翡翠到港，你的伙计拿回 ${g.lastVoyage.cashChange} 块货款。那股翡翠现在还值 ${g.prices.jade} 块。实战就这样一趟趟赚钱。`,
        next: "结束练习",
      };
    if (intro)
      return {
        target: "harbor",
        title: "先认一眼这座港口",
        text: "你有 30 块钱。我们来做一笔生意：派人坐船，船到了港，你就能分到钱。",
        next: "开始竞价",
      };
    if (watchRoll) {
      const jade = g.punts.find((p) => p.ware === "jade")!;
      return jade.destination === "port"
        ? {
            target: "harbor",
            title: "翡翠船靠岸了",
            text: "看港湾下面的船名：翡翠旁边写着「到港」。你的伙计这趟能分钱了，等另外两条船走完再一起收。",
            next: "看最后一掷",
          }
        : {
            target: "harbor",
            title: `翡翠走到了第 ${jade.position} 格`,
            text: "刚才翡翠船从第 4 格往前走了 4 格。还没到港，钱还没到手。轮到你决定要不要再派人了。",
            next: "回到派工",
          };
    }
    switch (g.phase.kind) {
      case "auction":
        return {
          target: "bid",
          title: "点「出价」，叫 3 块",
          text: "林船长出了 2 块。比他多出 1 块，就有机会当港务长，决定哪艘船先走。",
        };
      case "outfit": {
        switch (outfit) {
          case "purchase":
            return {
              target: outfit,
              title: "选「翡翠」，买一股",
              text: "你赢了，付了 3 块。这趟我们送翡翠，先花 5 块买它一股。只要船到港，它的股价就会涨。",
            };
          case "start-jade":
            return {
              target: outfit,
              title: "把翡翠的起点改成 4",
              text: "数字越大，离港口越近。让你刚买的翡翠先走一格。",
            };
          case "start-silk":
            return {
              target: outfit,
              title: "把丝绸的起点改成 2",
              text: "三艘船一共只能分 9 格。翡翠多拿了一格，从丝绸这边挪一格给它。",
            };
          case "launch":
            return {
              target: outfit,
              title: "点「确认启航」",
              text: "三艘船现在从第 4、2、3 格出发。开船后，就轮到大家选位置赚钱了。",
            };
        }
      }
      case "place":
        return g.rolls === 0
          ? {
              target: "assign",
              title: "派一个伙计上翡翠船",
              text: "点「派往翡翠」，船位费是 3 块。如果它到港，船上的伙计平分 36 块；没到港，这笔船费就白花了。",
            }
          : confirmStop
            ? {
                target: "confirm-stop",
                title: "点「确认停止派工」",
                text: "已经上船的伙计会留在船上。这一趟你不再派新人，下一趟还能再派。",
              }
            : {
                target: "stop",
                title: "这次先不加人",
                text: "翡翠已经走到第 8 格，你的伙计还在船上。点「本航次停止派工」，把剩下的钱留在手里。",
              };
      case "roll":
        return {
          target: "roll",
          title: `掷第 ${g.rolls + 1} 次骰子`,
          text: [
            "你的伙计上船了。每艘船看自己的骰子走几格，留意港湾里那艘翡翠船。",
            "翡翠在第 8 格。越过第 13 格就能到港，这一掷看看它走多远。",
            "看，翡翠已经进港了！还有船在海上。掷最后一次，看看谁能赶上。",
          ][g.rolls]!,
        };
      case "settle":
        return {
          target: "settle",
          title: "船靠岸了，点这里收钱",
          text: "翡翠到了港，船上只有你的伙计，所以 36 块货款都归你。点一下，看看钱有没有进账。",
        };
      default:
        throw Error("练习航次进入了未预期的阶段");
    }
  }
  const current = lesson();
  function change(e: ChangeEvent<HTMLDivElement>) {
    const el = e.target;
    if (!(el instanceof HTMLSelectElement) || el.dataset.coach !== outfit) return;
    const choices = {
      purchase: ["jade", "start-jade"],
      "start-jade": ["4", "start-silk"],
      "start-silk": ["2", "launch"],
    } as const;
    if (outfit === "launch") return;
    const [value, next] = choices[outfit];
    setRetry(el.value !== value);
    if (el.value === value) setOutfit(next);
  }
  function click(e: MouseEvent<HTMLDivElement>) {
    if ((e.target as HTMLElement).closest('[data-coach="stop"]')) setConfirmStop(true);
  }
  function send(action: ManilaAction) {
    setState((prev) => practiceMove(prev, action));
    if (action.type === "roll" && g.rolls < 2) setWatchRoll(true);
  }
  return (
    <>
      <div ref={scene} onChange={change} onClick={click}>
        <TableSurface
          g={g}
          seats={seats}
          roomId="练习桌"
          snapshotEpoch={0}
          live
          busy={false}
          error={null}
          host={false}
          send={send}
        />
      </div>
      <CoachSpotlight
        key={current.target + g.revision}
        scene={scene}
        lesson={current}
        retry={retry}
        next={() => {
          if (intro) setIntro(false);
          else if (watchRoll) setWatchRoll(false);
          else leave();
        }}
        leave={leave}
      />
    </>
  );
}
