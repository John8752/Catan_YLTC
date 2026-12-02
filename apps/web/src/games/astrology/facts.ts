import { ASPECTS,bodyName,signName,type ChartFact } from "@catan/protocol/astrology";
type Placement = Omit<Extract<ChartFact,{kind:"placement"}>,"displayLongitude">;
export function describeSignPosition(fact: Placement): string {
  return `${fact.signs.map(signName).join(" / ")}${fact.stable?"":"（待确定）"}${fact.longitude===null?"":` ${(fact.longitude%30).toFixed(1)}°`}`;
}
export function describeFact(fact:ChartFact|Omit<Extract<ChartFact,{kind:"placement"}>,"displayLongitude">):string{
  if(fact.kind==="placement")return `${bodyName(fact.body)} · ${describeSignPosition(fact)}${fact.house===null?"":` · 第 ${fact.house} 宫`}`;
  if(fact.kind==="angle")return `${fact.angle==="ascendant"?"上升":"中天"} · ${signName(fact.sign)} ${(fact.longitude%30).toFixed(1)}°`;
  return `${bodyName(fact.bodies[0])}与${bodyName(fact.bodies[1])} · ${ASPECTS.find(a=>a.id===fact.aspect)!.name}${fact.orb===null?"":` · 容许度 ${fact.orb.toFixed(1)}°`}`;
}
