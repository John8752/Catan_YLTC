import type { BirthPlace } from "@catan/protocol/astrology";
import data from "./places.json" with { type: "json" };

export const PLACES: readonly BirthPlace[] = data;
export const placeById = new Map(PLACES.map(p=>[p.id,p]));
export function searchPlaces(query:string):readonly BirthPlace[]{
  const normalized=query.trim().replace(/[\s·]/g,"");
  if(!normalized)return ["北京市","上海市","广州市","成都市","武汉市","杭州市"].flatMap(name=>{
    const found=PLACES.find(p=>p.label.endsWith(name));return found?[found]:[];
  });
  const terms=query.trim().split(/[\s·]+/).filter(Boolean);
  return PLACES.filter(p=>terms.every(term=>p.label.includes(term))).sort((a,b)=>a.label.length-b.label.length).slice(0,15);
}
