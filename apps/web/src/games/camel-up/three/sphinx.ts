import * as THREE from "three";
import { clay, pebble, roundBox, solid, tube } from "./models.js";
/** Original carved limestone lion body and human face, rather than a billboard/model download. */
export function makeSphinx(parent: THREE.Object3D, stone: THREE.Material, lightStone: THREE.Material) {
  const statue = new THREE.Group(); statue.name = "sphinx"; parent.add(statue);
  statue.position.set(-3.2, .18, -1.85); statue.rotation.y = .1; statue.scale.setScalar(.82);
  const groove = clay("#8f7757", 1), recess = clay("#78674f", 1);
  roundBox(statue, [1.95, .16, 4.5], stone, [0, .06, .2], .05);
  pebble(statue, stone, [0, .62, -.58], [.73, .54, 1.39]);
  for (const side of [-1, 1]) {
    pebble(statue, stone, [side * .48, .5, -1.32], [.35, .42, .62]);
    roundBox(statue, [.39, .31, 1.86], lightStone, [side * .43, .24, 1.13], .13);
    pebble(statue, lightStone, [side * .43, .3, 1.98], [.24, .15, .29]);
    for (let i = -1; i <= 1; i++) tube(statue, [[side * .43 + i * .1, .39, 2.02], [side * .43 + i * .1, .32, 2.19]], .009, groove);
  }
  pebble(statue, stone, [0, .95, .35], [.6, .66, .64]);
  pebble(statue, lightStone, [0, 1.35, .56], [.31, .48, .32]);
  // Nemes: broad swept side panels framing a narrow human face.
  for (const side of [-1, 1]) {
    const outline = new THREE.Shape(); outline.moveTo(.16, 2.37); outline.lineTo(.44, 2.3);
    outline.quadraticCurveTo(.64, 2.01, .66, 1.42); outline.lineTo(.29, 1.36);
    outline.lineTo(.23, 1.73); outline.closePath();
    const panel = solid(statue, new THREE.ExtrudeGeometry(outline, { depth: .32, bevelEnabled: true, bevelSize: .025, bevelThickness: .025, bevelSegments: 2, steps: 1 }), lightStone, [0, 0, .65]);
    panel.scale.x = side;
    for (let i = 0; i < 8; i++) {
      const y = 1.48 + i * .095, width = .62 - i * .018;
      tube(statue, [[side * .31, y, .995], [side * width, y + .02, .995]], .012, groove);
    }
  }
  const profile = [[0,-.38],[.12,-.38],[.19,-.3],[.25,-.12],[.28,.1],[.27,.29],[.21,.4],[0,.44]].map(([r,y])=>new THREE.Vector2(r!,y!));
  solid(statue, new THREE.LatheGeometry(profile, 28), lightStone, [0,1.92,.8], [1,1,.9]);
  for (const side of [-1, 1]) {
    tube(statue, [[side * .07, 2.02, 1.012], [side * .16, 2.04, 1.019], [side * .23, 2.0, .994]], .022, lightStone);
    tube(statue, [[side * .08, 1.97, 1.025], [side * .16, 1.965, 1.044], [side * .22, 1.97, 1.014]], .013, recess);

  }
  const nose = new THREE.BufferGeometry();
  nose.setAttribute("position", new THREE.Float32BufferAttribute([
    -.035,2.02,1.025, .035,2.02,1.025, .065,1.81,1.12,
    -.035,2.02,1.025, .065,1.81,1.12, -.065,1.81,1.12,
    -.035,2.02,1.025, -.065,1.81,1.12, -.07,1.8,1.015,
    .035,2.02,1.025, .07,1.8,1.015, .065,1.81,1.12,
    -.07,1.8,1.015, -.065,1.81,1.12, .065,1.81,1.12,
    -.07,1.8,1.015, .065,1.81,1.12, .07,1.8,1.015,
  ],3));nose.setIndex(Array.from({length:6},(_,i)=>[i*3,i*3+2,i*3+1]).flat());nose.computeVertexNormals();solid(statue,nose,lightStone,[0,0,0]);
  tube(statue, [[-.12, 1.7, 1.049], [0, 1.687, 1.088], [.12, 1.7, 1.049]], .012, recess);
  pebble(statue, lightStone, [0, 1.62, 1.015], [.12, .06, .06]);
  roundBox(statue, [.12, .34, .12], stone, [0, 1.46, 1.03], .025);
  // Eroded brow band and cobra ridge, entirely sandstone.
  tube(statue, [[-.29, 2.18, .84], [0, 2.24, 1.015], [.29, 2.18, .84]], .035, stone);
  pebble(statue, stone, [0, 2.22, 1.01], [.035, .1, .035]);
  tube(statue, [[.61, .32, -1.6], [.83, .24, -1.34], [.87, .22, -.65], [.79, .25, -.3]], .075, stone);
  return statue;
}
