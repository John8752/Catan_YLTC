import { useEffect, useRef, useState } from "react";
import { Anchor, Coins, Compass, Crown, Dices, Flag, Ship, Skull, Trophy } from "lucide-react";
import type { ManilaView } from "@catan/protocol/manila";
import type { LobbyMemberView } from "@catan/protocol/platform";
import { Button } from "../../components/ui/button.js";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "../../components/ui/dialog.js";
import { labels } from "./labels.js";

type Notice = { title: string; detail: string; icon: typeof Ship };
export function phaseNotice(before: ManilaView, g: ManilaView, name: (id: string) => string): Notice | null {
  const arrived = g.punts
    .filter(
      (p) =>
        p.destination === "port" &&
        before.punts.some((old) => old.ware === p.ware && old.destination === "sea"),
    )
    .map((p) => labels[p.ware]);
  const landfall = arrived.length ? arrived.join("、") + "到港" : "";
  const changed = g.phase.kind !== before.phase.kind;
  if (g.lastEvent === "settlement" && g.lastVoyage) {
    const cash = g.lastVoyage.cashChange;
    return {
      icon: Coins,
      title: `第 ${g.lastVoyage.number} 航次已结算`,
      detail: `你的现金变化 ${cash >= 0 ? "+" : ""}${cash} 比索 · 下一航次开始竞价`,
    };
  }
  if (changed)
    switch (g.phase.kind) {
      case "outfit":
        return {
          icon: Crown,
          title: `${name(g.master)} 出任港务长`,
          detail:
            before.phase.kind === "auction" && before.phase.leader
              ? `成交价 ${before.phase.highest} 比索 · 开始选货备航`
              : "开始选货，分配三艘船的起点",
        };
      case "pilot":
        return { icon: Compass, title: "领航员接手", detail: "最后一次掷骰前，可以调整船位" };
      case "board":
        return { icon: Skull, title: "海盗可以登船", detail: "有船停在第 13 格，船长先选空位" };
      case "plunder":
        return { icon: Skull, title: "海盗截获货船", detail: "船长决定被劫货船入港或进厂" };
      case "settle":
        return {
          icon: Anchor,
          title: "本航次结束",
          detail: [
            landfall,
            `${g.punts.filter((p) => p.destination === "port").length} 艘入港 · ${g.punts.filter((p) => p.destination === "yard").length} 艘进厂`,
          ]
            .filter(Boolean)
            .join(" · "),
        };
    }
  if (g.lastEvent === "launch")
    return {
      icon: Ship,
      title: `第 ${g.voyage} 航次启航`,
      detail: g.punts.map((p) => labels[p.ware] + " " + p.position + " 格").join(" · "),
    };
  if (landfall) return { icon: Flag, title: landfall, detail: "已抵达码头，等待本航次结算" };
  if (g.lastEvent === "roll")
    return {
      icon: Dices,
      title: `第 ${g.rolls} 掷 · 货船推进`,
      detail:
        g.punts
          .filter((p) => before.punts.find((old) => old.ware === p.ware)?.destination === "sea")
          .map((p) => `${labels[p.ware]}至 ${p.position} 格`)
          .join(" · ") || "船队已靠岸",
    };
  return null;
}

export function PhaseFeedback({
  game,
  epoch,
  live,
  members,
}: {
  game: ManilaView;
  epoch: number;
  live: boolean;
  members: readonly LobbyMemberView[];
}) {
  const previous = useRef<{ game: ManilaView; epoch: number; live: boolean } | null>(null);
  const [notice, setNotice] = useState<(Notice & { revision: number }) | null>(null);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const last = previous.current;
    previous.current = { game, epoch, live };
    if (!last || last.epoch !== epoch || last.game.id !== game.id || !last.live || !live) {
      setNotice(null);
      setOpen(false);
      return;
    }
    if (game.revision === last.game.revision) return;
    if (game.revision !== last.game.revision + 1 || document.hidden) {
      setNotice(null);
      return;
    }
    if (game.phase.kind === "finished") {
      setNotice(null);
      setOpen(game.lastEvent === "finish");
      return;
    }
    const next = phaseNotice(last.game, game, (id) => members.find((p) => p.id === id)?.name ?? "港务长");
    if (next) setNotice({ ...next, revision: game.revision });
  }, [game, members, epoch, live]);
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 3600);
    return () => clearTimeout(timer);
  }, [notice]);

  if (game.phase.kind === "finished") {
    const ranked = [...game.players].sort((a, b) => b.wealth! - a.wealth!);
    const name = (id: string) => members.find((m) => m.id === id)?.name;
    const winners = ranked.filter((p) => p.wealth === ranked[0]?.wealth);
    return (
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger asChild>
          <Button className="justify-self-start">
            <Trophy />
            查看终局账本
          </Button>
        </DialogTrigger>
        <DialogContent className="max-h-[85dvh] overflow-y-auto border-[#cbb98e] bg-[#fff9ea] motion-reduce:animate-none">
          <DialogHeader>
            <Trophy aria-hidden="true" className="size-7 text-[#95713d]" />
            <DialogTitle className="font-display text-2xl">终局账本</DialogTitle>
            <DialogDescription>共 {game.voyage} 个航次 · 现金与股票市值合计，扣除未还贷款</DialogDescription>
          </DialogHeader>
          <p className="break-words font-semibold">
            {winners.map((p) => name(p.id)).join("、")}
            {winners.length > 1 ? " 并列获胜" : " 获胜"}
          </p>
          <ol aria-label="最终财富排名" className="grid gap-2">
            {ranked.map((p) => (
              <li key={p.id} className="flex justify-between gap-3 border-b border-[#ded4bb] pb-2">
                <span className="min-w-0 break-words">
                  {name(p.id)}
                  {p.id === game.you.id ? "（你）" : ""}
                </span>
                <strong className="shrink-0 tabular-nums">{p.wealth} 比索</strong>
              </li>
            ))}
          </ol>
        </DialogContent>
      </Dialog>
    );
  }
  return (
    <div aria-live="polite" aria-atomic="true" className="shrink-0 empty:hidden">
      {notice && (
        <div
          key={notice.revision}
          className="flex max-w-full items-center gap-3 rounded-xl border border-[#dfc58c] bg-[#163c40]/95 px-4 py-2 text-[#fff6d9] shadow-lg max-lg:gap-2 max-lg:px-2 max-lg:py-1 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-top-2 motion-safe:duration-200"
        >
          <notice.icon aria-hidden="true" className="size-6 max-lg:size-4 shrink-0 text-[#efd397]" />
          <div className="min-w-0">
            <strong className="block break-words max-lg:truncate max-lg:text-xs">{notice.title}</strong>
            <span className="block text-sm max-lg:truncate max-lg:text-xs" title={notice.detail}>
              {notice.detail}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
