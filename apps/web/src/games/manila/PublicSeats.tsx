import type { ReactNode } from "react";
import { Users } from "lucide-react";
import type { ManilaView } from "@catan/protocol/manila";
import type { LobbyMemberView } from "@catan/protocol/platform";
import { PLAYER_SVG_COLORS } from "../../lib/player-palette.js";
import { Button } from "../../components/ui/button.js";
import {
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogTitle,
  DialogDescription,
  DialogClose,
} from "../../components/ui/dialog.js";
import { labels } from "./labels.js";

type PublicView = Pick<
  ManilaView,
  "players" | "phase" | "punts" | "posts" | "pirates" | "withdrawn" | "master"
>;
export function PublicSeats({
  g,
  members,
  roomId,
  viewer,
  children,
}: {
  g: PublicView;
  members: readonly LobbyMemberView[];
  roomId: string;
  viewer: string;
  children: ReactNode;
}) {
  const p = g.phase;
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="ghost" className="min-h-11 px-2" aria-label="查看同桌公开状态">
          <Users />
          同桌 · {members.length}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[85dvh] gap-3 overflow-y-auto bg-[#fffbee]">
        <DialogTitle>同桌公开状态</DialogTitle>
        <DialogDescription>
          房间 {roomId}
          {p.kind === "auction" ? " · 最高叫价 " + p.highest + " 比索" : ""}
        </DialogDescription>
        <ol className="grid gap-2" aria-label="各座位公开状态">
          {members.map((m, i) => {
            const player = g.players.find((s) => s.id === m.id);
            const roles: string[] = [];
            for (const punt of g.punts) {
              const count = punt.crew.filter((id) => id === m.id).length;
              if (count) roles.push(labels[punt.ware] + "船 ×" + count);
            }
            for (const [post, id] of Object.entries(g.posts))
              if (id === m.id) roles.push(labels[post as keyof typeof g.posts]);
            g.pirates.forEach((id, index) => {
              if (id === m.id) roles.push(index === 0 ? "海盗船长" : "第二海盗");
            });
            const status = [
              p.kind !== "finished" && p.actor === m.id ? "行动中" : null,
              p.kind === "auction"
                ? p.leader === m.id
                  ? "竞价领先"
                  : p.passed.includes(m.id)
                    ? "已退出竞价"
                    : null
                : m.id === g.master
                  ? "港务长"
                  : null,
              p.kind !== "auction" && g.withdrawn.includes(m.id) ? "已停止派工" : null,
            ]
              .filter(Boolean)
              .join(" · ");
            return (
              <li key={m.id} data-public-seat={m.id} className="rounded-lg border border-[#d9cfb9] p-2">
                <div className="flex items-start gap-2">
                  <span
                    className="shrink-0 rounded-full border-2 px-1.5 text-xs"
                    style={{ borderColor: PLAYER_SVG_COLORS[m.color] }}
                  >
                    {i + 1}
                  </span>
                  <strong className="min-w-0 flex-1 break-words text-sm">
                    {m.name}
                    {viewer === m.id ? "（你）" : ""}
                  </strong>
                  <span className="shrink-0 text-sm">持股 {player?.shareCount} 股</span>
                </div>
                {status && <p className="mt-1 text-xs font-semibold text-[#245e4d]">{status}</p>}
                {roles.length > 0 && (
                  <div className="mt-1 flex flex-wrap gap-1">
                    {roles.map((role, j) => (
                      <span key={j} className="rounded bg-[#eee7d4] px-1.5 py-0.5 text-xs">
                        {role}
                      </span>
                    ))}
                  </div>
                )}
                {player?.wealth != null && <p className="mt-1 text-sm">最终财富 {player.wealth} 比索</p>}
              </li>
            );
          })}
        </ol>
        <details>
          <summary className="cursor-pointer py-2 text-sm">房间管理</summary>
          <div className="grid gap-2">{children}</div>
        </details>
        <DialogClose asChild>
          <Button variant="outline" className="min-h-11">
            {p.kind !== "finished" && p.actor === viewer ? "轮到你了 · 返回棋盘" : "返回棋盘"}
          </Button>
        </DialogClose>
      </DialogContent>
    </Dialog>
  );
}
