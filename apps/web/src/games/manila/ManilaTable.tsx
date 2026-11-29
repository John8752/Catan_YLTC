import { ManilaGuide } from "./ManilaGuide.js";
import { type ManilaAction, type ManilaCommand, type ManilaRoomView } from "@catan/protocol/manila";
import type { WaitingProps } from "../../components/lobby/RoomLobby.js";
import type { RoomUpdates } from "../../room-updates.js";
import type { RoomCommandAck } from "@catan/protocol/platform";
import { getRoom } from "../../api.js";
import { request } from "../../http.js";
import { confirmRoomCommand } from "../../lib/command-confirmation.js";
import { randomId } from "../../lib/random-id.js";
import { Button } from "../../components/ui/button.js";
import { DisbandRoomControl } from "../../components/DisbandRoomControl.js";
import { lazy, Suspense, useLayoutEffect, useRef, type CSSProperties } from "react";
import { PhaseFeedback } from "./PhaseFeedback.js";
import { HarborSound } from "./HarborSound.js";
const Harbor = lazy(() => import("./Harbor.js").then((m) => ({ default: m.Harbor })));
import { Actions } from "./Actions.js";
import { PublicSeats } from "./PublicSeats.js";
import { VoyageAccount } from "./VoyageAccount.js";
import { phases } from "./labels.js";

type Props = WaitingProps<ManilaRoomView> & {
  snapshotEpoch: number;
  updates: RoomUpdates;
  onReturnToLobby: () => Promise<void>;
};
export function ManilaTable({
  room,
  session,
  snapshotEpoch,
  updates,
  onReturnToLobby,
  runBusy,
  setRoom,
  busy,
  error,
  connectionState,
  accountControl,
  handleLeave,
  handleDisband,
}: Props) {
  const g = room.game!;
  const finished = g.phase.kind === "finished",
    host = session.playerId === room.hostPlayerId;
  // Settled matches retain their pieces and standings after a merchant leaves the room.
  const seats = finished
    ? g.players.map(
        (p, i) =>
          room.members.find((m) => m.id === p.id) ?? {
            id: p.id,
            name: `第 ${i + 1} 席（已离房）`,
            color: "charcoal" as const,
            isHost: false,
          },
      )
    : room.members;
  const name = (id: string) => seats.find((s) => s.id === id)?.name ?? "";
  // A reopened socket can precede its authoritative seat snapshot.
  const disconnectedEpoch = useRef<number | null>(null);
  useLayoutEffect(() => {
    if (connectionState !== "live") disconnectedEpoch.current = snapshotEpoch;
  }, [connectionState, snapshotEpoch]);
  const live = connectionState === "live" && snapshotEpoch !== disconnectedEpoch.current;
  const myTurn = g.phase.kind !== "finished" && g.phase.actor === g.you.id;
  const waiting = g.phase.kind !== "finished" && !myTurn;
  const blocked = busy || !live;
  const turnLabel = !live
    ? "正在恢复连接…"
    : busy
      ? "正在提交…"
      : myTurn
        ? "轮到你了"
        : g.phase.kind !== "finished"
          ? "等待 " + name(g.phase.actor) + " 操作"
          : "";
  const boardHeight = !g.punts.length
    ? "clamp(100px,19dvh,190px)"
    : myTurn && ["place", "pilot", "board", "plunder"].includes(g.phase.kind)
      ? "clamp(140px,calc(60dvh - 232px),min(78vw,350px))"
      : "clamp(148px,34dvh,340px)";
  function send(action: ManilaAction) {
    void runBusy(async () => {
      const commandId = randomId(),
        command: ManilaCommand = { matchId: g.id, expectedRevision: g.revision, action };
      try {
        const ack = await request<RoomCommandAck>(
          `/api/rooms/${encodeURIComponent(room.id)}/manila/commands`,
          {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ seatToken: session.seatToken, commandId, command }),
          },
        );
        await confirmRoomCommand(updates, session, ack, {
          gameId: "manila",
          matchId: g.id,
          commandId,
          connected: live,
        });
      } catch (e) {
        setRoom(await getRoom(session));
        throw e;
      }
    });
  }
  return (
    <main
      style={{ "--harbor-height": boardHeight } as CSSProperties}
      className="min-h-dvh max-lg:h-dvh max-lg:min-h-[510px] bg-[#f3ecda] px-[max(.75rem,env(safe-area-inset-left),env(safe-area-inset-right))] pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] text-[#203c3c] sm:px-6"
    >
      <div className="mx-auto grid max-w-5xl grid-cols-1 gap-2 lg:gap-3 max-lg:h-full max-lg:grid-rows-[auto_minmax(0,1fr)]">
        <header className="grid min-w-0 grid-cols-[minmax(0,1fr)_max-content] items-center gap-2">
          <div className="min-w-0 max-lg:flex max-lg:items-baseline max-lg:gap-2">
            <h1 className="m-0 shrink-0 font-display text-2xl">马尼拉</h1>
            <span className="block min-w-0 truncate text-sm">
              第 {g.voyage} 航次 ·{" "}
              {g.phase.kind === "auction" ? "正在竞选港务长" : "港务长 " + name(g.master)}
            </span>
          </div>
          <div className="flex w-max items-start gap-1 whitespace-nowrap">
            <HarborSound game={g} epoch={snapshotEpoch} live={live} />
            <PublicSeats
              key={finished ? "finished" : "playing"}
              g={g}
              members={seats}
              roomId={room.id}
              viewer={g.you.id}
            >
              {accountControl}
              {host && <DisbandRoomControl room={room} busy={busy} onDisband={handleDisband} />}
              {finished && host && <Button onClick={handleLeave}>离开房间</Button>}
            </PublicSeats>
          </div>
        </header>
        <div className="grid min-w-0 grid-cols-1 items-start gap-2 lg:gap-3 max-lg:min-h-0 max-lg:grid-rows-[auto_minmax(0,1fr)] lg:grid-cols-[1.5fr_1fr]">
          <section className="min-w-0">
            <div className="relative">
              <Suspense
                fallback={
                  <div className="grid h-[var(--harbor-height)] lg:h-[clamp(220px,45dvh,450px)] place-items-center rounded-2xl bg-[#193f45] text-[#fff3d3]">
                    正在布置港湾…
                  </div>
                }
              >
                <Harbor game={g} members={seats} epoch={snapshotEpoch} live={live} />
              </Suspense>
            </div>
          </section>
          <section
            data-reading={!myTurn || undefined}
            aria-label="航次操作"
            className="flex min-h-0 min-w-0 flex-col gap-2 rounded-2xl border border-[#d5c7ac] bg-[#fffbee] p-3 max-lg:h-full data-[reading]:overflow-y-auto lg:p-4"
          >
            <div className="flex shrink-0 items-center justify-between gap-2">
              <div className="min-w-0">
                <h2 className="m-0 text-lg leading-tight">{phases[g.phase.kind]}</h2>
                {!finished && (
                  <p
                    role="status"
                    title={turnLabel}
                    className={
                      myTurn
                        ? "truncate text-sm font-semibold text-[#215f4d]"
                        : "truncate text-sm text-[#53645c]"
                    }
                  >
                    {turnLabel}
                  </p>
                )}
              </div>
              <div className="ml-auto flex items-center gap-1">
                <ManilaGuide phase={g.phase.kind} turn={turnLabel} />
                <VoyageAccount
                  key={finished ? "finished" : "playing"}
                  g={g}
                  name={name}
                  disabled={blocked}
                  send={send}
                  error={error}
                />
              </div>
            </div>
            <PhaseFeedback game={g} members={seats} epoch={snapshotEpoch} live={live} />
            {error && <p role="alert">{error}</p>}
            {g.phase.kind !== "finished" ? (
              myTurn ? (
                <fieldset className="min-h-0 min-w-0 max-lg:flex-1" disabled={blocked}>
                  <Actions
                    key={[
                      g.id,
                      g.voyage,
                      g.phase.kind,
                      g.phase.actor,
                      g.rolls,
                      g.phase.kind === "place" || g.phase.kind === "board" ? g.phase.remaining.length : "",
                      g.phase.kind === "pilot" ? g.phase.size : "",
                    ].join(":")}
                    g={g}
                    send={send}
                  />
                </fieldset>
              ) : (
                waiting && (
                  <p className="text-sm text-[#4d625b]">
                    {waitingHint(g.phase.kind, g.withdrawn.includes(g.you.id))}
                  </p>
                )
              )
            ) : (
              <>
                <p>
                  {g.players
                    .filter((p) => p.wealth === Math.max(...g.players.map((q) => q.wealth ?? 0)))
                    .map((p) => name(p.id))
                    .join("、")}{" "}
                  获胜
                </p>

                {host ? (
                  <Button className="min-h-11" disabled={blocked} onClick={onReturnToLobby}>
                    返回准备室
                  </Button>
                ) : (
                  <p>等待房主返回准备室。也可以离开本局。</p>
                )}
                {!host && (
                  <Button variant="outline" className="min-h-11" onClick={handleLeave}>
                    离开房间
                  </Button>
                )}
              </>
            )}
          </section>
        </div>
      </div>
    </main>
  );
}

function waitingHint(
  kind: Exclude<NonNullable<ManilaRoomView["game"]>["phase"]["kind"], "finished">,
  withdrawn: boolean,
) {
  switch (kind) {
    case "auction":
      return "可以打开个人账本，查看手里的股票和可抵押股数。";
    case "outfit":
      return "港务长正在选货和安排起点。启航后开始派工。";
    case "place":
      return withdrawn
        ? "你已停止本航次派工，已占岗位继续有效。"
        : "可先查看船位和岗位，轮到你时选择伙计去向。";
    case "roll":
      return "观察三枚航行骰及对应货船的位置。";
    case "pilot":
      return "领航员正在调整末掷前的船位。";
    case "board":
      return "海盗正在选择登上货船或留船。";
    case "plunder":
      return "海盗船长正在逐艘决定入港或进厂。";
    case "settle":
      return "等待港务长分配收益。入港货物将在结算时涨价。";
  }
}
