import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import type { BodyId, BirthPlace } from "@catan/protocol/astrology";
import { buildSystem, type Destination } from "./planet-system.js";

export interface UniverseView {
  stage:"entry"|"birth"|"chart"; focus:BodyId|null; place:BirthPlace|null; moving:boolean; travel:boolean;
}
export interface UniverseHandle {update(view:UniverseView):void; reset():void; dispose():void; project(id:BodyId):{x:number;y:number}|null}

export function createUniverse(canvas:HTMLCanvasElement, initial:UniverseView, onFailure:()=>void, onPick:(id:BodyId)=>void):UniverseHandle {
  const renderer=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:"low-power"});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio,1.6));
  renderer.toneMapping=THREE.ACESFilmicToneMapping;
  const scene=new THREE.Scene(), camera=new THREE.PerspectiveCamera(43,1,.04,650);
  const controls=new OrbitControls(camera,canvas);
  controls.enablePan=false; controls.rotateSpeed=.65; controls.zoomSpeed=.85;
  const loader=new THREE.TextureLoader(), textures=new Map<string,THREE.Texture>();
  let disposed=false, view=initial, frame=0, last=0;
  function texture(file:string){
    const cached=textures.get(file); if(cached)return cached;
    const map=loader.load("/games/astrology/"+file,()=>{if(disposed)map.dispose();});
    map.colorSpace=THREE.SRGBColorSpace; textures.set(file,map);return map;
  }
  const sky=new THREE.Mesh(new THREE.SphereGeometry(380,48,32), new THREE.MeshBasicMaterial({map:texture("stars_milky_way.jpg"),side:THREE.BackSide,color:0xadb6cb}));
  sky.rotation.set(.4,2.4,.2);scene.add(sky);
  const {bodies,paths,marker}=buildSystem(scene,texture);
  scene.add(new THREE.HemisphereLight(0xe1ebff,0x9391a5,.68));
  const light=new THREE.DirectionalLight(0xffead1,2.55);
  light.position.set(-35,22,32);scene.add(light);
  let flight: {from:THREE.Vector3;look:THREE.Vector3; to:THREE.Vector3;target:THREE.Vector3;lift:number;start:number;duration:number}|null=null;
  function destination(v:UniverseView):Destination|null{
    if(v.stage==="entry")return null;
    if(v.stage==="birth")return "earth";
    return v.focus;
  }
  function frameDestination(animate:boolean){
    const id=destination(view),body=id?bodies.get(id)!:null;
    const radius=body?.geometry.parameters.radius??1;
    const entry=view.stage==="entry";
    const target=body?body.position.clone():entry?new THREE.Vector3():new THREE.Vector3(8,0,9);
    const offset=new THREE.Vector3(.35,.42,1).normalize();
    // A view looking back along the orbital plane keeps other worlds in depth.
    if(body && view.stage==="chart")offset.copy(body.position).setY(0).normalize().add(new THREE.Vector3(.24,.32,.52)).normalize();
    // A sphere occupies about a quarter of the shorter frame dimension on arrival.
    // Give Saturn's rings extra space while keeping manual zoom available.
    const bodyDistance=radius*(id==="saturn"?14:10)*Math.max(1,1/camera.aspect);
    const systemDistance=entry?Math.max(115,145/camera.aspect):Math.max(70,57/camera.aspect);
    const distance=body?bodyDistance:systemDistance;
    if(entry){
      // Compose the system above the welcome copy on phones and to its right on desktop.
      if(camera.aspect<1)target.y-=distance*.17;
      else target.x-=distance*camera.aspect*.12;
    }else if(view.stage==="birth"){
      if(camera.aspect<1)target.y-=radius*1.3;
      else target.x-=radius*1.8;
    }
    const to=target.clone().addScaledVector(body?offset:new THREE.Vector3(.16,.64,1).normalize(),distance);
    const span=camera.position.distanceTo(to);
    controls.minDistance=animate ? .2 : radius*1.35; controls.maxDistance=Math.max(240,distance*1.25);
    if(animate && view.travel && span>.1){
      flight={from:camera.position.clone(),look:controls.target.clone(),to,target,lift:Math.min(24,4+span*.32),start:performance.now(),duration:Math.min(2200,1150+span*13)};
      canvas.dataset.cameraPhase="flight";
    }else{
      flight=null;camera.position.copy(to);controls.target.copy(target);controls.update();
      controls.minDistance=body?radius*1.35:4;canvas.dataset.cameraPhase="settled";
    }
    canvas.dataset.destination=id??"system";
  }
  function update(next:UniverseView){
    const changed=next.stage!==view.stage||destination(next)!==destination(view);
    view=next; paths.visible=next.stage!=="birth";marker.visible=next.stage==="birth"&&!!next.place;
    if(marker.visible && next.place){
      const lat=THREE.MathUtils.degToRad(next.place.latitude),lon=THREE.MathUtils.degToRad(next.place.longitude);
      marker.position.set(-Math.cos(lat)*Math.cos(lon),Math.sin(lat),Math.cos(lat)*Math.sin(lon)).multiplyScalar(1.01);
      bodies.get("earth")!.rotation.y=lon-Math.PI/2;
    }
    if(changed||(!next.travel&&flight))frameDestination(changed);
  }
  function resize(){
    const width=canvas.clientWidth,height=canvas.clientHeight;if(!width||!height)return;
    renderer.setSize(width,height,false);camera.aspect=width/height;camera.updateProjectionMatrix();
    // React changes the canvas rectangle on reveal. Retarget the current flight
    // from its present pose instead of snapping to the overview on resize.
    frameDestination(flight!==null);
  }
  function draw(now:number){
    frame=requestAnimationFrame(draw);if(document.hidden||now-last<30)return;
    const dt=Math.min((now-last)/1000,.08);last=now;
    if(flight){
      const t=Math.min(1,(now-flight.start)/flight.duration);
      const s=t*t*(3-2*t);
      camera.position.lerpVectors(flight.from,flight.to,s);
      camera.position.y+=Math.sin(Math.PI*s)*flight.lift;
      controls.target.lerpVectors(flight.look,flight.target,s);
      if(t===1){flight=null;frameDestination(false);}
    }
    controls.autoRotate=!flight&&view.moving;controls.autoRotateSpeed=.48;
    controls.update(dt);sky.position.copy(camera.position);renderer.render(scene,camera);
  }
  const down=new THREE.Vector2(),ray=new THREE.Raycaster();
  function press(e:PointerEvent){down.set(e.clientX,e.clientY);}
  function pick(e:PointerEvent){
    if(view.stage!=="chart"||Math.hypot(e.clientX-down.x,e.clientY-down.y)>4)return;
    const box=canvas.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2((e.clientX-box.left)/box.width*2-1,1-(e.clientY-box.top)/box.height*2),camera);
    const hit=ray.intersectObjects([...bodies.values()],false)[0];
    for(const [id,body] of bodies)if(id!=="earth"&&body===hit?.object)onPick(id);
  }
  function interrupt(){if(flight){flight=null;canvas.dataset.cameraPhase="manual";}}
  controls.addEventListener("start",interrupt);
  function lost(event:Event){event.preventDefault();if(!disposed)onFailure();}
  canvas.addEventListener("webglcontextlost",lost);canvas.addEventListener("pointerdown",press);canvas.addEventListener("pointerup",pick);
  const observer=new ResizeObserver(resize);observer.observe(canvas);
  update(initial);resize();frame=requestAnimationFrame(draw);
  const projected=new THREE.Vector3();
  return {update, reset(){frameDestination(true);},project(id){
    projected.copy(bodies.get(id)!.position).project(camera);
    if(Math.abs(projected.x)>1||Math.abs(projected.y)>1||Math.abs(projected.z)>1)return null;
    const rect=canvas.getBoundingClientRect();
    return {x:rect.left+(projected.x+1)*rect.width/2,y:rect.top+(1-projected.y)*rect.height/2};
  }, dispose(){
    disposed=true;cancelAnimationFrame(frame);observer.disconnect();controls.dispose();
    canvas.removeEventListener("webglcontextlost",lost);canvas.removeEventListener("pointerdown",press);canvas.removeEventListener("pointerup",pick);
    scene.traverse(object=>{if(object instanceof THREE.Mesh||object instanceof THREE.Line){object.geometry.dispose();const materials=Array.isArray(object.material)?object.material:[object.material];materials.forEach(m=>m.dispose());}});
    textures.forEach(t=>t.dispose());renderer.dispose();
  }};
}
