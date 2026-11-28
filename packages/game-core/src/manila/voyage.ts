import { beginPlacement, prepareRoll } from "./navigation.js";
import { creditLimit, newAuction, pay } from "./opening.js";
import { merchant, requireRule } from "./types.js";
import type { ManilaState, ShorePost, Ware } from "./types.js";
import { cargoTerms, shoreTerms } from "./terms.js";
export { cargoTerms, shoreTerms } from "./terms.js";
export type Assignment = Ware | ShorePost | "pirate";
export function placementOptions(s: ManilaState, id: string) {
  if (s.phase.kind !== "place" || s.phase.actor !== id) return [];
  const spots: { target: Assignment; cost: number }[] = [];
  for (const p of s.punts) {
    const cost = cargoTerms[p.ware].seats[p.crew.length];
    if (p.destination === "sea" && cost !== undefined) spots.push({ target: p.ware, cost });
  }
  for (const target of Object.keys(shoreTerms) as ShorePost[]) {
    if (!s.posts[target]) spots.push({ target, cost: shoreTerms[target].cost });
  }
  if (s.pirates.length < 2) spots.push({ target: "pirate", cost: 5 });
  const p = merchant(s, id);
  const paying = spots.filter((o) => o.target !== "insurance");
  if (p.loans === p.shares.length && paying.every((o) => o.cost > p.cash)) {
    return paying.map((o) => ({ ...o, cost: p.cash }));
  }
  return spots.filter((o) => o.cost <= creditLimit(p));
}
export function place(s: ManilaState, id: string, target: Assignment | null) {
  const phase = s.phase;
  requireRule(phase.kind === "place" && phase.actor === id, "请等待自己的派工回合");
  if (target === null) s.withdrawn.push(id);
  else {
    const option = placementOptions(s, id).find((o) => o.target === target);
    requireRule(option, "当前不能派往该处");
    const p = merchant(s, id);
    pay(p, option.cost);
    const punt = s.punts.find((p) => p.ware === target);
    if (punt) punt.crew.push(id);
    else if (target === "pirate") s.pirates.push(id);
    else {
      s.posts[target as ShorePost] = id;
      if (target === "insurance") p.cash += shoreTerms.insurance.income;
    }
  }
  const [actor, ...remaining] = phase.remaining;
  if (actor) s.phase = { kind: "place", actor, remaining };
  else {
    s.placements++;
    if (s.players.length === 3 && s.placements === 1) beginPlacement(s);
    else prepareRoll(s);
  }
}
const market = [0, 5, 10, 20, 30];
export function settle(s: ManilaState) {
  requireRule(s.phase.kind === "settle", "航行尚未结束");
  const before = s.players.map((p) => ({ cash: p.cash, loans: p.loans }));
  for (const p of s.punts) {
    const recipients = p.plundered ? s.pirates : p.destination === "port" ? p.crew : [];
    for (const id of recipients) merchant(s, id).cash += cargoTerms[p.ware].income / recipients.length;
    if (p.destination === "port") s.prices[p.ware] = market[market.indexOf(s.prices[p.ware]) + 1]!;
  }
  const arrived = s.punts.filter((p) => p.destination === "port").length;
  let repairs = 0;
  for (const kind of ["port", "yard"] as const) {
    const count = kind === "port" ? arrived : s.punts.length - arrived;
    for (const letter of (["A", "B", "C"] as const).slice(0, count)) {
      const key = `${kind}${letter}` as const;
      const owner = s.posts[key];
      const income = shoreTerms[key].income;
      if (owner) merchant(s, owner).cash += income;
      if (kind === "yard") repairs += income;
    }
  }
  if (s.posts.insurance) {
    const p = merchant(s, s.posts.insurance);
    pay(p, Math.min(creditLimit(p), repairs));
  }
  s.lastVoyage = {
    number: s.voyage,
    cargo: s.punts.map((p) => {
      requireRule(p.destination !== "sea", "船只尚未靠岸");
      return { ware: p.ware, destination: p.destination, plundered: p.plundered };
    }),
    proceeds: s.players.map((p, i) => ({
      id: p.id,
      cashChange: p.cash - before[i]!.cash,
      newLoans: p.loans - before[i]!.loans,
    })),
  };
  if (Object.values(s.prices).includes(30)) s.phase = { kind: "finished" };
  else {
    s.voyage++;
    s.rolls = s.placements = 0;
    s.posts = {};
    s.pirates = [];
    s.punts = [];
    s.dice = [];
    s.withdrawn = [];
    s.phase = newAuction(s.master);
  }
}
