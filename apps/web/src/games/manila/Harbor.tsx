import { useEffect, useRef, useState } from "react";
import * as T from "three";
import type { ManilaView } from "@catan/protocol/manila";
import { release } from "../../components/lobby/world-models.js";
import { buildHarbor, cargoBoat } from "./harbor-model.js";
import type { LobbyMemberView } from "@catan/protocol/platform";
import { PLAYER_SVG_COLORS } from "../../lib/player-palette.js";
import { VoyageTracks } from "./VoyageTracks.js";
import { boardPieces, type BoardPiece } from "./board-pieces.js";
import { HarborMotion } from "./board-motion.js";
import { raider, interceptionMarker, repairYard, incomeRing } from "./board-models.js";
import { BoardLedger } from "./BoardLedger.js";
import { HarborMap } from "./HarborMap.js";
type Props = { game: ManilaView; members: readonly LobbyMemberView[]; epoch: number; live: boolean };
export function Harbor(props: Props) {
  const { game, members } = props;
  const host = useRef<HTMLDivElement>(null),
    update = useRef<((p: Props) => void) | null>(null),
    initial = useRef(props);
  initial.current = props;
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const node = host.current;
    if (!node || failed) return;
    let renderer: T.WebGLRenderer;
    try {
      renderer = new T.WebGLRenderer({ alpha: true, antialias: true, powerPreference: "low-power" });
    } catch {
      setFailed(true);
      return;
    }
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFShadowMap;
    renderer.toneMapping = T.ACESFilmicToneMapping;
    const canvas = renderer.domElement;
    canvas.className = "h-full w-full";
    canvas.setAttribute("aria-hidden", "true");
    node.append(canvas);
    const scene = new T.Scene(),
      camera = new T.OrthographicCamera(-4, 4, 4, -4, 0.1, 50);
    camera.position.set(8.8, 8.6, 4.2);
    camera.lookAt(0, 0.65, -0.1);
    scene.add(new T.HemisphereLight("#fff0d1", "#44777d", 2.3));
    const sun = new T.DirectionalLight("#ffdfaa", 3.4);
    sun.position.set(-4, 8, 4);
    sun.castShadow = true;
    sun.shadow.mapSize.set(512, 512);
    sun.shadow.normalBias = 0.025;
    scene.add(sun);
    const world = new T.Group();
    scene.add(world);
    buildHarbor(world);
    repairYard(world);
    const models = new Map<string, T.Group>();
    const motion = new HarborMotion();
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let previous: Props | null = null,
      signature = "",
      onScreen = true;
    const colors = new Map<string, T.Color>();
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = true;
    const crewShape = new T.LatheGeometry(
      [
        [0, 0],
        [0.052, 0],
        [0.045, 0.1],
        [0.033, 0.12],
        [0.043, 0.16],
        [0.032, 0.19],
        [0, 0.2],
      ].map(([x, y]) => new T.Vector2(x, y)),
      8,
    );
    const crew = new T.InstancedMesh(crewShape, new T.MeshStandardMaterial({ roughness: 0.72 }), 32);
    crew.castShadow = false;
    crew.frustumCulled = false;
    world.add(crew);
    const pose = new T.Object3D();
    const crewSlots: { piece: BoardPiece; color: number }[] = [];
    let visibleModels = new Set<string>();
    let pieceBuilds = 0;
    let frame = 0,
      lastDraw = -Infinity,
      dirty = false;
    function drawPieces(pieces: Iterable<BoardPiece>) {
      let count = 0;
      const shown = new Set<string>();
      for (const p of pieces) {
        if (p.kind === "worker") {
          const slot = crewSlots[count], old = slot?.piece, color = colors.get(p.owner!)!;
          if (!old || old.x !== p.x || old.y !== p.y || old.z !== p.z || old.size !== p.size) {
            pose.position.set(p.x, p.y, p.z);
            pose.scale.setScalar(p.size * 1.55);
            pose.updateMatrix();
            crew.setMatrixAt(count, pose.matrix);
            crew.instanceMatrix.addUpdateRange(count * 16, 16);
            crew.instanceMatrix.needsUpdate = true;
          }
          const hex = color.getHex();
          if (slot?.color !== hex) {
            crew.setColorAt(count, color);
            crew.instanceColor!.addUpdateRange(count * 3, 3);
            crew.instanceColor!.needsUpdate = true;
          }
          crewSlots[count++] = { piece: p, color: hex };
          continue;
        }
        let obj = models.get(p.id);
        if (!obj) {
          obj =
            p.kind === "income"
              ? incomeRing(world)
              : p.kind === "raider"
                ? raider(world)
                : p.kind === "seized" || p.kind === "boarding"
                  ? interceptionMarker(world, p.kind === "boarding")
                  : cargoBoat(world, p.kind);
          obj.traverse((child) => {
            child.castShadow = false;
          });
          models.set(p.id, obj);
        }
        shown.add(p.id);
        if (!obj.visible) obj.visible = true;
        if (obj.position.x !== p.x || obj.position.y !== p.y || obj.position.z !== p.z) obj.position.set(p.x, p.y, p.z);
        if (obj.rotation.y !== p.yaw || obj.rotation.z !== p.roll) obj.rotation.set(0, p.yaw, p.roll);
        if (obj.scale.x !== p.size) obj.scale.setScalar(p.size);
      }
      for (const id of visibleModels) if (!shown.has(id)) models.get(id)!.visible = false;
      visibleModels = shown;
      crew.count = count;
      crewSlots.length = count;
    }
    function schedule() {
      if (!frame && onScreen && !document.hidden) frame = requestAnimationFrame(render);
    }
    function render(now: number) {
      frame = 0;
      if (!onScreen || document.hidden) return;
      if (motion.moving && !dirty && now - lastDraw < 32) {
        schedule();
        return;
      }
      dirty = false;
      lastDraw = now;
      drawPieces(motion.sample(now, reduced.matches));
      renderer.render(scene, camera);
      canvas.dataset.harborMotion = motion.moving ? "moving" : "settled";
      if (motion.moving) schedule();
    }
    function sync(p: Props) {
      const prior = previous;
      previous = p;
      const continuous =
        prior &&
        prior.live &&
        p.live &&
        prior.epoch === p.epoch &&
        prior.game.id === p.game.id &&
        (p.game.revision === prior.game.revision || p.game.revision === prior.game.revision + 1);
      const sameColors = prior?.members === p.members || (prior?.members.length === p.members.length
        && p.members.every((member, i) => member.id === prior.members[i]!.id && member.color === prior.members[i]!.color));
      if (continuous && sameColors && prior.game.punts === p.game.punts && prior.game.posts === p.game.posts
        && prior.game.pirates === p.game.pirates && prior.game.phase.kind === p.game.phase.kind) return;
      const pieces = boardPieces(p.game);
      canvas.dataset.harborPieceBuilds = String(++pieceBuilds);
      const key = JSON.stringify([pieces, p.members.map((m) => [m.id, m.color])]);
      if (continuous && signature === key) return;
      signature = key;
      p.members.forEach((m) => colors.set(m.id, new T.Color(PLAYER_SVG_COLORS[m.color])));
      motion.update(
        pieces,
        performance.now(),
        !!continuous && !reduced.matches && onScreen && !document.hidden,
        p.game.lastEvent === "roll" || p.game.lastEvent === "roll-arrival" || p.game.lastEvent === "arrival",
      );
      dirty = true;
      schedule();
    }
    function visibility() {
      if (document.hidden || !onScreen || reduced.matches) {
        motion.sample(performance.now(), true);
        cancelAnimationFrame(frame);
        frame = 0;
      }
      dirty = true;
      schedule();
    }
    const intersection = new IntersectionObserver(([entry]) => {
      if (entry && onScreen !== entry.isIntersecting) {
        onScreen = entry.isIntersecting;
        visibility();
      }
    });
    intersection.observe(node);
    document.addEventListener("visibilitychange", visibility);
    reduced.addEventListener("change", visibility);
    const resize = () => {
      const { width, height } = node.getBoundingClientRect();
      if (!width || !height) return;
      const aspect = width / height,
        span = Math.max(3.85, 5.2 / aspect);
      camera.left = -span * aspect;
      camera.right = -camera.left;
      camera.top = span;
      camera.bottom = -span;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height, false);
      dirty = true;
      schedule();
    };
    const lost = (event: Event) => {
      event.preventDefault();
      setFailed(true);
    };
    canvas.addEventListener("webglcontextlost", lost);
    const observer = new ResizeObserver(resize);
    observer.observe(node);
    update.current = sync;
    resize();
    sync(initial.current);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      intersection.disconnect();
      document.removeEventListener("visibilitychange", visibility);
      reduced.removeEventListener("change", visibility);
      update.current = null;
      canvas.removeEventListener("webglcontextlost", lost);
      world.traverse((o) => {
        if (o instanceof T.InstancedMesh) o.dispose();
      });
      release(world);
      sun.shadow.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    };
  }, [failed]);
  useEffect(() => {
    update.current?.(initial.current);
  }, [game, members, props.epoch, props.live]);
  return (
    <figure className="m-0 overflow-hidden rounded-2xl bg-gradient-to-b from-[#25464b] to-[#122e33] text-[#fff3d3]">
      <div
        ref={host}
        className={failed ? "hidden" : "h-[var(--harbor-height)] lg:h-[clamp(220px,45dvh,450px)]"}
      />
      {failed && (
        <HarborMap
          epoch={props.epoch}
          live={props.live}
          game={game}
          colors={new Map(members.map((m) => [m.id, PLAYER_SVG_COLORS[m.color]]))}
        />
      )}
      <VoyageTracks game={game} />
      <BoardLedger {...props} />
    </figure>
  );
}
