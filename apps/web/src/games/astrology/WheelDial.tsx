import { SIGNS } from "@catan/protocol/astrology";

import { ZodiacFigure } from "./DialIcons.js";

const ink = { fire:"#d8a48a", earth:"#c8b88f", air:"#a6c3c9", water:"#9bb0d2" };
export function dialPoint(angle:number, radius:number) {
  const rad=angle*Math.PI/180;
  return {x:310+radius*Math.cos(rad),y:310-radius*Math.sin(rad)};
}
export function WheelDial({asc,hasHouses,selectedSign}:{asc:number;hasHouses:boolean;selectedSign: (typeof SIGNS)[number]["id"] | undefined}){
  return <g aria-hidden="true">
    <defs>
      <radialGradient id="dial-enamel" cx=".42" cy=".34"><stop stopColor="#223951"/><stop offset=".67" stopColor="#101f32"/><stop offset="1" stopColor="#071221"/></radialGradient>
      <linearGradient id="dial-brass" x2="1" y2=".8"><stop stopColor="#ae8156"/><stop offset=".3" stopColor="#f6dfaa"/><stop offset=".53" stopColor="#826447"/><stop offset=".78" stopColor="#d4b98d"/><stop offset="1" stopColor="#816246"/></linearGradient>
    </defs>
    <circle cx="310" cy="310" r="298" fill="url(#dial-enamel)" stroke="url(#dial-brass)" strokeWidth="4"/>
    <g className="wheel-rim">
      {[292,282,236,230,...(hasHouses?[192,148]:[176,168])].map(r=><circle key={r} cx="310" cy="310" r={r} fill="none" stroke="url(#dial-brass)" strokeWidth={r===236?2:1} opacity={r<=192?.55:.88}/>)}
      {Array.from({length:180},(_,i)=>{
        const a=dialPoint(i*2,290),b=dialPoint(i*2,i%5===0?282:286);
        return <line key={i} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="#e3c79c" opacity={i%5===0?.88:.47} strokeWidth={i%5===0?1.8:1}/>;
      })}
    </g>
    {SIGNS.map((sign,i)=>{
      const start=i*30-asc+180, mid=start+15;
      const a=dialPoint(start,281), b=dialPoint(start+30,281), c=dialPoint(start+30,237), d=dialPoint(start,237);
      const center=dialPoint(mid,259), radians=mid*Math.PI/180;
      // Place the pair along the sector, keeping both figure and Chinese name upright.
      const direction=Math.sin(radians)>=0?1:-1;
      const dx=direction*Math.sin(radians),dy=direction*Math.cos(radians);
      const figure={x:center.x-24*dx,y:center.y-24*dy};
      const label={x:center.x+18*dx,y:center.y+18*dy};
      return <g key={sign.id} data-zodiac={sign.id}>
        <path d={`M${a.x} ${a.y} A281 281 0 0 0 ${b.x} ${b.y} L${c.x} ${c.y} A237 237 0 0 1 ${d.x} ${d.y} Z`} fill={ink[sign.element]} fillOpacity={selectedSign===sign.id?.38:.13} stroke="#d7bc93" strokeWidth={selectedSign===sign.id?2.5:1} strokeOpacity={selectedSign===sign.id?1:.32}/>
        <g transform={`translate(${figure.x} ${figure.y})`} color={ink[sign.element]}>
          <circle r="18" fill="#122237" stroke="currentColor" strokeOpacity=".7" strokeWidth="1"/>
          <g transform="translate(-15 -15) scale(.94)"><ZodiacFigure sign={sign.id}/></g>
        </g>
        <text x={label.x} y={label.y} dominantBaseline="central" textAnchor="middle" fill="#f4e3c6" fontSize="15.5" fontWeight="500" className="max-md:[font-size:17px]">{sign.name}</text>
      </g>;
    })}
  </g>;
}

export function DialCompass(){
  return <g aria-hidden="true" transform="translate(310 310)" pointerEvents="none">
    <circle r="29" fill="#132338" stroke="#bea079"/><circle r="23" fill="none" stroke="#ad9776" opacity=".48"/>
    {Array.from({length:8},(_,i)=><g key={i} transform={`rotate(${i*45}) scale(${i%2?.62:1})`}>
      <path d="M0 -28L5 -6 0 0Z" fill="#dec39c"/><path d="M0 -28L-5 -6 0 0Z" fill="#876e51"/>
    </g>)}
    <circle r="4" fill="#ffe2ac"/>
  </g>;
}
