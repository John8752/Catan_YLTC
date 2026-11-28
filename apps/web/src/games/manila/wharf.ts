import * as T from "three";
import { mesh, mat } from "../../components/lobby/world-models.js";

// A small repeatable grain atlas is generated once per harbor and shared by every timber.
function grain() {
  const size = 128,
    pixels = new Uint8Array(size * size * 4);
  let seed = 197;
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
      const bend = Math.sin(x * 0.049) * 1.2 + Math.sin(x * 0.098 + y * 0.12) * 0.7;
      const v =
        191 + 18 * Math.sin((y + bend) * 2.1) + 12 * Math.sin((y + bend) * 0.34) + (seed / 4294967296) * 18;
      const i = 4 * (y * size + x);
      pixels.set([v, v * 0.93, v * 0.83, 255], i);
    }
  const tex = new T.DataTexture(pixels, size, size);
  tex.colorSpace = T.SRGBColorSpace;
  tex.magFilter = T.LinearFilter;
  tex.minFilter = T.LinearMipMapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}
type Piece = [number, number, number, number, number, number, number?];
function batch(parent: T.Group, material: T.Material, pieces: Piece[]) {
  const result = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), material, pieces.length);
  const o = new T.Object3D();
  pieces.forEach(([x, y, z, w, h, d, tilt], i) => {
    o.position.set(x, y, z);
    o.scale.set(w, h, d);
    o.rotation.set(tilt ?? 0, 0, 0);
    o.updateMatrix();
    result.setMatrixAt(i, o.matrix);
  });
  result.castShadow = result.receiveShadow = true;
  parent.add(result);
}
export function waterfront(parent: T.Group) {
  const boards: Piece[] = [],
    dark: Piece[] = [],
    roof: Piece[] = [],
    stone: Piece[] = [],
    plaster: Piece[] = [];
  for (let row = 0; row < 3; row++)
    for (let i = 0; i < 15; i++) {
      stone.push([-2.65 + i * 0.37 + (row % 2) * 0.09, 0.32 + row * 0.15, -3.12, 0.36, 0.14, 0.83]);
    }
  for (const [index, x] of [-1.72, 0, 1.72].entries()) {
    const height = index === 0 ? 0.88 : 0.65;
    plaster.push([x, 0.73 + height / 2, -3.65, 1.13, height, 0.84]);
    for (const side of [-1, 1]) {
      roof.push([x, 0.73 + height + 0.13, -3.65 + side * 0.26, 1.34, 0.07, 0.65, side * 0.48]);
      for (let i = 0; i < 14; i++)
        roof.push([
          x - 0.63 + i * 0.096,
          0.73 + height + 0.17,
          -3.65 + side * 0.26,
          0.025,
          0.022,
          0.64,
          side * 0.48,
        ]);
    }
    for (let i = 0; i < 4; i++)
      dark.push([x - 0.44 + i * 0.29, 0.74 + height * 0.55, -3.215, 0.15, 0.27, 0.035]);
    for (let i = 0; i < 18; i++) boards.push([x, 0.75, -3.05 + i * 0.082, 0.66, 0.075, 0.077]);
    for (const dx of [-0.28, 0.28])
      for (const z of [-2.9, -2.35, -1.79]) dark.push([x + dx, 0.54, z, 0.09, 0.67, 0.1]);
    for (let j = 0; j < 4; j++)
      boards.push([x - 0.43 + (j % 2) * 0.22, 0.88 + (j >> 1) * 0.18, -3.03, 0.21, 0.17, 0.21]);
  }
  const wood = mat("#bf996e");
  wood.map = grain();
  batch(parent, wood, boards);
  batch(parent, mat("#554132"), dark);
  batch(parent, mat("#995b41"), roof);
  batch(parent, mat("#b7ab8c"), stone);
  batch(parent, mat("#ebcfa1"), plaster);
  for (const x of [-2.56, 0.84, 2.42]) palm(parent, x, -3.65);
}
function palm(parent: T.Group, x: number, z: number) {
  const root = new T.Group();
  parent.add(root);
  root.position.set(x, 0.63, z);
  const trunk = mesh(root, new T.CylinderGeometry(0.052, 0.095, 1.55, 9), mat("#867051"), 0.08, 0.76, 0);
  trunk.rotation.z = -0.11;
  const positions: number[] = [],
    cols: number[] = [];
  const vec = (angle: number, r: number, y: number) => [0.16 + Math.cos(angle) * r, y, Math.sin(angle) * r];
  for (let a = 0; a < 9; a++) {
    const angle = a * 2.39996 + x,
      length = 0.66 + (a % 3) * 0.07;
    for (let j = 0; j < 9; j++) {
      const t = j / 10,
        r = t * length,
        y = 1.54 + 0.38 * Math.sin(Math.PI * t) - 0.31 * t;
      const from = vec(angle, r, y);
      const to = vec(angle, (t + 0.14) * length, y + 0.035);
      for (const sign of [-1, 1]) {
        positions.push(...from, ...to, ...vec(angle + sign * 0.32, r + 0.15, y - 0.11));
        const c = new T.Color(a % 2 ? "#547248" : "#71864d");
        for (let v = 0; v < 3; v++) cols.push(c.r, c.g, c.b);
      }
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  g.setAttribute("color", new T.Float32BufferAttribute(cols, 3));
  g.computeVertexNormals();
  mesh(root, g, new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide }));
}
export function tidalWater(parent: T.Group) {
  const g = new T.PlaneGeometry(5.52, 8.22, 120, 154);
  g.rotateX(-Math.PI / 2);
  const pos = g.getAttribute("position"),
    colors: number[] = [];
  const deep = new T.Color("#1b5b66"),
    shoal = new T.Color("#80ae9c"),
    c = new T.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      z = pos.getZ(i);
    const ripple =
      Math.sin(25 * z + 3 * Math.sin(3 * x + z)) * 0.009 +
      Math.sin(11 * z - 5 * x) * 0.015 +
      Math.sin(5 * z + 2 * x) * 0.02;
    const shallow = 0.65 * Math.exp(-((z + 3.0) ** 2) / 1.2) + 0.1 * Math.sin(x + z * 1.5) + 0.13;
    pos.setY(i, ripple);
    c.copy(deep).lerp(shoal, Math.max(0, shallow + ripple * 2.7));
    colors.push(c.r, c.g, c.b);
  }
  g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  g.computeVertexNormals();
  const water = mesh(
    parent,
    g,
    new T.MeshPhongMaterial({ vertexColors: true, specular: "#73968e", shininess: 82 }),
    0,
    0.3,
    0,
  );
  water.castShadow = false;
}
