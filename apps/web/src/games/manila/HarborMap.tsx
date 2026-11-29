import { useLayoutEffect, useMemo, useRef } from "react";
import type { ManilaView } from "@catan/protocol/manila";
import { boardPieces, type Pose, stationPose } from "./board-pieces.js";
import { paint } from "./harbor-model.js";
import { labels } from "./labels.js";

const transform = (p: Pose) => `translate(${p.x}px,${p.z}px) rotate(${-p.yaw}rad)`;
export function HarborMap({
  game,
  colors,
  epoch,
  live,
}: {
  game: ManilaView;
  colors: Map<string, string>;
  epoch: number;
  live: boolean;
}) {
  const pieces = useMemo(() => boardPieces(game), [game.id, game.punts, game.pirates, game.posts, game.phase.kind]),
    svg = useRef<SVGSVGElement>(null);
  const previous = useRef<{ game: ManilaView; epoch: number; live: boolean; pieces: typeof pieces } | null>(
    null,
  );
  useLayoutEffect(() => {
    const prior = previous.current;
    previous.current = { game, epoch, live, pieces };
    if (prior?.pieces === pieces && prior.epoch === epoch && prior.live === live) return;
    const continuous =
      prior &&
      prior.live &&
      live &&
      prior.epoch === epoch &&
      prior.game.id === game.id &&
      prior.game.revision + 1 === game.revision;
    const animate = continuous && !document.hidden && !matchMedia("(prefers-reduced-motion: reduce)").matches;
    const old = new Map(prior?.pieces.map((p) => [p.id, p]));
    const present = new Set(pieces.map((p) => p.id));
    for (const el of svg.current!.querySelectorAll<SVGGElement>("[data-piece]")) {
      const key = el.dataset.piece!,
        piece = pieces.find((p) => p.id === key)!;
      const priorPiece =
        old.get(key) ??
        (piece.kind === "worker"
          ? prior?.pieces.find((p) => p.aboard === "raider" && p.owner === piece.owner && !present.has(p.id))
          : undefined);
      const dest = transform(piece);
      if (animate && priorPiece && transform(priorPiece) === dest) continue;
      const running = el.getAnimations();
      const from = running.length
        ? getComputedStyle(el).transform
        : priorPiece
          ? transform(priorPiece)
          : dest;
      running.forEach((a) => a.cancel());
      if (animate) {
        const frames: Keyframe[] = [{ transform: from, opacity: priorPiece ? 1 : 0.2 }];
        if (
          priorPiece &&
          !priorPiece.approach &&
          piece.approach &&
          ["roll", "roll-arrival", "arrival"].includes(game.lastEvent ?? "")
        )
          frames.push({ transform: transform(piece.approach), offset: 0.48 });
        frames.push({ transform: dest, opacity: 1 });
        el.animate(frames, { duration: 650, easing: "ease-in-out" });
      }
    }
  });
  return (
    <svg
      ref={svg}
      viewBox="-3 -4.3 6 8.6"
      className="mx-auto h-[var(--harbor-height)] lg:h-[clamp(220px,45dvh,450px)] w-full"
      role="img"
      aria-label="航道俯视图"
    >
      <rect x="-2.85" y="-4" width="5.7" height="8" rx=".15" fill="#376f76" />
      {[-1.64, 0, 1.64].map((x, i) => (
        <g key={x}>
          <path d={`M${x} -2.9 V3.3`} stroke="#84aba6" strokeWidth=".025" strokeDasharray=".12 .11" />
          <rect x={x - 0.28} y="-3.5" width=".55" height="1.65" fill="#b29366" />
          <rect x={x - 0.65} y="3.2" width="1.3" height=".65" fill="#977750" />
          <text x={x} y="-3.15" textAnchor="middle" fontSize=".27" fill="#252e2a">
            {"ABC"[i]}
          </text>
          <text x={x} y="3.83" textAnchor="middle" fontSize=".25" fill="#fff0d3">
            {"ABC"[i]}
          </text>
        </g>
      ))}
      <path d="M-2.68 -1.285H2.7" stroke="#ffcd82" strokeWidth=".035" strokeDasharray=".13 .09" />
      <path d="M-2.53 -.78 V1.3" stroke="#b28c63" strokeWidth=".41" />
      {[stationPose.smallPilot, stationPose.largePilot, stationPose.insurance].map((p, i) => (
        <circle key={i} cx={p.x} cy={p.z} r={0.08 + i * 0.025} fill={i === 2 ? "#d57650" : "#f1cd80"} />
      ))}
      {pieces.map((p) => (
        <g key={p.id} data-piece={p.id} style={{ transform: transform(p) }}>
          {p.kind === "worker" ? (
            <circle r=".14" fill={colors.get(p.owner!)} stroke="#fff" strokeWidth=".035" />
          ) : p.kind === "income" ? (
            <circle r=".21" fill="none" stroke="#ffbe55" strokeWidth=".06" />
          ) : p.kind === "boarding" ? (
            <circle r=".4" fill="none" stroke="#a1f6d0" strokeWidth=".07" />
          ) : p.kind === "seized" ? (
            <path d="M0 -.68L.17 -.42L0 -.2L-.17 -.42Z" fill="#fe9054" />
          ) : p.kind === "raider" ? (
            <>
              <ellipse rx=".24" ry=".58" fill="#242a32" />
              <text textAnchor="middle" fontSize=".36" fill="white">
                ⚑
              </text>
            </>
          ) : (
            <>
              <path
                d="M0 -.73Q.42 -.33 .23 .48L0 .7L-.23 .48Q-.42 -.33 0 -.73Z"
                fill={paint[p.kind]}
                stroke="#3a302b"
                strokeWidth=".055"
              />
              <title>{labels[p.kind]}</title>
            </>
          )}
        </g>
      ))}
    </svg>
  );
}
