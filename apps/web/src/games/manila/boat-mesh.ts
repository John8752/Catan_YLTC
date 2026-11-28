import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

// The hull, straps and cargo always move together. Bake their local transforms and colours
// once so each boat costs one draw in the colour pass and one in the shadow pass.
export function batchBoat(group: T.Group) {
  const parts: T.BufferGeometry[] = [];
  const old = group.children.filter(
    (o): o is T.Mesh<T.BufferGeometry, T.MeshStandardMaterial> => o instanceof T.Mesh,
  );
  for (const part of old) {
    part.updateMatrix();
    const g = part.geometry.index ? part.geometry.toNonIndexed() : part.geometry.clone();
    g.applyMatrix4(part.matrix);
    g.deleteAttribute("uv");
    g.clearGroups();
    if (!g.hasAttribute("color")) {
      const cols = new Float32Array(g.getAttribute("position").count * 3);
      for (let i = 0; i < cols.length; i += 3) part.material.color.toArray(cols, i);
      g.setAttribute("color", new T.BufferAttribute(cols, 3));
    }
    parts.push(g);
  }
  const merged = mergeGeometries(parts);
  parts.forEach((p) => p.dispose());
  if (!merged) return;
  for (const p of old) {
    group.remove(p);
    p.geometry.dispose();
    p.material.dispose();
  }
  const boat = new T.Mesh(
    merged,
    new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: 0.76 }),
  );
  boat.castShadow = boat.receiveShadow = true;
  group.add(boat);
}
