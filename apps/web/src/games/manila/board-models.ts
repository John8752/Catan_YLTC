import * as T from "three";
import { box, disc, mesh, mat } from "../../components/lobby/world-models.js";
import { batchBoat } from "./boat-mesh.js";
import { lane, repairZ } from "./board-pieces.js";
export function repairYard(world: T.Group) {
  const yard = new T.Group();
  world.add(yard);
  for (let i = 0; i < 3; i++) {
    const x = lane(i);
    for (let j = 0; j < 5; j++)
      box(yard, [1.24, 0.08, 0.085], "#9a7450", x, 0.38, repairZ - 0.34 + j * 0.16, 0.01);
    for (const dx of [-0.47, 0.47]) box(yard, [0.085, 0.12, 0.92], "#5a483a", x + dx, 0.46, repairZ, 0.01);
  }
  box(yard, [0.4, 0.23, 2.18], "#916d48", -2.53, 0.43, 0.3);
  for (const [z, radius] of [
    [-0.52, 0.11],
    [0.05, 0.16],
  ] as const) {
    const wheel = mesh(yard, new T.TorusGeometry(radius, 0.024, 5, 12), mat("#e0bc79"), -2.66, 0.87, z);
    wheel.rotation.y = Math.PI / 2;
    for (let i = 0; i < 3; i++) {
      const spoke = box(yard, [0.04, 0.035, radius * 2.4], "#dfbd86", -2.66, 0.87, z);
      spoke.rotation.x = (i * Math.PI) / 3;
    }
    box(yard, [0.04, 0.29, 0.04], "#694931", -2.66, 0.69, z);
  }
  const umbrella = mesh(yard, new T.ConeGeometry(0.18, 0.16, 8), mat("#cf7252"), -2.65, 0.93, 1.05);
  umbrella.rotation.y = Math.PI / 8;
  disc(yard, 0.024, 0.32, "#5e4433", -2.65, 0.71, 1.05, 6);
  // Matching signal buoys mark the pirate line across the three channels.
  const line = 2.55 - 13 * 0.295;
  for (let i = 0; i < 3; i++) {
    const x = lane(i) - 0.54;
    disc(yard, 0.1, 0.1, "#e8b161", x, 0.38, line, 10);
    disc(yard, 0.055, 0.2, "#754438", x, 0.5, line, 8);
  }
  batchBoat(yard);
}
export function raider(world: T.Group) {
  const g = new T.Group();
  world.add(g);
  const hull = mesh(g, new T.SphereGeometry(1, 12, 6), mat("#452f25"), 0, 0.13, 0);
  hull.scale.set(0.32, 0.2, 0.87);
  disc(g, 0.029, 1.34, "#745d3b", 0, 0.79, -0.17, 8);
  const sail = new T.Shape();
  sail.moveTo(0, 0);
  sail.lineTo(0.66, 0.11);
  sail.lineTo(0.53, 0.73);
  sail.lineTo(0, 0.56);
  sail.closePath();
  const cloth = mat("#24272d");
  cloth.side = T.DoubleSide;
  mesh(g, new T.ShapeGeometry(sail), cloth, 0, 0.65, -0.17);
  for (const a of [-0.68, 0.68]) {
    const b = box(g, [0.38, 0.065, 0.035], "#fff2c7", 0.27, 1.02, -0.14, 0.008);
    b.rotation.z = a;
  }
  batchBoat(g);
  return g;
}
export function interceptionMarker(world: T.Group, boarding: boolean) {
  const g = new T.Group();
  world.add(g);
  if (!boarding) {
    const marker = mesh(g, new T.OctahedronGeometry(0.2), mat("#c9472c"), 0, 0.16, 0);
    marker.scale.y = 1.4;
  }
  const ring = mesh(
    g,
    new T.TorusGeometry(0.38, 0.035, 5, 28),
    mat(boarding ? "#a1f6d0" : "#ffc97b"),
    0,
    -0.42,
    0,
  );
  ring.rotation.x = Math.PI / 2;
  batchBoat(g);
  return g;
}

export function incomeRing(world: T.Group) {
  const g = new T.Group();
  world.add(g);
  const ring = mesh(g, new T.TorusGeometry(0.2, 0.037, 5, 18), mat("#ffbe55"), 0, 0.035, 0);
  ring.rotation.x = Math.PI / 2;
  return g;
}
