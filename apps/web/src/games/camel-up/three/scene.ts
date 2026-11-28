import * as THREE from "three";
import { makeDie } from "./die.js";
import { MOVE_START, SHAKE_END, STEP_MS, TILE_PAUSE, rollStage } from "../roll-timeline.js";
import { movementFrame } from "./movement.js";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import type { Camel } from "@catan/game-core/camel-up";
import type { CamelGameView } from "@catan/protocol/camel-up";
import { CAMEL_STACK_STEP } from "../camel-silhouette.js";
import { CAMEL_COLORS } from "../palette.js";
import { makeDesert } from "./desert.js";
import { makeFinishGate } from "./finish-gate.js";
import { RACE_TRACK as track } from "./track-layout.js";
import { sandstone } from "./stone.js";
import { clay, makeCamel, roundBox, solid } from "./models.js";
export interface ArenaState { onStep?: (() => void) | undefined; game: CamelGameView | null; effect: CamelGameView["effect"]; tileSpaces: readonly number[]; onSpace: ((space: number) => void) | undefined }
export interface ArenaController { update: (state: ArenaState) => void; reset: () => void; zoom: (factor: number) => void; dispose: () => void }
const defaultStacks: Record<number, Camel[]> = { 1: ["blue", "green"], 2: ["red"], 3: ["yellow", "purple"], 15: ["white"], 16: ["black"] };
function numberMaterial(text: string, foreground: string, background?: string) {
  const canvas = document.createElement("canvas"); canvas.width = 128; canvas.height = 128;
  const context = canvas.getContext("2d")!;
  if (background) { context.fillStyle = background; context.fillRect(0, 0, 128, 128); }
  context.fillStyle = foreground; context.font = "700 77px 'Noto Sans SC Variable', sans-serif"; context.textAlign = "center"; context.textBaseline = "middle"; context.fillText(text, 64, 70);
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshBasicMaterial({ map: texture, transparent: !background, depthWrite: false, side: THREE.DoubleSide });
}
export function createArena(container: HTMLDivElement, initial: ArenaState, onFailure: () => void): ArenaController {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.8)); renderer.setClearColor(0, 0);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.02;
  renderer.domElement.setAttribute("aria-label", "砂岩沙漠赛场，起终点门位于16与1之间，内侧有狮身人面像；拖动旋转，双指缩放"); renderer.domElement.setAttribute("role", "img");
  renderer.domElement.className = "absolute inset-0 h-full w-full touch-none"; container.append(renderer.domElement);
  const scene = new THREE.Scene(), world = new THREE.Group(); scene.add(world);
  const camera = new THREE.OrthographicCamera(-11, 11, 11, -11, .1, 150);
  camera.position.set(8, 27, 17); camera.lookAt(0, .7, 0);
  const controls = new OrbitControls(camera, renderer.domElement); controls.target.set(0, .7, 0); controls.enablePan = false;
  controls.minPolarAngle = .32; controls.maxPolarAngle = 1.04; controls.minZoom = .75; controls.maxZoom = 2.1; controls.rotateSpeed = .65;
  controls.update(); controls.saveState();
  scene.add(new THREE.HemisphereLight("#fff7e9", "#806848", 2.1));
  const light = new THREE.DirectionalLight("#fff0d8", 3.2); light.position.set(-7, 17, 10); light.castShadow = true;
  light.shadow.mapSize.set(1536, 1536); Object.assign(light.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12, near: 1, far: 45 }); light.shadow.normalBias = .035; light.shadow.bias = -.00025; light.shadow.radius = 3;
  scene.add(light); scene.add(new THREE.AmbientLight("#e3cfad", .3));
  const ground = solid(scene, new THREE.PlaneGeometry(200, 200), new THREE.ShadowMaterial({ opacity: .22 }), [0, -1.1, 0]); ground.rotation.x = -Math.PI / 2; ground.castShadow = false;
  const pyramid = makeDesert(world);
  const tiles: THREE.Mesh[] = [], tileMaterials: THREE.MeshStandardMaterial[] = [];
  for (const [index, pos] of track.entries()) {
    const material = sandstone(index % 2 ? "#cbb994" : "#d7c7a6"); tileMaterials.push(material);
    const tile = roundBox(world, [1.87, .22, 1.92], material, [pos.x, .3, pos.z], .13); tile.rotation.y = -pos.angle; tile.userData.space = index + 1; tiles.push(tile);
    const label = solid(world, new THREE.PlaneGeometry(.9, .9), numberMaterial(String(index + 1), "#5d4d36"), [pos.x + Math.cos(pos.angle) * .6, .422, pos.z + Math.sin(pos.angle) * .6]); label.rotation.x = -Math.PI / 2; label.castShadow = false;
  }
  makeFinishGate(world);
  const camels = new Map<Camel, THREE.Group>();
  for (const camel of ["blue", "green", "yellow", "red", "purple", "black", "white"] as const) { const model = makeCamel(camel); world.add(model); camels.set(camel, model); }
  const spectators = new THREE.Group(); world.add(spectators);
  let state = initial, frame = 0, disposed = false, moving = false, first = true, actionAt = -10_000, effectRevision = -1, stackPadding = 0, spectatorSignature = "", soundBeat = -1;
  let targets = new Map<Camel, { position: THREE.Vector3; from: THREE.Vector3; rotation: number; at: number; fromSpace: number; toSpace: number; delay: number; carried: boolean; landing: number; tile: boolean }>();
  const die = makeDie(world);
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  function draw() { if (!disposed) renderer.render(scene, camera); }
  function animate() {
    if (disposed) return;
    let remains = false, travelling = false;
    const now = performance.now(), elapsed = now - actionAt;
    const receipt = state.effect?.type === "roll" ? state.game?.lastRoll : null;
    const rollFrame = receipt ? movementFrame(receipt.from, receipt.to, elapsed, reduced.matches, MOVE_START, receipt.movement?.landing ?? receipt.to, Boolean(receipt.movement?.tile)) : null;
    if (receipt && !reduced.matches) {
      const mainSteps = Math.max(1, Math.abs((receipt.movement?.landing ?? receipt.to) - receipt.from));
      const time = elapsed - MOVE_START, extraAt = mainSteps * STEP_MS + TILE_PAUSE;
      const beat = time >= 0 && time < mainSteps * STEP_MS ? Math.floor(time / STEP_MS)
        : receipt.movement?.tile && time >= extraAt && time < extraAt + STEP_MS ? mainSteps : -1;
      if (beat >= 0 && beat !== soundBeat) { soundBeat = beat; state.onStep?.(); }
    }
    for (const [camel, target] of targets) {
      const model = camels.get(camel)!;
      const step = movementFrame(target.fromSpace, target.toSpace, now - target.at, reduced.matches, target.delay, target.landing, target.tile);
      const progress = step.progress, ease = progress;
      model.position.lerpVectors(target.from, target.position, ease);
      if (receipt) model.position.y = target.from.y + (target.position.y - target.from.y) * (target.carried ? step.stackProgress : rollFrame?.stackProgress ?? 1);
      if (progress < 1 && (target.carried || !receipt && target.from.distanceTo(target.position) > .01)) { const index = Math.max(0, Math.min(15, step.space - 1));
        const a = track[Math.floor(index)]!, b = track[Math.ceil(index)]!, t = index % 1;
        model.position.x = a.x + (b.x - a.x) * t;
        model.position.z = a.z + (b.z - a.z) * t;
        model.position.y += step.hop; remains = true; travelling ||= progress > 0; }
      model.scale.setScalar(1 + (progress > .8 && progress < 1 ? .045 * Math.sin((progress - .8) * Math.PI * 5) : 0));
      const emphasized = state.effect?.type === "roll" && target.carried && elapsed >= MOVE_START && elapsed < MOVE_START + 2000;
      const fur = model.userData.fur as THREE.MeshStandardMaterial;
      fur.emissiveIntensity = emphasized ? (reduced.matches ? .15 : .13 + .13 * Math.sin(elapsed / 160)) : 0;
      if (emphasized && !reduced.matches) remains = true;
    }
    for (const child of spectators.children) {
      const tileHit = rollFrame?.tileActive && child.userData.space === receipt?.movement?.tile?.space;
      if (tileHit && !reduced.matches) { child.scale.setScalar(1 + .1 * Math.sin((elapsed % 400) / 400 * Math.PI)); remains = true; }
      else child.scale.setScalar(1);
      const landed = child.userData.landedAt as number | undefined;
      if (landed !== undefined) {
        const t = reduced.matches ? 1 : Math.min(1, (now - landed) / 420);
        child.position.y = (1 - t) * .8; child.scale.setScalar(.85 + .15 * t);
        if (t < 1) remains = true;
      }
    }
    const rolling = state.effect?.type === "roll";
    const shaking = rolling && elapsed < SHAKE_END && !reduced.matches;
    pyramid.rotation.z = shaking ? Math.sin(elapsed * .045) * .09 * Math.sin(elapsed / SHAKE_END * Math.PI) : 0;
    die.frame(elapsed, rolling, reduced.matches);
    if (rolling && elapsed < MOVE_START && !reduced.matches) remains = true;
    const travelled = [...targets.values()].filter(t => t.carried);
    for (const [index, material] of tileMaterials.entries()) {
      const visited = rolling && elapsed >= MOVE_START && travelled.some(t => {
        const current = movementFrame(t.fromSpace, t.toSpace, now - t.at, reduced.matches, t.delay, t.landing, t.tile).space;
        return index + 1 >= Math.min(t.fromSpace, current) && index + 1 <= Math.max(t.fromSpace, current);
      });
      material.color.set(state.tileSpaces.includes(index + 1) ? "#8bca99" : rollFrame?.tileActive && index + 1 === receipt?.movement?.tile?.space ? "#f4c35e" : visited ? "#f4c35e" : index % 2 ? "#cbb994" : "#d7c7a6");
    }
    container.dataset.rollStage = rolling ? reduced.matches ? "result" : rollStage(elapsed) : "idle";
    container.dataset.movingSpace = rollFrame ? String(rollFrame.space) : "";
    container.dataset.stackSettled = String([...targets.entries()].every(([camel, target]) => camels.get(camel)!.position.distanceTo(target.position) < .01));
    container.dataset.tileStage = rollFrame?.tileActive ? "triggered" : "idle";
    container.dataset.dieValue = rolling ? String(state.effect?.value ?? "") : "";
    container.dataset.moving = String(travelling);
    draw(); if (remains) frame = requestAnimationFrame(animate); else moving = false;
  }
  function disposeObject(root: THREE.Object3D) {
    const geometries = new Set<THREE.BufferGeometry>(), materials = new Set<THREE.Material>(), textures = new Set<THREE.Texture>();
    root.traverse(object => { if (object instanceof THREE.Mesh) { geometries.add(object.geometry); for (const material of Array.isArray(object.material) ? object.material : [object.material]) materials.add(material); } });
    for (const geometry of geometries) geometry.dispose();
    for (const material of materials) { const textured = material as THREE.MeshStandardMaterial; if (textured.map) textures.add(textured.map); if (textured.bumpMap) textures.add(textured.bumpMap); material.dispose(); }
    for (const texture of textures) texture.dispose();
  }
  function update(next: ArenaState) {
    const changed = next.game?.revision !== state.game?.revision || first;
    const previousStacks = state.game?.stacks ?? defaultStacks;
    state = next;
    const tallest = Math.max(1, ...Object.values(state.game?.stacks ?? defaultStacks).map(stack => stack.length));
    const padding = Math.max(0, tallest - 3) * 1.1;
    if (padding !== stackPadding) { stackPadding = padding; resize(); }
    container.dataset.stackDepth = String(tallest);
    if (changed) targets = new Map();
    for (const [rawSpace, stack] of Object.entries(state.game?.stacks ?? defaultStacks)) {
      const pos = track[Math.max(0, Math.min(15, Number(rawSpace) - 1))]!;
      stack.forEach((camel, layer) => {
        const model = camels.get(camel)!;
        // Feet rest on the previous camel’s broad hump, rather than floating.
        const position = new THREE.Vector3(pos.x, .44 + layer * CAMEL_STACK_STEP, pos.z);
        const rotation = Math.atan2(Math.cos(pos.angle) * 6.25, Math.sin(pos.angle) * 5.48) + (camel === "black" || camel === "white" ? Math.PI : 0);
        if (changed) {
          const roll = state.effect?.type === "roll" ? state.game?.lastRoll : null;
          const carried = Boolean(roll?.movement?.carried.includes(camel));
          targets.set(camel, { position, from: first || reduced.matches ? position.clone() : model.position.clone(), rotation,
            at: performance.now(), delay: roll ? MOVE_START : 0, carried,
            landing: carried ? roll!.movement.landing : Number(rawSpace), tile: carried && Boolean(roll?.movement.tile),
            fromSpace: first ? Number(rawSpace) : Number(Object.entries(previousStacks).find(([, members]) => members.includes(camel))?.[0] ?? rawSpace),
            toSpace: Number(rawSpace) });
        }
        model.rotation.y = rotation;
        if (first || reduced.matches) model.position.copy(position);
      });
    }
    if (state.effect && state.effect.revision !== effectRevision) {
      effectRevision = state.effect.revision; actionAt = performance.now(); soundBeat = -1;
      if (state.effect.type === "roll") {
        die.result(state.effect.value ?? 1, state.game?.lastRoll?.die === "grey" ? "#73857b" : state.effect.camel ? CAMEL_COLORS[state.effect.camel] : "#e8bd64");
      }
    }
    for (const [index, material] of tileMaterials.entries()) material.color.set(state.tileSpaces.includes(index + 1) ? "#8bca99" : index % 2 ? "#cbb994" : "#d7c7a6");
    const shownTiles = [...(state.game?.tiles ?? [])];
    const receiptTile = state.effect?.type === "roll" ? state.game?.lastRoll?.movement?.tile : null;
    if (receiptTile && !shownTiles.some(t => t.space === receiptTile.space)) shownTiles.push(receiptTile);
    const nextSpectatorSignature = JSON.stringify(shownTiles);
    if (changed || nextSpectatorSignature !== spectatorSignature) {
      spectatorSignature = nextSpectatorSignature; disposeObject(spectators); spectators.clear();
    for (const tile of shownTiles) {
      const pos = track[tile.space - 1]!;
      const placed = new THREE.Group(); placed.position.set(pos.x, 0, pos.z); placed.userData.space = tile.space; spectators.add(placed);
      if (!first && state.effect?.type === "tile" && state.effect.space === tile.space) placed.userData.landedAt = performance.now();
      const plaque = roundBox(placed, [1.05, .12, 1.05], clay(tile.side === "cheer" ? "#22785a" : "#c15c3e"), [0, .51, 0], .12); plaque.rotation.y = -pos.angle;
      const symbol = solid(placed, new THREE.PlaneGeometry(.7, .7), numberMaterial(tile.side === "cheer" ? "+1" : "−1", "#fff6d7"), [0, .58, 0]); symbol.rotation.x = -Math.PI / 2;
    } }
    first = false;
    if (!moving) { moving = true; frame = requestAnimationFrame(animate); }
  }
  function resize() {
    if (disposed) return; const width = container.clientWidth, height = container.clientHeight; if (!width || !height) return;
    const aspect = width / height, halfWidth = aspect < 1 ? 10.9 + stackPadding : (10.2 + stackPadding) * aspect;
    camera.left = -halfWidth; camera.right = halfWidth; camera.top = halfWidth / aspect; camera.bottom = -halfWidth / aspect; camera.updateProjectionMatrix(); renderer.setSize(width, height, false); draw();
  }
  const observer = new ResizeObserver(resize); observer.observe(container); controls.addEventListener("change", draw);
  const raycaster = new THREE.Raycaster(), pointer = new THREE.Vector2(); let down = { x: 0, y: 0 };
  function pointerDown(event: PointerEvent) { down = { x: event.clientX, y: event.clientY }; }
  function pointerUp(event: PointerEvent) {
    if (!state.onSpace || Math.hypot(event.clientX - down.x, event.clientY - down.y) > 8) return;
    const rect = renderer.domElement.getBoundingClientRect(); pointer.set((event.clientX - rect.left) / rect.width * 2 - 1, -(event.clientY - rect.top) / rect.height * 2 + 1); raycaster.setFromCamera(pointer, camera);
    const hit = raycaster.intersectObjects(tiles)[0]; const space = hit?.object.userData.space as number | undefined;
    if (space && state.tileSpaces.includes(space)) state.onSpace(space);
  }
  function contextLost(event: Event) { event.preventDefault(); onFailure(); }
  renderer.domElement.addEventListener("pointerdown", pointerDown); renderer.domElement.addEventListener("pointerup", pointerUp); renderer.domElement.addEventListener("webglcontextlost", contextLost);
  resize(); update(initial); draw(); container.dataset.renderer = "three";
  return { update, reset() { controls.reset(); draw(); }, zoom(factor) { camera.zoom = THREE.MathUtils.clamp(camera.zoom * factor, .75, 2.1); camera.updateProjectionMatrix(); draw(); },
    dispose() { disposed = true; cancelAnimationFrame(frame); observer.disconnect(); controls.removeEventListener("change", draw); controls.dispose(); renderer.domElement.removeEventListener("pointerdown", pointerDown); renderer.domElement.removeEventListener("pointerup", pointerUp); renderer.domElement.removeEventListener("webglcontextlost", contextLost); disposeObject(scene); renderer.dispose(); renderer.domElement.remove(); } };
}
