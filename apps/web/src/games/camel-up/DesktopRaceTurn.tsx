import type { ComponentProps } from "react";
import { Coins } from "lucide-react";
import { CAMEL_NAMES } from "@catan/protocol/camel-up";
import { RaceActions } from "./RaceActions.js";

export function DesktopRaceTurn({ game, busy, onAction, tileMode, onTileMode, manualTabs = false }: ComponentProps<typeof RaceActions>) {
  const me = game.players.find(player => player.id === game.you.id);
  const activeId = game.phase.kind === "racing" ? game.phase.activePlayerId : null;
  const activeName = game.players.find(player => player.id === activeId)?.name;
  return <>
            <div aria-live="polite"><div className="mb-2 flex items-center justify-between"><h2 className="mb-0 text-xl font-semibold">{game.legal.roll ? "轮到你了" : "等待朋友行动"}</h2><span data-coach="wallet" data-camel-wallet className="flex items-center gap-1 text-base font-semibold tabular-nums"><Coins className="size-4 text-[#987123]" />{me?.coins ?? 0}</span></div><p className="mb-0 break-words text-sm text-[#626d61]">{game.legal.roll ? "摇骰、拿票或押注，选一个行动。" : `${activeName} 正在考虑下一步。`}</p></div>
            {game.lastRoll && <p role="status" className="mb-0 rounded-lg bg-[#e9eadc] px-3 py-3 text-sm">刚刚摇出 <strong>{CAMEL_NAMES[game.lastRoll.die]} {game.lastRoll.value}</strong> · {CAMEL_NAMES[game.lastRoll.camel]} 到第 {game.lastRoll.to} 格</p>}
            <RaceActions manualTabs={manualTabs} game={game} busy={busy} onAction={onAction} tileMode={tileMode} onTileMode={onTileMode} />
  </>;
}
