import type { BoardPiece, Pose } from "./board-pieces.js";

interface Track {
  piece: BoardPiece;
  from: Pose;
  via?: Pose | undefined;
  to: Pose;
  hop: boolean;
  leaving: boolean;
}
const same = (a: Pose, b: Pose) =>
  a.x === b.x && a.y === b.y && a.z === b.z && a.yaw === b.yaw && a.roll === b.roll && a.size === b.size;
export class HarborMotion {
  private visible = new Map<string, BoardPiece>();
  private tracks: Track[] = [];
  private start = 0;
  private duration = 0;
  get moving() {
    return this.tracks.length > 0;
  }
  update(pieces: BoardPiece[], now: number, animate: boolean, sailToBerth = false) {
    this.sample(now);
    const next = new Map(pieces.map((p) => [p.id, p]));
    const removed = [...this.visible.values()].filter((p) => !next.has(p.id));
    const tracks: Track[] = [];
    for (const piece of pieces) {
      const old = this.visible.get(piece.id);
      if (old && same(old, piece) && old.owner === piece.owner) continue;
      let from: Pose = old ?? { ...piece, y: piece.y + 0.52, size: piece.size * 0.3 };
      if (!old && piece.kind === "worker" && piece.aboard) {
        const i = removed.findIndex(
          (p) => p.kind === "worker" && p.owner === piece.owner && p.aboard === "raider",
        );
        if (i >= 0) {
          from = removed.splice(i, 1)[0]!;
        }
      } else if (!old && piece.id === piece.kind) {
        from = { ...piece, y: piece.y, z: piece.kind === "raider" ? 1.55 : 3.22, size: piece.size * 0.9 };
      }
      tracks.push({
        piece,
        from,
        via: sailToBerth && old && !old.approach ? piece.approach : undefined,
        to: piece,
        hop: piece.kind === "worker" && !old,
        leaving: false,
      });
    }
    for (const p of removed)
      tracks.push({ piece: p, from: p, to: { ...p, size: 0 }, hop: false, leaving: true });
    this.visible = next;
    this.start = now;
    this.duration = 650;
    this.tracks = animate ? tracks : [];
    return tracks.length > 0;
  }
  sample(now: number, finish = false) {
    const t = finish ? 1 : Math.max(0, Math.min(1, (now - this.start) / (this.duration || 1)));

    for (const track of this.tracks) {
      const { piece, via, hop, leaving } = track;
      const from = via && t >= 0.48 ? via : track.from,
        to = via && t < 0.48 ? via : track.to;
      const segment = via ? (t < 0.48 ? t / 0.48 : (t - 0.48) / 0.52) : t;
      const k = segment * segment * (3 - 2 * segment);
      if (t === 1) {
        if (leaving) this.visible.delete(piece.id);
        else this.visible.set(piece.id, piece);
        continue;
      }
      const mix = (a: number, b: number) => a + (b - a) * k;
      this.visible.set(piece.id, {
        ...piece,
        x: mix(from.x, to.x),
        y: mix(from.y, to.y) + (hop ? Math.sin(t * Math.PI) * 0.4 : 0),
        z: mix(from.z, to.z),
        yaw: mix(from.yaw, to.yaw),
        roll: mix(from.roll, to.roll),
        size: mix(from.size, to.size),
      });
    }
    if (t === 1) this.tracks = [];
    return this.visible.values();
  }
}
