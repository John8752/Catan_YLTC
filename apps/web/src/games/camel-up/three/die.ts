import * as THREE from "three";
import { clay, roundBox, solid } from "./models.js";
import { ROLL_END, SHAKE_END } from "../roll-timeline.js";

export function makeDie(parent: THREE.Object3D) {
  const die = new THREE.Group(); parent.add(die); die.visible = false;
  const material = clay("#e8bd64", .3);
  roundBox(die, [1.3, 1.3, 1.3], material, [0, 0, 0], .15);
  const faces = new THREE.Group(); die.add(faces);
  const pipGeometry = new THREE.SphereGeometry(.105, 12, 8), pipMaterial = clay("#fff8df");
  function result(value: number, color: string) {
    material.color.set(color);
    const luminance = .2126 * material.color.r + .7152 * material.color.g + .0722 * material.color.b;
    pipMaterial.color.set(luminance > .3 ? "#173f3c" : "#fff8df");
    for (const face of [...faces.children]) {
      face.clear(); faces.remove(face);
    }
    const rotations: [number, number, number][] = [[-Math.PI / 2, 0, 0], [0, 0, 0], [0, Math.PI / 2, 0], [0, Math.PI, 0], [0, -Math.PI / 2, 0], [Math.PI / 2, 0, 0]];
    for (const [index, rotation] of rotations.entries()) {
      const face = new THREE.Group(); faces.add(face); face.rotation.set(...rotation);
      const count = index === 0 || index === 5 ? value : (value + index - 1) % 3 + 1;
      for (let i = 0; i < count; i++) {
        const offset = (i - (count - 1) / 2) * .3;
        solid(face, pipGeometry, pipMaterial, [offset, offset, .654], [1, 1, .24]);
      }
    }
  }
  function frame(elapsed: number, visible: boolean, reduced: boolean) {
    die.visible = visible && (reduced || elapsed >= SHAKE_END);
    if (!die.visible) return;
    const t = reduced ? 1 : THREE.MathUtils.clamp((elapsed - SHAKE_END) / (ROLL_END - SHAKE_END), 0, 1);
    const ease = 1 - Math.pow(1 - t, 3);
    // Roll out of the entrance towards the front; land with the result face up.
    die.position.set(.3 + .9 * ease, .96 + Math.abs(Math.sin(t * Math.PI * 2)) * (1 - t) * 1.25, 1.85 + 2.05 * ease);
    die.rotation.set((1 - ease) * Math.PI * 4, (1 - ease) * Math.PI * 2, (1 - ease) * .7);
  }
  result(1, "#e8bd64");
  return { result, frame };
}
