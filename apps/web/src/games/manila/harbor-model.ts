import { batchBoat } from "./boat-mesh.js";
import { waterfront, tidalWater } from "./wharf.js";
import * as T from "three";
import { box, disc, mat, mesh } from "../../components/lobby/world-models.js";
import type { Ware } from "@catan/protocol/manila";

export const paint: Record<Ware, string> = {
  jade: "#779d74",
  silk: "#5d83ac",
  nutmeg: "#ad6844",
  ginseng: "#d4b67d",
};
// A tapered hull with raised gunwales, painted strakes and a recessed cargo well.
export function cargoBoat(parent: T.Object3D, ware: Ware) {
  const group = new T.Group();
  parent.add(group);
  const rings = [
    [-0.99, 0.025, 0.19],
    [-0.78, 0.22, 0.1],
    [-0.46, 0.32, 0.05],
    [0.36, 0.34, 0.05],
    [0.74, 0.23, 0.12],
    [0.99, 0.035, 0.24],
  ];
  const vertices: number[] = [],
    colors: number[] = [];
  const timber = ["#382720", "#66432c", "#946741", "#ceac79", "#6c4932"];
  const triangle = (a: number[], b: number[], c: number[], tint: string) => {
    vertices.push(...a, ...b, ...c);
    const col = new T.Color(tint);
    for (let v = 0; v < 3; v++) colors.push(col.r, col.g, col.b);
  };
  const ring = ([z, w, rise]: number[]) => [
    [-w! * 0.6, 0.04, z!],
    [-w! * 0.87, 0.15 + rise! * 0.4, z!],
    [-w!, 0.27 + rise!, z!],
    [-w! * 0.84, 0.275 + rise!, z!],
    [-w! * 0.7, 0.175, z!],
    [w! * 0.7, 0.175, z!],
    [w! * 0.84, 0.275 + rise!, z!],
    [w!, 0.27 + rise!, z!],
    [w! * 0.87, 0.15 + rise! * 0.4, z!],
    [w! * 0.6, 0.04, z!],
  ];
  const bands = rings.map(ring);
  for (let j = 1; j < bands.length; j++)
    for (let k = 0; k < 10; k++) {
      const a = bands[j - 1]!,
        b = bands[j]!,
        l = (k + 1) % 10;
      const shade = timber[Math.min(k, 8 - k) >= 0 ? Math.min(4, Math.min(k, 8 - k)) : 0]!;
      triangle(a[k]!, b[k]!, b[l]!, shade);
      triangle(a[k]!, b[l]!, a[l]!, shade);
    }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  mesh(
    group,
    geometry,
    new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: 0.76 }),
  );
  for (const z of [-0.48, -0.11, 0.25]) {
    if (ware === "silk") {
      for (const x of [-0.12, 0.06]) {
        const roll = mesh(
          group,
          new T.CylinderGeometry(0.086, 0.086, 0.29, 12),
          mat(paint.silk, 0.58),
          x,
          0.27,
          z,
        );
        roll.rotation.x = Math.PI / 2;
      }
    } else if (ware === "ginseng" || ware === "nutmeg") {
      const sack = mesh(
        group,
        new T.SphereGeometry(1, 10, 7),
        mat(ware === "ginseng" ? "#c8ab76" : "#927352"),
        0,
        0.28,
        z,
      );
      sack.scale.set(0.22, 0.14, 0.17);
      disc(group, 0.042, 0.042, "#63513b", 0, 0.408, z, 8);
    } else {
      box(group, [0.37, 0.19, 0.29], paint[ware], 0, 0.27, z, 0.025);
      for (const x of [-0.12, 0.12]) box(group, [0.022, 0.015, 0.3], "#c3a172", x, 0.37, z, 0.004);
    }
  }
  disc(group, 0.028, 0.9, "#64452b", 0, 0.66, 0.6, 10);
  const flag = new T.Shape();
  flag.moveTo(0, 0);
  flag.lineTo(0.32, -0.09);
  flag.lineTo(0, -0.18);
  flag.closePath();
  const cloth = mat(paint[ware]);
  cloth.side = T.DoubleSide;
  mesh(group, new T.ShapeGeometry(flag), cloth, 0, 1.1, 0.6);
  batchBoat(group);
  return group;
}
export function buildHarbor(parent: T.Group) {
  box(parent, [5.56, 0.27, 8.25], "#615446", 0, 0.12, 0, 0.1);
  tidalWater(parent);
  waterfront(parent);
}
export function makeLobbyModel(parent: T.Group) {
  const harbor = new T.Group();
  parent.add(harbor);
  harbor.scale.setScalar(0.88);
  harbor.position.y = 0.26;
  buildHarbor(harbor);
  const lead = cargoBoat(harbor, "jade");
  lead.position.set(-1.4, 0.31, 0.3);
  cargoBoat(harbor, "silk").position.set(0, 0.31, 1.2);
  cargoBoat(harbor, "nutmeg").position.set(1.4, 0.31, -0.3);
  return lead;
}
