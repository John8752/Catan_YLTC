import * as THREE from "three";
import { clay, roundBox, solid } from "./models.js";
import { sandstone } from "./stone.js";
import { finishBoundary } from "./track-layout.js";
export function makeFinishGate(parent: THREE.Object3D) {
  const boundary = finishBoundary(), gate = new THREE.Group(); gate.name = "finish-gate-16-1";
  parent.add(gate); gate.position.set(boundary.x, .18, boundary.z); gate.rotation.y = boundary.yaw;
  const stone = sandstone("#b9a180"), dark = clay("#65553e", .98), linen = clay("#e3d5b8", 1);
  for (const x of [-1.35, 1.35]) {
    roundBox(gate, [.32, .16, .52], stone, [x, .09, 0], .035);
    roundBox(gate, [.15, 2.7, .2], stone, [x, 1.42, 0], .025);
    roundBox(gate, [.24, .12, .3], stone, [x, 2.8, 0], .025);
  }
  roundBox(gate, [2.82, .1, .16], dark, [0, 2.78, 0], .02);
  // Fabric finish pennant is parallel to the exact crossing boundary, not to tile 1.
  roundBox(gate, [2.54, .36, .025], linen, [0, 2.54, 0], .015);
  for (let i = 0; i < 12; i++) for (let j = 0; j < 2; j++) if ((i + j) % 2 === 0)
    solid(gate, new THREE.BoxGeometry(.205, .172, .028), dark, [-1.16 + i * .211, 2.45 + j * .177, 0]);
  // A ground stripe makes the 16/1 seam legible even when the arch is seen edge-on.
  for (let i = 0; i < 12; i++) roundBox(gate, [.21, .018, .17], i % 2 ? linen : dark, [-1.16 + i * .211, .025, 0], .005);
  return gate;
}
