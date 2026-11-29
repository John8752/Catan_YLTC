import { copyState } from "./types.js";
import { clockwise, manilaPlayerLimits, merchant, requireRule, wares } from "./types.js";
import type { Course, ManilaPhase, ManilaState, Merchant, Ware } from "./types.js";
import type { PlayerId } from "../primitives/index.js";

export function newAuction(master: PlayerId): ManilaPhase {
  return { kind: "auction", actor: master, highest: 0, leader: null, passed: [] };
}
export function createManila(
  ids: PlayerId[],
  deck: readonly Ware[],
  first: PlayerId,
  matchId: string,
): ManilaState {
  requireRule(
    ids.length >= manilaPlayerLimits.min &&
      ids.length <= manilaPlayerLimits.max &&
      new Set(ids).size === ids.length &&
      ids.includes(first),
    "座位配置无效",
  );
  requireRule(
    deck.length === 12 && wares.every((w) => deck.filter((card) => card === w).length === 3),
    "初始股票池无效",
  );
  const supply = { jade: 5, silk: 5, ginseng: 5, nutmeg: 5 };
  const players = ids.map((id, i) => {
    const shares = deck.slice(i * 2, i * 2 + 2);
    for (const w of shares) supply[w]--;
    return { id, cash: 30, loans: 0, shares };
  });
  return {
    id: matchId,
    revision: 0,
    decisionRevision: 0,
    lastEvent: null,
    players,
    supply,
    prices: { jade: 0, silk: 0, ginseng: 0, nutmeg: 0 },
    master: first,
    phase: newAuction(first),
    lastVoyage: null,
    voyage: 1,
    rolls: 0,
    placements: 0,
    punts: [],
    withdrawn: [],
    posts: {},
    pirates: [],
    dice: [],
  };
}
export function fortune(s: ManilaState, p: Merchant) {
  return p.cash - p.loans * 15 + p.shares.reduce((n, w) => n + s.prices[w], 0);
}
export function creditLimit(p: Merchant) {
  return p.cash + (p.shares.length - p.loans) * 12;
}
/** Pay from cash, raising only the minimum mandatory credit. Called on a draft. */
export function pay(p: Merchant, cost: number) {
  requireRule(Number.isSafeInteger(cost) && cost >= 0 && cost <= creditLimit(p), "可用资金不足");
  const loans = Math.max(0, Math.ceil((cost - p.cash) / 12));
  p.loans += loans;
  p.cash += loans * 12 - cost;
}
export function adjustCredit(state: ManilaState, id: PlayerId, action: "borrow" | "repay") {
  requireRule(state.phase.kind !== "finished", "航运已经结束");
  const s = copyState(state);
  const p = merchant(s, id);
  if (action === "borrow") {
    requireRule(p.loans < p.shares.length, "没有可抵押的股票");
    p.cash += 12;
    p.loans++;
  } else {
    requireRule(action === "repay" && p.loans > 0 && p.cash >= 15, "无法赎回股票");
    // Keep outstanding bids payable even if the player redeems between turns.
    requireRule(
      s.phase.kind !== "auction" || s.phase.leader !== id || creditLimit(p) - 3 >= s.phase.highest,
      "资金已用于竞价",
    );
    p.cash -= 15;
    p.loans--;
  }
  return s;
}
export function bid(state: ManilaState, id: PlayerId, amount: number | null) {
  const s = copyState(state);
  const phase = s.phase;
  requireRule(phase.kind === "auction" && phase.actor === id, "当前不能竞价");
  if (amount === null) phase.passed.push(id);
  else {
    requireRule(
      Number.isSafeInteger(amount) && amount > phase.highest && amount <= creditLimit(merchant(s, id)),
      "叫价无效",
    );
    phase.highest = amount;
    phase.leader = id;
  }
  const next = clockwise(s, id)
    .slice(1)
    .find((seat) => seat !== phase.leader && !phase.passed.includes(seat));
  if (next) phase.actor = next;
  else {
    s.master = phase.leader ?? s.master;
    pay(merchant(s, s.master), phase.highest);
    s.phase = { kind: "outfit", actor: s.master };
  }
  return s;
}
export function launch(state: ManilaState, id: PlayerId, purchase: Ware | null, courses: readonly Course[]) {
  requireRule(state.phase.kind === "outfit" && state.phase.actor === id, "仅港务长可以备航");
  requireRule(
    courses.length === 3 &&
      new Set(courses.map((c) => c.ware)).size === 3 &&
      courses.every(
        (c) => wares.includes(c.ware) && Number.isInteger(c.position) && c.position >= 0 && c.position <= 5,
      ) &&
      courses.reduce((n, c) => n + c.position, 0) === 9,
    "三艘船的起点须各为 0 至 5，合计 9",
  );
  const s = copyState(state);
  if (purchase !== null) {
    requireRule(wares.includes(purchase) && s.supply[purchase] > 0, "该股票已售完");
    const p = merchant(s, id);
    pay(p, Math.max(5, s.prices[purchase]));
    s.supply[purchase]--;
    p.shares.push(purchase);
  }
  s.punts = courses.map(({ ware, position }) => ({
    ware,
    position,
    crew: [],
    destination: "sea",
    plundered: false,
  }));
  s.phase = { kind: "place", actor: id, remaining: clockwise(s, id).slice(1) };
  return s;
}
