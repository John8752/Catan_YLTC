import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import type { Camel } from "@catan/game-core/camel-up";
import { CAMEL_OUTLINE } from "../camel-silhouette.js";
import { CAMEL_COLORS } from "../palette.js";
const sphere = new THREE.SphereGeometry(1, 16, 12);
export function clay(color: THREE.ColorRepresentation, roughness = .64) { return new THREE.MeshStandardMaterial({ color, roughness, metalness: .03 }); }
export function solid(parent: THREE.Object3D, geometry: THREE.BufferGeometry, material: THREE.Material, position: [number, number, number], scale?: [number, number, number]) {
  const mesh = new THREE.Mesh(geometry, material); mesh.position.set(...position); if (scale) mesh.scale.set(...scale);
  mesh.castShadow = true; mesh.receiveShadow = true; parent.add(mesh); return mesh;
}
export function roundBox(parent: THREE.Object3D, size: [number, number, number], material: THREE.Material, position: [number, number, number], radius = .12) {
  return solid(parent, new RoundedBoxGeometry(...size, 3, radius), material, position);
}
export function pebble(parent: THREE.Object3D, material: THREE.Material, position: [number, number, number], scale: [number, number, number]) { return solid(parent, sphere, material, position, scale); }
export function tube(parent: THREE.Object3D, points: [number, number, number][], radius: number, material: THREE.Material) {
  return solid(parent, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p))), 14, radius, 8, false), material, [0, 0, 0]);
}
/** One-piece beveled wooden meeple, with no facial features or separate appendages. */
export function makeCamel(color: Camel) {
  const group = new THREE.Group(), material = clay(CAMEL_COLORS[color], .55);
  material.emissive.set(CAMEL_COLORS[color]); group.userData.fur = material;
  const outline = new THREE.Shape();
  for (const segment of CAMEL_OUTLINE) {
    switch (segment[0]) {
      case "M": outline.moveTo(segment[1], segment[2]); break;
      case "L": outline.lineTo(segment[1], segment[2]); break;
      case "Q": outline.quadraticCurveTo(segment[1], segment[2], segment[3], segment[4]); break;
      case "Z": outline.closePath(); break;
    }
  }
  const geometry = new THREE.ExtrudeGeometry(outline, { depth: .42, steps: 1, bevelEnabled: true, bevelSegments: 3, bevelSize: .055, bevelThickness: .055, curveSegments: 10 });
  geometry.translate(0, 0, -.21);
  solid(group, geometry, material, [0, 0, 0]);
  return group;
}
