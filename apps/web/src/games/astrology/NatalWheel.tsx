import { WheelDial,DialCompass } from "./WheelDial.js";
import { houseKeys } from "./DialIcons.js";
import { arrivalDelay } from "./chart-reveal.js";
import { BODIES,bodyName,type BodyId,type NatalChart } from "@catan/protocol/astrology";
import { bodyColor } from "./presentation.js";
import { describeFact } from "./facts.js";

export function NatalWheel({chart,selected,highlight,onSelect}:{chart:NatalChart;selected:BodyId|null;highlight:readonly string[];onSelect:(body:BodyId)=>void}){
  const asc=chart.angles.find(a=>a.angle==="ascendant")?.longitude??0;
  const hasHouses=chart.timePrecision==="exact";
  const landingRadius=hasHouses?147:174;
  const point=(longitude:number,radius:number)=>{const a=(longitude-asc+180)*Math.PI/180;return {x:310+radius*Math.cos(a),y:310-radius*Math.sin(a)};};
  const labelAngles=new Map<BodyId,number>();
  const sorted=[...chart.placements].sort((a,b)=>a.displayLongitude-b.displayLongitude);
  let last=-100;
  for(const p of sorted){const angle=Math.max(p.displayLongitude,last+15);labelAngles.set(p.body,angle);last=angle;}
  const spill=last-(sorted[0]!.displayLongitude+345);
  if(spill>0)for(const p of sorted)labelAngles.set(p.body,labelAngles.get(p.body)!-spill/2);
  const related=new Set(highlight);
  const placement=chart.placements.find(p=>p.body===selected);
  const visibleAspects=chart.aspects.filter(a=>related.size?related.has(a.id)||a.bodies.some(b=>related.has(`placement:${b}`)):selected?a.bodies.includes(selected):true);
  return <svg viewBox="0 0 620 620" className="block h-auto w-full overflow-visible" aria-label="个人本命星盘，可用下方行星按钮探索" data-natal-wheel>
    <WheelDial asc={asc} hasHouses={hasHouses} selectedSign={placement?.stable ? placement.signs[0] : undefined}/>
    <g className="wheel-houses">
    {hasHouses&&houseKeys.map(({icon:Icon,label},i)=>{
      const start=Math.floor(asc/30)*30+i*30,a=point(start,149),b=point(start,235),n=point(start+15,170);
      return <g key={label} role="img" aria-label={`第${i+1}宫 · ${label}`} data-house={i+1}>
        <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="#a8b9d1" strokeOpacity=".25"/>
        <g transform={`translate(${n.x} ${n.y})`} fill="#e6d4af">
          {placement?.house===i+1 && <rect x="-24" y="-15" width="49" height="30" rx="10" fill="#453d32" stroke="#f1ce94" strokeWidth="2"/>}
          <Icon x="-18" y="-10" width="20" height="20" color="#d1ba94" strokeWidth="2"/>
          <text x="10" y="1" textAnchor="middle" dominantBaseline="central" fontSize="15" fontWeight="500" className="max-md:[font-size:18px]">{i+1}</text>
        </g>
      </g>;
    })}
    </g>
    <g className="wheel-aspects">
    {visibleAspects.map(a=>{const first=chart.placements.find(p=>p.body===a.bodies[0])!,second=chart.placements.find(p=>p.body===a.bodies[1])!,p=point(first.displayLongitude,landingRadius-4),q=point(second.displayLongitude,landingRadius-4);return <line key={a.id} x1={p.x} y1={p.y} x2={q.x} y2={q.y} stroke={a.aspect==="square"||a.aspect==="opposition"?"#d99882":"#92bbd9"} pathLength="1" strokeWidth={related.has(a.id)||selected?2.7:1.9} strokeOpacity={related.has(a.id)||selected ? .96 : .72} data-fact-anchor={a.id}/>;})}
    </g>
    {chart.placements.map(p=>{const actual=point(p.displayLongitude,landingRadius),label=point(labelAngles.get(p.body)!,211),active=selected===p.body||related.has(p.id);return <g key={p.id} role="button" tabIndex={0} aria-label={`探索${describeFact(p)}`} onClick={()=>onSelect(p.body)} onKeyDown={event=>{if(event.key==="Enter"||event.key===" "){event.preventDefault();onSelect(p.body);}}} className="cursor-pointer outline-none [&:focus-visible_circle:last-of-type]:stroke-[#ffffff] [&:focus-visible_circle:last-of-type]:stroke-[3]" data-fact-anchor={p.id}>
      <line x1={actual.x} y1={actual.y} x2={label.x} y2={label.y} stroke={bodyColor[p.body]} strokeOpacity={active?.9:.35}/>
      <circle cx={actual.x} cy={actual.y} r={active?10:6.5} fill="#14263b" stroke={bodyColor[p.body]} strokeWidth="1.7"/>
      <circle data-landing={p.body} cx={actual.x} cy={actual.y} r={active?5:3} fill={bodyColor[p.body]}/>
      <circle className="wheel-arrival" style={{animationDelay:arrivalDelay(BODIES.findIndex(b=>b.id===p.body))+"ms"}} cx={actual.x} cy={actual.y} r="12" fill="none" stroke={bodyColor[p.body]} strokeWidth="3" opacity="0" pointerEvents="none"/>
      <circle cx={label.x} cy={label.y} r="24" fill={active?"#e9ce9f18":"transparent"} stroke={active?"#dfc292":"transparent"}/>
      <text x={label.x} y={label.y} textAnchor="middle" dominantBaseline="middle" fill={active?"#ffe4b7":"#e3eaf4"} fontSize="16" fontWeight={active?600:500} className="max-md:[paint-order:stroke] max-md:[stroke:#102034] max-md:[stroke-width:3px] max-md:[font-size:19px]">{bodyName(p.body)}</text>
    </g>;})}
    <DialCompass/>
    {chart.timePrecision!=="exact"&&<text x="310" y="364" fill="#bdcbe2" fontSize="16" textAnchor="middle">时段内的参考位置</text>}
    {chart.angles.filter(a=>a.angle==="ascendant").map(a=>{
      const p=point(a.longitude,279);
      return <text key={a.id} x={p.x} y={p.y} fill="#f0d2a4" stroke="#101f32" strokeWidth="4" paintOrder="stroke" fontSize="16" textAnchor="middle" dominantBaseline="middle">上升</text>;
    })}
  </svg>;
}
