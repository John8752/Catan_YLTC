import { cargoTerms } from "./terms.js";
import type { PlayerId } from "../primitives/index.js";
import { clockwise, requireRule } from "./types.js";
import type { ManilaState, Punt, Ware } from "./types.js";

export function prepareRoll(s: ManilaState) {
  if (s.rolls === 2 && s.posts.smallPilot) s.phase = { kind: "pilot", actor: s.posts.smallPilot, size: 1 };
  else if (s.rolls === 2 && s.posts.largePilot)
    s.phase = { kind: "pilot", actor: s.posts.largePilot, size: 2 };
  else s.phase = { kind: "roll", actor: s.master };
}
export function beginPlacement(s: ManilaState) {
  const [actor, ...remaining] = clockwise(s, s.master).filter((id) => !s.withdrawn.includes(id));
  if (actor) s.phase = { kind: "place", actor, remaining };
  else prepareRoll(s);
}
function move(p: Punt, steps: number) {
  p.position = Math.min(14, p.position + steps);
  if (p.position === 14) p.destination = "port";
}
export type PilotMove = { ware: Ware; steps: number };
export function pilot(s: ManilaState, id: PlayerId, moves: readonly PilotMove[]) {
  const phase = s.phase;
  requireRule(phase.kind === "pilot" && phase.actor === id, "尚未轮到领航");
  requireRule(
    new Set(moves.map((m) => m.ware)).size === moves.length &&
      moves.reduce((n, m) => n + Math.abs(m.steps), 0) <= phase.size,
    "超出领航距离",
  );
  for (const m of moves) {
    const p = s.punts.find((p) => p.ware === m.ware);
    requireRule(
      p?.destination === "sea" && Number.isInteger(m.steps) && m.steps !== 0 && p.position + m.steps >= 0,
      "领航目标无效",
    );
  }
  for (const m of moves) move(s.punts.find((p) => p.ware === m.ware)!, m.steps);
  s.phase =
    phase.size === 1 && s.posts.largePilot
      ? { kind: "pilot", actor: s.posts.largePilot, size: 2 }
      : { kind: "roll", actor: s.master };
}
function isBoardable(p: Punt) {
  return p.destination === "sea" && p.position === 13 && p.crew.length < cargoTerms[p.ware].seats.length;
}
function offerBoarding(s: ManilaState, queue: PlayerId[]) {
  const [actor, ...remaining] = queue;
  if (actor && s.punts.some(isBoardable)) s.phase = { kind: "board", actor, remaining };
  else beginPlacement(s);
}
export function board(s: ManilaState, id: PlayerId, ware: Ware | null) {
  const phase = s.phase;
  requireRule(phase.kind === "board" && phase.actor === id, "尚未轮到登船");
  if (ware !== null) {
    const p = s.punts.find((p) => p.ware === ware);
    requireRule(p && isBoardable(p), "船上无可用空位");
    s.pirates.splice(s.pirates.indexOf(id), 1);
    p.crew.push(id);
  }
  offerBoarding(s, phase.remaining);
}
function finishNavigation(s: ManilaState) {
  const captain = s.pirates[0];
  for (const p of s.punts.filter((p) => p.destination === "sea")) {
    if (p.position !== 13) p.destination = "yard";
    else if (!captain) p.destination = "port";
  }
  s.phase =
    captain && s.punts.some((p) => p.destination === "sea")
      ? { kind: "plunder", actor: captain }
      : { kind: "settle", actor: s.master };
}
export function routePrize(s: ManilaState, id: PlayerId, ware: Ware, destination: "port" | "yard") {
  requireRule(s.phase.kind === "plunder" && s.phase.actor === id, "仅海盗船长可以分配战利品");
  const p = s.punts.find((p) => p.ware === ware);
  requireRule(
    p?.destination === "sea" && p.position === 13 && ["port", "yard"].includes(destination),
    "无效的劫船目标",
  );
  p.plundered = true;
  p.crew = [];
  p.destination = destination;
  finishNavigation(s);
}
/** Three die faces in launch order are explicit server inputs. */
export function resolveDice(s: ManilaState, faces: readonly number[]) {
  requireRule(
    s.phase.kind === "roll" &&
      faces.length === 3 &&
      faces.every((n) => Number.isInteger(n) && n >= 1 && n <= 6),
    "无效的航行骰",
  );
  s.rolls++;
  s.dice = [...faces];
  s.punts.forEach((p, i) => {
    if (p.destination === "sea") move(p, faces[i]!);
  });
  if (s.rolls === 3) finishNavigation(s);
  else if (s.rolls === 2) offerBoarding(s, [...s.pirates]);
  else beginPlacement(s);
}
