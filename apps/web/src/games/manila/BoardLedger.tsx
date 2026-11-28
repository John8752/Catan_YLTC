import { useLayoutEffect, useRef, useState } from "react";
import {
  Anchor,
  Coins,
  Crown,
  Flag,
  Layers,
  LockKeyhole,
  Pause,
  Shield,
  ShipWheel,
  Skull,
  Trophy,
  Wrench,
} from "lucide-react";
import type { LobbyMemberView } from "@catan/protocol/platform";
import { wares, type ManilaView } from "@catan/protocol/manila";
import { PLAYER_SVG_COLORS } from "../../lib/player-palette.js";
import { cn } from "../../lib/utils.js";
import { earningStation } from "./board-pieces.js";
import { labels } from "./labels.js";

const dye = { jade: "#89b99a", silk: "#91b8da", ginseng: "#e5c383", nutmeg: "#ce8e65" };
type Props = { game: ManilaView; members: readonly LobbyMemberView[]; epoch: number; live: boolean };
const chip = "inline-flex items-center gap-1 rounded-md px-1 py-0.5";
function holdDecision(before: ManilaView, after: ManilaView) {
  const phase = before.phase;
  if (
    phase.kind === "pilot" &&
    (after.phase.kind !== phase.kind || after.phase.size !== phase.size) &&
    before.punts.every(
      (p, i) => p.position === after.punts[i]?.position && p.destination === after.punts[i]?.destination,
    )
  )
    return { id: phase.actor, label: "保持船位" };
  if (
    phase.kind === "board" &&
    (after.phase.kind !== phase.kind || after.phase.remaining.length !== phase.remaining.length) &&
    before.pirates.length === after.pirates.length
  )
    return { id: phase.actor, label: "留在海盗船" };
  return null;
}
export function BoardLedger(props: Props) {
  const { game: g, members, epoch, live } = props,
    p = g.phase;
  const board = useRef<HTMLDivElement>(null);
  const previous = useRef<Props | null>(null);
  const values = useRef(new Map<string, string>());
  const [hold, setHold] = useState<{ id: string; label: string } | null>(null);
  useLayoutEffect(() => {
    const last = previous.current;
    previous.current = props;
    const connected = last?.game.id === g.id && last.epoch === epoch && last.live && live && !document.hidden;
    const step = connected && g.revision === last.game.revision + 1;
    const same = connected && g.revision === last.game.revision;
    if (!same) {
      if (!step) setHold(null);
      else if (
        last.game.phase.kind !== p.kind ||
        JSON.stringify(last.game.phase) !== JSON.stringify(p) ||
        g.lastEvent
      )
        setHold(holdDecision(last.game, g));
    }
    const next = new Map<string, string>();
    for (const el of board.current!.querySelectorAll<HTMLElement>("[data-mark]")) {
      const key = el.dataset.mark!,
        value = el.dataset.value!;
      next.set(key, value);
      if (
        step &&
        values.current.get(key) !== value &&
        !matchMedia("(prefers-reduced-motion: reduce)").matches
      ) {
        el.getAnimations().forEach((a) => a.cancel());
        el.animate(
          [
            { transform: "translateY(-3px)", opacity: 0.55 },
            { transform: "none", opacity: 1 },
          ],
          { duration: 260, easing: "ease-out" },
        );
      } else if (!same && !step) el.getAnimations().forEach((a) => a.cancel());
    }
    values.current = next;
  }, [g, epoch, live, members]);
  const leader = p.kind === "auction" ? p.leader : g.master;
  const Actor = p.kind === "pilot" ? ShipWheel : p.kind === "board" || p.kind === "plunder" ? Skull : Flag;
  const maxWealth = p.kind === "finished" ? Math.max(...g.players.map((s) => s.wealth!)) : null;
  const owners = new Map(members.map((m) => [m.id, m]));
  const choosing =
    g.phase.kind !== "finished" &&
    g.phase.actor === g.you.id &&
    ["place", "pilot", "board", "plunder"].includes(g.phase.kind);
  const posts = Object.entries(g.posts) as [keyof ManilaView["posts"], string][];
  return (
    <div ref={board} className="space-y-1.5 border-t border-white/15 px-3 py-2 text-xs">
      <div className="flex flex-wrap items-center gap-1" aria-label="行动座次">
        {members.map((m, i) => {
          const active = p.kind !== "finished" && p.actor === m.id;
          const passed = p.kind === "auction" ? p.passed.includes(m.id) : g.withdrawn.includes(m.id);
          const seat = g.players.find((s) => s.id === m.id);
          const winner = !!seat && maxWealth !== null && seat.wealth === maxWealth;
          const title = [
            m.name,
            active ? "行动中" : "",
            winner ? "获胜" : leader === m.id ? "领牌" : "",
            passed ? (p.kind === "auction" ? "退出竞价" : "本航次停止派工") : "",
            hold?.id === m.id ? hold.label : "",
          ]
            .filter(Boolean)
            .join(" · ");
          return (
            <span
              data-mark={"seat-" + m.id}
              data-value={[
                active,
                passed,
                winner,
                leader === m.id,
                active ? p.kind : "",
                seat?.shareCount,
              ].join("/")}
              key={m.id}
              title={title}
              aria-label={title}
              className={cn(
                chip,
                "rounded-full border",
                active ? "border-amber-200 bg-amber-100/15" : "border-white/20",
              )}
            >
              <i className="size-2 rounded-full" style={{ background: PLAYER_SVG_COLORS[m.color] }} />
              {m.id === g.you.id ? "我" : i + 1}
              {winner ? (
                <Trophy size={14} />
              ) : (
                leader === m.id && p.kind !== "finished" && <Crown size={13} />
              )}
              {active && <Actor size={13} />}
              {active && p.kind === "pilot" && <sup>{p.size}</sup>}
              {passed && <Pause size={12} />}
              {hold?.id === m.id && (hold.label === "保持船位" ? <Anchor size={14} /> : <Skull size={14} />)}
            </span>
          );
        })}
        {g.punts.length > 0 && (
          <span
            className={chip}
            aria-label={"已掷 " + g.rolls + " 次"}
            data-mark="rolls"
            data-value={g.rolls}
          >
            航行
            {[1, 2, 3].map((n) => (
              <i
                key={n}
                className={cn(
                  "size-2 rounded-full border border-amber-200/60",
                  n <= g.rolls && "bg-amber-200",
                )}
              />
            ))}
          </span>
        )}
        {p.kind === "auction" && (
          <span data-mark="bid" data-value={p.highest} className={chip}>
            <Coins size={13} />
            叫价 {p.highest}
          </span>
        )}
      </div>
      {choosing && (g.pirates.length > 0 || g.posts.smallPilot || g.posts.largePilot) && (
        <div aria-label="本航次海盗与领航" className="flex flex-wrap items-center gap-x-2 text-xs lg:hidden">
          {g.pirates.map((id, i) => (
            <span className={chip} key={"pirate" + i}>
              <Skull size={12} />
              {i === 0 ? "船长" : "海盗"} {members.findIndex((m) => m.id === id) + 1} 席
            </span>
          ))}
          {(["smallPilot", "largePilot"] as const).map(
            (k) =>
              g.rolls < 3 &&
              g.posts[k] && (
                <span className={chip} key={k}>
                  <ShipWheel size={12} />
                  {k === "smallPilot" ? "小领航" : "大领航"}{" "}
                  {members.findIndex((m) => m.id === g.posts[k]) + 1} 席
                </span>
              ),
          )}
        </div>
      )}
      {posts.length > 0 && (
        <div
          aria-label="岸上岗位"
          className={cn(
            "flex gap-1 overflow-x-auto lg:flex-wrap [&>span]:shrink-0",
            choosing && "max-lg:hidden",
          )}
        >
          {posts.map(([key, id]) => {
            const port = key.startsWith("port"),
              yard = key.startsWith("yard");
            const Icon = port ? Anchor : yard ? Wrench : key === "insurance" ? Shield : ShipWheel;
            const qualified = earningStation(g, key);
            return (
              <span
                key={key}
                data-mark={key}
                data-value={id + "/" + qualified}
                title={labels[key] + " · " + owners.get(id)?.name}
                className={cn(
                  chip,
                  "border",
                  qualified ? "border-amber-300 bg-amber-200/15" : "border-white/20",
                )}
              >
                <Icon size={12} />
                {labels[key]}
                <i
                  className="size-2 rounded-full"
                  style={{ background: PLAYER_SVG_COLORS[owners.get(id)!.color] }}
                />
                {qualified && <Coins size={12} />}
              </span>
            );
          })}
        </div>
      )}
      <div
        className={cn(
          "flex flex-wrap items-center gap-x-1 gap-y-1 tabular-nums",
          choosing && "max-lg:hidden",
        )}
        aria-label="市场与我的资产"
      >
        {wares.map((w) => {
          const owned = g.you.shares.filter((s) => s === w).length;
          const name =
            labels[w] + " · 股价 " + g.prices[w] + " · 市场余股 " + g.supply[w] + " · 我的持股 " + owned;
          return (
            <span
              key={w}
              className={chip}
              title={name}
              aria-label={name}
              data-mark={w}
              data-value={[g.prices[w], g.supply[w], owned].join("/")}
            >
              <span className="flex h-3 items-end gap-px" aria-hidden="true">
                {[0, 5, 10, 20, 30].map((v, i) => (
                  <i
                    key={v}
                    className="w-0.5"
                    style={{ height: 3 + i * 2, background: dye[w], opacity: v <= g.prices[w] ? 1 : 0.25 }}
                  />
                ))}
              </span>
              {labels[w]} {g.prices[w]} <Layers size={10} aria-hidden="true" />
              {g.supply[w]}
              {owned > 0 && <sup title="我的持股">×{owned}</sup>}
            </span>
          );
        })}
        <span data-mark="cash" data-value={g.you.cash} className={chip} aria-label={"我的现金 " + g.you.cash}>
          <Coins size={13} />
          {g.you.cash}
        </span>
        <span
          data-mark="loans"
          data-value={g.you.loans}
          className={chip}
          aria-label={"已抵押 " + g.you.loans + " 股"}
        >
          <LockKeyhole size={12} />
          {g.you.loans}
        </span>
      </div>
    </div>
  );
}
