import { cargoTerms, type ManilaView, type Ware, type Assignment } from "@catan/protocol/manila";
export type PieceKind = Ware | "raider" | "worker" | "seized" | "boarding" | "income";
export interface Pose {
  x: number;
  y: number;
  z: number;
  yaw: number;
  roll: number;
  size: number;
}
export interface BoardPiece extends Pose {
  id: string;
  kind: PieceKind;
  owner?: string;
  approach?: Pose;
  aboard?: Ware | "raider";
}
const pose = (x: number, y: number, z: number, yaw = 0, roll = 0, size = 1): Pose => ({
  x,
  y,
  z,
  yaw,
  roll,
  size,
});
export const lane = (i: number) => (i - 1) * 1.64;
export const repairZ = 3.54;
export const stationPose = {
  portA: pose(lane(0), 0.8, -1.82),
  portB: pose(lane(1), 0.8, -1.82),
  portC: pose(lane(2), 0.8, -1.82),
  yardA: pose(lane(0) - 0.45, 0.54, repairZ),
  yardB: pose(lane(1) - 0.45, 0.54, repairZ),
  yardC: pose(lane(2) - 0.45, 0.54, repairZ),
  smallPilot: pose(-2.53, 0.56, -0.52),
  largePilot: pose(-2.53, 0.56, 0.05),
  insurance: pose(-2.53, 0.56, 1.05),
} satisfies Record<Exclude<Assignment, Ware | "pirate">, Pose>;
export function earningStation(g: ManilaView, key: string) {
  if (!key.startsWith("port") && !key.startsWith("yard")) return false;
  const threshold = "ABC".indexOf(key.slice(-1)) + 1;
  return (
    g.punts.filter((p) => p.destination === (key.startsWith("port") ? "port" : "yard")).length >= threshold
  );
}
export function boardPieces(g: ManilaView): BoardPiece[] {
  const pieces: BoardPiece[] = [];
  const targeted = g.punts.filter(
    (p) =>
      p.destination === "sea" &&
      p.position === 13 &&
      (g.phase.kind === "plunder" ||
        (g.phase.kind === "board" && p.crew.length < cargoTerms[p.ware].seats.length)),
  );
  function worker(id: string, owner: string, at: Pose, aboard?: Ware | "raider", approach?: Pose) {
    pieces.push({
      ...at,
      id,
      kind: "worker",
      owner,
      ...(approach ? { approach } : {}),
      ...(aboard ? { aboard } : {}),
    });
  }
  for (const [i, p] of g.punts.entries()) {
    const moored = p.destination === "port",
      repair = p.destination === "yard";
    const at = pose(
      lane(i) + (moored ? 0.48 : 0),
      repair ? 0.43 : 0.33,
      moored ? -2.29 : repair ? repairZ : 2.55 - p.position * 0.295,
      moored ? 0.09 : repair ? Math.PI * 0.48 : 0,
      repair ? 0.17 : 0,
      0.78,
    );
    const approach =
      p.destination === "sea" ? undefined : pose(lane(i), 0.33, 2.55 - p.position * 0.295, 0, 0, 0.78);
    pieces.push({ ...at, id: p.ware, kind: p.ware, ...(approach ? { approach } : {}) });
    if (targeted.includes(p) || p.plundered) {
      const kind = g.phase.kind === "board" && !p.plundered ? "boarding" : "seized";
      pieces.push({ ...at, y: at.y + 0.75, id: kind + "-" + p.ware, kind, aboard: p.ware });
    }
    p.crew.forEach((id, j) =>
      worker(p.ware + "-" + j, id, deckPose(at, j), p.ware, approach && deckPose(approach, j)),
    );
  }
  if (g.pirates.length) {
    const target = pieces.find((p) => p.id === targeted[0]?.ware);
    const at = target
      ? pose(target.x + 0.54, 0.33, target.z + 0.12, -0.17, 0, 0.69)
      : pose(2.36, 0.33, 0.64, Math.PI * 0.15, 0, 0.69);
    pieces.push({ ...at, id: "raider", kind: "raider" });
    g.pirates.forEach((id, i) =>
      worker(
        "pirate-" + id + "-" + g.pirates.slice(0, i).filter((p) => p === id).length,
        id,
        deckPose(at, i),
        "raider",
      ),
    );
  }
  for (const [key, owner] of Object.entries(g.posts)) {
    const at = stationPose[key as keyof typeof stationPose];
    if (earningStation(g, key)) pieces.push({ ...at, id: "income-" + key, kind: "income" });
    worker(key, owner, at);
  }
  return pieces;
}
function deckPose(ship: Pose, slot: number) {
  const dx = (slot % 2 === 0 ? -0.21 : 0.21) * ship.size,
    dz = (slot < 2 ? -0.38 : 0.18) * ship.size;
  return pose(
    ship.x + dx * Math.cos(ship.yaw) + dz * Math.sin(ship.yaw),
    ship.y + 0.32 * ship.size,
    ship.z + dz * Math.cos(ship.yaw) - dx * Math.sin(ship.yaw),
    ship.yaw,
    0,
    1,
  );
}
