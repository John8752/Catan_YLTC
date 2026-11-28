import * as THREE from "three";
import { clay, roundBox, solid } from "./models.js";
import { sandstone } from "./stone.js";
import { makeSphinx } from "./sphinx.js";
export function makeDesert(parent: THREE.Object3D) {
  const sand = sandstone("#cfb58a"), cutStone = sandstone("#b59b71"), paleStone = sandstone("#d7c3a0");
  roundBox(parent, [14.6, .42, 16.2], sandstone("#8c785e"), [0, -.39, 0], .18);
  const surface = new THREE.PlaneGeometry(14.35, 15.95, 72, 80); surface.rotateX(-Math.PI / 2);
  const points = surface.getAttribute("position");
  for (let i = 0; i < points.count; i++) {
    const x = points.getX(i), z = points.getZ(i);
    const ridge = Math.sin(x * 9 + z * 2.2 + Math.sin(z * .7)) * .012;
    const dunes = Math.sin(x * .78 + z * .34) * Math.cos(z * .82) * .04;
    points.setY(i, .13 + ridge + dunes);
  }
  surface.computeVertexNormals(); solid(parent, surface, sand, [0, 0, 0]);
  const pyramid = new THREE.Group(); pyramid.name = "weathered-pyramid"; parent.add(pyramid);
  const courses = [sandstone("#c8ad82"), sandstone("#bda17a"), sandstone("#d0b990")];
  for (let i = 0; i < 18; i++) {
    const bottom = (4.5 - i * .245) / Math.SQRT2, top = Math.max(.035, 4.5 - (i + 1) * .245) / Math.SQRT2;
    const course = solid(pyramid, new THREE.CylinderGeometry(top, bottom, .184, 4, 1), courses[i % courses.length]!, [.3, .25 + i * .19, -.5]);
    course.rotation.y = Math.PI / 4;
  }
  // Recessed entrance on the south face and low worn stairs; same opening used by the die.
  roundBox(parent, [.67, .73, .15], clay("#5e5140", 1), [.3, .54, 1.73], .015);
  for (const x of [-.11, .71]) roundBox(parent, [.17, .83, .28], cutStone, [x, .54, 1.72], .015);
  roundBox(parent, [1.0, .16, .32], cutStone, [.3, .99, 1.72], .015);
  for (let i = 0; i < 4; i++) roundBox(parent, [1.12, .14, .42], cutStone, [.3, .17 + i * .12, 2.9 - i * .36], .025);
  makeSphinx(parent, cutStone, paleStone);
  // Low, eroded boulders at the edge, outside numbered race spaces.
  for (let i = 0; i < 12; i++) {
    const angle = i * 2.399, x = Math.cos(angle) * 6.8, z = Math.sin(angle) * 7.55;
    const geometry = new THREE.IcosahedronGeometry(.16 + (i % 3) * .07, 1);
    const rock = solid(parent, geometry, i % 2 ? cutStone : paleStone, [x, .19, z]);
    rock.scale.set(1.8, .6, 1); rock.rotation.set(i, i * .7, .1);
  }
  return pyramid;
}
