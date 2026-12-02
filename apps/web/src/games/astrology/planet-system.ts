import * as THREE from "three";
import { bodyColor, bodyTexture } from "./presentation.js";
import type { BodyId } from "@catan/protocol/astrology";

export type Destination = BodyId | "earth";
// Compressed exhibition orbits. The natal wheel owns the dated astronomical positions.
const stations: [Destination, number, number, number][] = [
  ["sun",0,0,2.3], ["mercury",5.2,2.5,.54], ["venus",8.2,.94,.83],
  ["earth",12,2.08,1], ["moon",0,0,.54], ["mars",16,-.2,.79],
  ["jupiter",22,1.13,2.15], ["saturn",31,.41,1.68], ["uranus",39,1.58,1.24],
  ["neptune",47,.08,1.18], ["pluto",55,.85,.48],
];

export function buildSystem(scene: THREE.Scene, texture: (file:string)=>THREE.Texture) {
  const bodies = new Map<Destination, THREE.Mesh<THREE.SphereGeometry,THREE.MeshStandardMaterial>>();
  const paths = new THREE.Group();
  scene.add(paths);
  const lineMaterial = new THREE.LineBasicMaterial({color:0x96a6c0,transparent:true,opacity:.22,depthWrite:false});
  for (const [id, orbit, angle, radius] of stations) {
    const name = id === "earth" ? "earth" : bodyTexture[id];
    const map = name ? texture(name+".jpg") : null;
    const material = new THREE.MeshStandardMaterial({map, color: map ? 0xffffff : bodyColor.pluto, roughness:1});
    if (id === "sun") { material.emissive.set(0xffe3a9); material.emissiveMap=map; material.emissiveIntensity=1.3; }
    const body = new THREE.Mesh(new THREE.SphereGeometry(radius,56,36),material);
    body.position.set(orbit*Math.cos(angle),0,orbit*Math.sin(angle));
    if(id==="moon")body.position.copy(bodies.get("earth")!.position).add(new THREE.Vector3(2.35,.38,1.4));
    body.rotation.y=angle; body.rotation.z=id==="uranus"?1.65:.12;
    bodies.set(id,body); scene.add(body);
    if(orbit){
      const points=Array.from({length:256},(_,i)=>new THREE.Vector3(orbit*Math.cos(i*Math.PI/128),-.03,orbit*Math.sin(i*Math.PI/128)));
      paths.add(new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(points),lineMaterial));
    }
    if(id==="saturn"){
      const ring=new THREE.RingGeometry(radius*1.23,radius*2.22,160);
      const pos=ring.attributes.position!,uv=ring.attributes.uv!;
      for(let i=0;i<pos.count;i++)uv.setXY(i,(Math.hypot(pos.getX(i),pos.getY(i))/radius-1.23)/.99,.5);
      const rings=new THREE.Mesh(ring,new THREE.MeshStandardMaterial({map:texture("saturn-ring.png"),transparent:true,depthWrite:false,side:THREE.DoubleSide,roughness:1}));
      rings.rotation.set(-1.27,.1,.38);body.add(rings);
    }
  }
  const marker=new THREE.Mesh(new THREE.SphereGeometry(.018,12,8),new THREE.MeshBasicMaterial({color:0xffdeb0}));
  bodies.get("earth")!.add(marker);marker.visible=false;
  return {bodies,paths,marker};
}
