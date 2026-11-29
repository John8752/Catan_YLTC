// @vitest-environment jsdom
import { act, render } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { createPoker, DEFAULT_POKER_SETTINGS, freshDeck } from "@catan/game-core/texas-holdem";
import { projectPoker, type PokerRoomView } from "@catan/protocol/texas-holdem";
import { RoomUpdates } from "../../room-updates.js";
import { PokerTable } from "./PokerTable.js";
import { betPosition, pokerSeatPositions } from "./seat-layout.js";
vi.mock("./seat-layout.js", { spy: true });

it("ticks the active deadline without recomputing a seat or the playfield layout", () => {
  vi.useFakeTimers();
  vi.stubGlobal("ResizeObserver", class { observe() {} disconnect() {} });
  const members = [{ id: "a", name: "甲", color: "terracotta", isHost: true }, { id: "b", name: "乙", color: "ocean", isHost: false }] as const;
  const state = createPoker("m", members, DEFAULT_POKER_SETTINGS, freshDeck());
  const room: PokerRoomView = { id: "R", gameId: "texas-holdem", matchId: "m", revision: 3, members,
    settings: DEFAULT_POKER_SETTINGS, hostPlayerId: "a", game: projectPoker(state, "a", { serverNow: 1000, deadlineAt: 31000, durationMs: 30000 }) };
  const session = { roomId: "R", playerId: "a", seatToken: "token" };
  const table = render(<PokerTable updates={new RoomUpdates(session, vi.fn())} room={room} session={session}
    connectionState="live" snapshotEpoch={0} busy={false} error={null} accountControl={null} setRoom={vi.fn()} runBusy={vi.fn()}
    handleStart={vi.fn()} handleLeave={vi.fn()} handleDisband={vi.fn()} onReturnToLobby={vi.fn()}/>);
  try {
    expect(table.getByLabelText("剩余行动时间").textContent).toContain("30 秒");
    vi.mocked(pokerSeatPositions).mockClear(); vi.mocked(betPosition).mockClear();
    act(() => vi.advanceTimersByTime(3000));
    expect(table.getByLabelText("剩余行动时间").textContent).toContain("27 秒");
    expect(pokerSeatPositions).not.toHaveBeenCalled(); expect(betPosition).not.toHaveBeenCalled();
  } finally { table.unmount(); vi.unstubAllGlobals(); vi.useRealTimers(); }
});
