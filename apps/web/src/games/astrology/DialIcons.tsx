import { BookOpen, Compass, Flag, Gem, Handshake, House, KeyRound, Leaf, MoonStar, Palette, UserRound, UsersRound } from "lucide-react";
import type { BodyId, SIGNS } from "@catan/protocol/astrology";
type SignId = (typeof SIGNS)[number]["id"];

// Small engraved figures. Each has one identifying silhouette and a spare interior cut.
const zodiac:Record<SignId,string>={
  aries:"M11 15C7 18 2 15 3 9s9-7 11-1m6 7c5 3 10 0 9-6s-9-7-11-1M10 10l2 12 4 5 4-5 2-12M12 15l2 1m6-1-2 1",
  taurus:"M3 4c0 8 5 10 10 9m16-9c0 8-5 10-10 9M6 15l5-3h10l5 3-4 3-2 7-4 2-4-2-2-7z",
  gemini:"M12 17c-3 0-5-2-5-5V9a5 5 0 0 1 10 0v3l-2 2v3m4-12c4 0 6 2 6 6v2l2 3-3 1v4h-4M3 26c0-6 4-9 10-9l4 3 3 6m1-4c4 0 6 2 7 4",
  cancer:"M9 17q1-6 7-6t7 6q-1 6-7 6t-7-6ZM9 16 5 13 3 8l4 2 2-5 2 5-3 3m15 3 4-3 2-5-4 2-2-5-2 5 3 3M9 19l-5 2m7 1-4 4m16-7 5 2m-7 1 4 4",
  leo:"M16 3l4 2 4 1 1 4 3 4-2 4-1 5-5 2-4 4-4-4-5-2-1-5-2-4 3-4 1-4 4-1zM10 12l3 2m9-2-3 2m-5 3 2 3 2-3m-2 3v2",
  virgo:"M7 28 22 5m-5 10q-8 1-7-7 7 0 7 7Zm-4 6q-8 1-8-7 7 0 8 7Zm5-7q0-7 9-7 0 7-9 7Zm-4 7q2-8 10-6-1 7-10 6Zm6-13q-1-5 4-7 2 4-2 8",
  libra:"M16 5v21m-7 1h14M4 11l12-3 12 3M6 12l-4 8h8zm20 0-4 8h8z",
  scorpio:"M11 21c4 5 12 6 15 1 4-6-3-8-1-12l3-4-6 2m-6 14 4-1M7 13l7 2 2 6-4 2-7-6zM7 14l-4-3V6l3 3 3-4 1 5-2 3m5 2 3-5 3-1m-8 10-2 5m-2-8-4 2",
  sagittarius:"M4 27 25 6m-7 0 8-1-1 8M5 7c12-4 24 9 20 20L5 7Zm-1 17 1 3 3 1",
  capricorn:"M7 18l4-6 4-2C6 11 5 3 12 3q-3 5 7 5c2-6 9-5 9-2q-5 0-6 7l-1 7q5 2 7-3 1 9-8 10-5-1-7-6l-3-1-3 1zM14 14h1",
  aquarius:"M5 15c3-2 5-5 7-9l-1-3 9 3-3 2-1 4c7 4 3 12-3 12-5 0-8-4-8-9Zm13-5q9 0 6 6-1 2-5 2M2 27q3-3 6 0t6 0m3 1q3-3 6 0t6 0",
  pisces:"M3 10q7-9 17 0-9 9-17 0Zm17 0 6-5v10zM29 22q-7-9-17 0 9 9 17 0Zm-17 0-6-5v10z",
};
export function ZodiacFigure({sign}:{sign:SignId}){
  return <path d={zodiac[sign]} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"/>;
}

// These pictograms are a visual key to house topics; house order comes from the chart.
export const houseKeys=[
  {icon:UserRound,label:"自我呈现",scene:"初到一个新环境时"},
  {icon:Gem,label:"价值与资源",scene:"决定把时间和钱花在哪里时"},
  {icon:BookOpen,label:"沟通与学习",scene:"和别人交流想法时"},
  {icon:House,label:"家与归属",scene:"在熟悉的家中"},
  {icon:Palette,label:"创造与玩心",scene:"投入一项爱好时"},
  {icon:Leaf,label:"日常与照料",scene:"安排日常生活时"},
  {icon:Handshake,label:"伙伴与合作",scene:"与人结伴做事时"},
  {icon:KeyRound,label:"信任与共享",scene:"和别人分享重要的东西时"},
  {icon:Compass,label:"远行与探索",scene:"接触陌生的文化或观念时"},
  {icon:Flag,label:"事业与责任",scene:"承担一项长期任务时"},
  {icon:UsersRound,label:"朋友与社群",scene:"和一群朋友相处时"},
  {icon:MoonStar,label:"独处与内省",scene:"独自安静下来时"},
] as const;

const planetMarks:Record<BodyId,string>={
  sun:"M12 3a9 9 0 1 0 .01 0M12 10a2 2 0 1 0 .01 0",
  moon:"M17 3a9.5 9.5 0 1 0 1 17A10 10 0 0 1 17 3Z",
  mercury:"M6 2q6 7 12 0M12 6a5.5 5.5 0 1 0 .01 0M12 17v5m-4-3h8",
  venus:"M12 2a6.4 6.4 0 1 0 .01 0M12 15v7m-4-3h8",
  mars:"M9 9a6.5 6.5 0 1 0 .01 0m5 1 7-7m-6 0h6v6",
  jupiter:"M5 5c5 1 4 7-2 10h17m-5-13v20",
  saturn:"M8 2v19M4 6h9M8 14c5-8 14-4 9 2-4 5-3 7 1 6",
  uranus:"M4 4v10m16-10v10M4 9h16M12 3v13m0 0a3.2 3.2 0 1 0 .01 0",
  neptune:"M4 4c0 14 16 14 16 0M12 2v20m-4-4h8",
  pluto:"M12 2a3 3 0 1 0 .01 0M5 7a7 7 0 0 0 14 0m-7 7v8m-4-4h8",
};
export function PlanetMark({body}:{body:BodyId}){
  return <svg aria-hidden="true" viewBox="0 0 24 24" className="size-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={planetMarks[body]}/></svg>;
}
