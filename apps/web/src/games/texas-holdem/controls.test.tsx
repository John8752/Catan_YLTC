// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { createPoker, DEFAULT_POKER_SETTINGS, freshDeck } from "@catan/game-core/texas-holdem";
import { projectPoker, type PokerRoomView } from "@catan/protocol/texas-holdem";
import { PlayingCard } from "./PlayingCard.js";
import { PokerTurnControls } from "./PokerTurnControls.js";
import { PokerActions } from "./PokerActions.js";
import { PokerLobby } from "./PokerLobby.js";
afterEach(cleanup);
it("gives every card a distinct accessible rank and suit, independently of colour", () => {
  render(<>{freshDeck().map((c) => <PlayingCard key={c} card={c} />)}<PlayingCard card={null} /></>);
  const cards = screen.getAllByRole("img");
  expect(cards).toHaveLength(53); expect(new Set(cards.map((c) => c.getAttribute("aria-label"))).size).toBe(53);
  for (const suit of ["黑桃", "红桃", "方块", "梅花"]) {
    expect(screen.getByRole("img", { name: `${suit} 10` }).textContent).toContain("10");
    expect(screen.getByRole("img", { name: `${suit} A` }).querySelector("svg")).toBeTruthy();
  }
  expect(screen.getByRole("img", { name: "未公开的底牌" }).textContent).toBe("");
});
it("uses the same upper-left rank and lower-right suit for all 52 faces at every size", () => {
  for (const size of ["small", "normal", "large", "table"] as const) {
    const view = render(<>{freshDeck().map((card) => <PlayingCard key={card} card={card} size={size} />)}</>);
    for (const face of view.getAllByRole("img")) {
      expect(face.querySelectorAll("text")).toHaveLength(1);
      expect(face.querySelectorAll("path")).toHaveLength(1);
      const rank = face.querySelector("text")!;
      expect([rank.getAttribute("x"), rank.getAttribute("y"), rank.getAttribute("font-size")]).toEqual(["5", "36", "42"]);
      const suit = face.querySelector("svg svg")!;
      expect(["x", "y", "width", "height"].map((key) => suit.getAttribute(key))).toEqual(["24", "48", "31", "31"]);
    }
    view.unmount();
  }
});
it("uses projected legality and sends a total raise amount", () => {
  const s = createPoker("m", ["a", "b"].map((id) => ({ id, name: id })), DEFAULT_POKER_SETTINGS, freshDeck()), action = vi.fn();
  const game = projectPoker(s, "a"), v = render(<PokerActions game={game} busy={false} onAction={action} />);
  expect(screen.queryByRole("button", { name: "过牌" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "加注" }));
  fireEvent.click(screen.getAllByRole("button", { name: /一个底池/ }).at(-1)!);
  expect((screen.getByLabelText("加注总额") as HTMLInputElement).value).toBe("60");
  fireEvent.change(screen.getByLabelText("加注总额"), { target: { value: "80" } });
  fireEvent.click(screen.getByRole("button", { name: "确认加注" })); expect(action).toHaveBeenCalledWith({ type: "raise", to: 80 });
  v.rerender(<PokerActions game={{ ...game, revision: 2, legal: { ...game.legal, minRaiseTo: null, allIn: false } }} busy={false} onAction={action} />);
  expect(screen.queryByRole("button", { name: "确认加注" })).toBeNull();
  expect((screen.getByRole("button", { name: "全下" }) as HTMLButtonElement).disabled).toBe(true);
});
it("changes modes explicitly and requires saving before starting", () => {
  const room: PokerRoomView = { id: "ROOM", gameId: "texas-holdem", matchId: null, hostPlayerId: "a", revision: 1, members: [{ id: "a", name: "甲", color: "pine", isHost: true }, { id: "b", name: "乙", color: "ocean", isHost: false }], settings: DEFAULT_POKER_SETTINGS, game: null };
  const settings = vi.fn(), start = vi.fn();
  render(<PokerLobby room={room} host busy={false} onSettings={settings} onStart={start} onShuffle={vi.fn()} />);
  fireEvent.click(screen.getByRole("radio", { name: /锦标赛/ }));
  expect(screen.getByLabelText("每几手升盲")).toBeTruthy(); expect(screen.queryByLabelText("约定手数")).toBeNull();
  expect((screen.getByRole("button", { name: "请先保存设置" }) as HTMLButtonElement).disabled).toBe(true);
  fireEvent.click(screen.getByRole("button", { name: "保存设置" })); expect(settings).toHaveBeenCalledWith({ ...DEFAULT_POKER_SETTINGS, mode: "tournament" }); expect(start).not.toHaveBeenCalled();
});
it("previews quick raises before submitting and rejects fractional amounts", () => {
  const s = createPoker("m", ["a", "b"].map((id) => ({ id, name: id })), DEFAULT_POKER_SETTINGS, freshDeck());
  const action = vi.fn(), game = projectPoker(s, "a");
  render(<PokerActions game={game} busy={false} onAction={action} />);
  fireEvent.click(screen.getByRole("button", { name: /0\.3 倍底池/ }));
  expect(action).not.toHaveBeenCalled();
  expect((screen.getByLabelText("加注总额") as HTMLInputElement).value).toBe("40");
  fireEvent.change(screen.getByLabelText("加注总额"), { target: { value: "60.5" } });
  expect((screen.getByRole("button", { name: "确认加注" }) as HTMLButtonElement).disabled).toBe(true);
  fireEvent.change(screen.getByLabelText("加注总额"), { target: { value: "" } });
  expect((screen.getByRole("button", { name: "确认加注" }) as HTMLButtonElement).disabled).toBe(true);
});
it("consumes a preselected free check once and never substitutes a call", async () => {
  const s = createPoker("m", ["a", "b", "c"].map((id) => ({ id, name: id })), DEFAULT_POKER_SETTINGS, freshDeck());
  const waiting = projectPoker(s, "b"), action = vi.fn().mockResolvedValue(undefined);
  const v = render(<PokerTurnControls key="street" game={waiting} busy={false} connected onAction={action} />);
  fireEvent.click(screen.getByRole("button", { name: "自动过牌" }));
  const acting = { ...waiting, revision: 2, phase: { kind: "betting" as const, street: "preflop" as const, actorId: "b" }, legal: { ...waiting.legal, check: true, fold: true } };
  v.rerender(<PokerTurnControls key="street" game={acting} busy={false} connected onAction={action} />);
  expect(action).toHaveBeenCalledExactlyOnceWith({ type: "check" });
  v.rerender(<PokerTurnControls key="street" game={{ ...acting, revision: 3 }} busy={false} connected onAction={action} />);
  expect(action).toHaveBeenCalledTimes(1);
  v.rerender(<PokerTurnControls key="next" game={waiting} busy={false} connected onAction={action} />);
  fireEvent.click(screen.getByRole("button", { name: "自动过牌" }));
  v.rerender(<PokerTurnControls key="next" game={{ ...acting, legal: { ...acting.legal, check: false, call: 10 } }} busy={false} connected onAction={action} />);
  expect(action).toHaveBeenCalledTimes(1);
});
it("cancels preselection on a changed hand/street/connection epoch and allows toggling it off", () => {
  const s = createPoker("m", ["a", "b", "c"].map((id) => ({ id, name: id })), DEFAULT_POKER_SETTINGS, freshDeck());
  const waiting = projectPoker(s, "b"), action = vi.fn().mockResolvedValue(undefined);
  const v = render(<PokerTurnControls key="old" game={waiting} busy={false} connected onAction={action} />);
  const choose = () => fireEvent.click(screen.getByRole("button", { name: "过牌/弃牌" }));
  choose(); choose();
  expect(screen.getByRole("button", { name: "过牌/弃牌" }).getAttribute("aria-pressed")).toBe("false");
  choose();
  v.rerender(<PokerTurnControls key="new" game={waiting} busy={false} connected onAction={action} />);
  expect(screen.getByRole("button", { name: "过牌/弃牌" }).getAttribute("aria-pressed")).toBe("false");
  choose();
  v.rerender(<PokerTurnControls key="new" game={waiting} busy={false} connected={false} onAction={action} />);
  expect(screen.getByRole("button", { name: "过牌/弃牌" }).getAttribute("aria-pressed")).toBe("false");
  expect(action).not.toHaveBeenCalled();
});
it("check-or-fold folds once when facing a bet and does not retry a failed command", async () => {
  const s = createPoker("m", ["a", "b", "c"].map((id) => ({ id, name: id })), DEFAULT_POKER_SETTINGS, freshDeck());
  const waiting = projectPoker(s, "b"), action = vi.fn().mockRejectedValue(Error("stale"));
  const v = render(<PokerTurnControls key="street" game={waiting} busy={false} connected onAction={action} />);
  fireEvent.click(screen.getByRole("button", { name: "过牌/弃牌" }));
  const acting = { ...waiting, phase: { kind: "betting" as const, street: "preflop" as const, actorId: "b" }, legal: { ...waiting.legal, check: false, fold: true, call: 50 } };
  v.rerender(<PokerTurnControls key="street" game={acting} busy={false} connected onAction={action} />);
  expect(action).toHaveBeenCalledExactlyOnceWith({ type: "fold" });
  await Promise.resolve();
  v.rerender(<PokerTurnControls key="street" game={{ ...acting, revision: 5 }} busy={false} connected onAction={action} />);
  expect(action).toHaveBeenCalledTimes(1);
});
