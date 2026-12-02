import { BODIES, type BodyId } from "@catan/protocol/astrology";
import { bodyColor } from "./presentation.js";

const lead = 420, spacing = 105, transfer = 760;
export function arrivalDelay(index: number) { return lead + index * spacing + transfer; }

// Temporary screen-space paths connect projected scene bodies to calculated chart positions.
// They exist only for the reveal. Each frame follows the camera and the responsive SVG.
export function tracePlacements(overlay: SVGSVGElement, project: (body: BodyId) => {x:number;y:number}|null) {
  const ns="http://www.w3.org/2000/svg";
  const wheel=overlay.closest("main")?.querySelector("[data-natal-wheel]");
  if(!wheel)return ()=>{};
  const traces=BODIES.map(({id},index)=>{
    const anchor=wheel.querySelector<SVGCircleElement>(`[data-landing="${id}"]`)!;
    const group=document.createElementNS(ns,"g");
    const trail=document.createElementNS(ns,"path");
    trail.setAttribute("pathLength","1");trail.setAttribute("fill","none");
    trail.setAttribute("stroke",bodyColor[id]);trail.setAttribute("stroke-width","1.5");trail.setAttribute("stroke-linecap","round");
    const pulse=document.createElementNS(ns,"circle");pulse.setAttribute("fill","none");pulse.setAttribute("stroke",bodyColor[id]);
    const spark=document.createElementNS(ns,"circle");
    spark.setAttribute("r","2.4");spark.setAttribute("fill","#fff0d0");
    group.append(trail,pulse,spark);group.setAttribute("opacity","0");overlay.append(group);
    return {id,index,anchor,group,trail,pulse,spark};
  });
  const start=performance.now();
  let frame=0;
  function draw(now:number){
    const elapsed=now-start;
    for(const {id,index,anchor,group,trail,pulse,spark} of traces){
      const t=(elapsed-lead-index*spacing)/transfer;
      if(t<0||t>=1||!anchor){group.setAttribute("opacity","0");continue;}
      const from=project(id);
      if(!from){group.setAttribute("opacity","0");continue;}
      const bounds=anchor.getBoundingClientRect(),x=bounds.x+bounds.width/2,y=bounds.y+bounds.height/2;
      const bend=Math.min(70,Math.hypot(x-from.x,y-from.y)*.23);
      const controlX=(from.x+x)/2+bend,controlY=(from.y+y)/2-bend;
      trail.setAttribute("d",`M${from.x} ${from.y} Q${controlX} ${controlY} ${x} ${y}`);
      const head=t*t*(3-2*t),length=Math.min(.23,head);
      trail.setAttribute("stroke-dasharray",`0 ${head-length} ${length} 2`);
      const tip=trail.getPointAtLength(trail.getTotalLength()*head);
      spark.setAttribute("cx",String(tip.x));spark.setAttribute("cy",String(tip.y));
      pulse.setAttribute("cx",String(from.x));pulse.setAttribute("cy",String(from.y));pulse.setAttribute("r",String(4+12*t));
      pulse.setAttribute("opacity",String(Math.max(0,1-2*t)));
      group.setAttribute("opacity",String(Math.min(1,t*8,(1-t)*9)));
    }
    if(elapsed<arrivalDelay(traces.length-1))frame=requestAnimationFrame(draw);
    else overlay.replaceChildren();
  }
  frame=requestAnimationFrame(draw);
  return ()=>{cancelAnimationFrame(frame);overlay.replaceChildren();};
}
