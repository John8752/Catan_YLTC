import { ASPECTS, BODIES, THEMES, bodyName, chartFacts, signName, type BodyId, type NatalChart, type ReadingTask } from "@catan/game-core/astrology";
import type { KnowledgeEntry, ReadingPacket, ReadingSource } from "@catan/protocol/astrology";

export const KNOWLEDGE_VERSION = "western-symbols-2026-12-02-v1";
export const PROMPT_VERSION = "warm-grounded-v2";
export const SOURCES: readonly ReadingSource[] = [
  { id: "faculty-introduction", title: "Faculty of Astrological Studies · Introducing Astrology", url: "https://astrology.org.uk/wordpress/wp-content/uploads/IntroducingAstrology.pdf" },
  { id: "astrodienst-houses", title: "Astrodienst · The Houses", url: "https://www.astro.com/astrology/in_house1_e.htm" },
  { id: "birth-chart-reading", title: "The Astrology Podcast · How to Read a Birth Chart", url: "https://www.youtube.com/watch?v=PF0xkRzJTRc" },
];
// Original concise paraphrases of traditional symbols, not copied site readings.
const bodyMeaning: Record<BodyId,string> = {
  sun:"主动认同的方向、自我表达、想投入生命力的事情。不能把太阳单项当作整个人格。",
  moon:"情绪反应、熟悉感、日常照顾与安定需要。不能由此断言童年或母亲的实际经历。",
  mercury:"思考、表达、学习与交换信息的方式，不等于智力高低。",
  venus:"欣赏、价值感、亲近与互惠的方式，不等于恋爱成败或伴侣身份。",
  mars:"行动、争取、冲突与边界的表达，不等于暴力或攻击性诊断。",
  jupiter:"扩展视野、学习机会、信念与成长的象征，不保证财富或好运。",
  saturn:"责任、限制、耐心与逐步掌握技能，不代表注定受苦。",
  uranus:"独立、变化与重新组织的象征；慢行星有明显世代背景，不能只凭落座声称独一无二。",
  neptune:"想象、理想、感受力与边界模糊的象征；慢行星落座具有世代背景，不作精神诊断。",
  pluto:"深度、控制感、放下与转变的象征；落座有世代背景，不推断创伤、灾难或死亡。",
};
const signMeaning = {
  aries:"直接发起、尝试与自主，可能需要给回应和协商留出空间。",
  taurus:"稳定、感官与持续投入，变化时可能更需要适应时间。",
  gemini:"好奇、交流与多角度，可能需要在信息之间建立连贯重点。",
  cancer:"归属、照顾与熟悉感，可能需要表达自己的需要与界限。",
  leo:"创造、表达与被看见，可能需要区分自我价值与外界赞许。",
  virgo:"辨识、改善与具体照料，可能需要给不完美留出位置。",
  libra:"协商、公平与相互回应，可能需要在关系中说出个人立场。",
  scorpio:"深入、信任与投入，可能需要给开放和掌控之间留出弹性。",
  sagittarius:"意义、探索与更广阔的可能，可能需要把愿景落到具体过程。",
  capricorn:"结构、承担与长程目标，可能需要为休息与求助留出空间。",
  aquarius:"独立思考、群体与新角度，可能需要把抽象理念连接到具体感受。",
  pisces:"想象、共感与流动，可能需要把个人界限说得更清楚。",
} as const;
const houses = ["自我呈现与进入环境的方式","资源、价值与拥有感","日常学习、沟通与近处环境","归属、私生活与内在基础","创造、玩心与自我表达","日常节奏、工作习惯与照料","一对一相处、协商与合作","共享资源、信任与深层交换","信念、学习与更远的视野","社会角色、责任与长期方向","社群、友谊与共同愿景","独处、幕后过程与内在空间"];
const aspectMeaning = {
  conjunction:"两项主题紧密结合，容易一起被体验；具体表现取决于两颗天体，不能自动断为好或坏。",
  sextile:"两项主题之间可能有可发展的协作空间，需要实际运用。",
  square:"两项主题可能产生摩擦与推动，适合描述不同需要怎样协调，不写成厄运。",
  trine:"两项主题可能较自然地配合，也可能因熟悉而少被主动察觉。",
  opposition:"两项主题可能呈现拉力与对照，适合探索如何容纳两端，不推断关系必然冲突。",
} as const;

export function chartLimits(chart: NatalChart): readonly string[] {
  const limits = ["本命盘采用回归黄道、整宫制；相位最大容许度 6°。传统象征解读用于自我探索，不能验证个人经历或预测未来。"];
  if(chart.timePrecision!=="exact") limits.push("出生时间未精确确定：不解读上升、宫位或精确度数；图上天体为参考位置。仅使用整个时段内保守稳定的落座和相位。");
  const uncertain=chart.placements.filter(p=>!p.stable).map(p=>bodyName(p.body));
  if(uncertain.length) limits.push(`${uncertain.join("、")}的落座存在边界可能，本次不对这些落座作确定解读。`);
  return limits;
}

export function buildReadingPacket(chart: NatalChart, task: ReadingTask): ReadingPacket {
  const theme=THEMES.find(t=>t.id===task);
  const selected: readonly BodyId[] = task==="overview" ? BODIES.map(b=>b.id) : theme ? theme.bodies : [task as BodyId];
  const relatedBodies=new Set<BodyId>([...selected,"sun","moon"]);
  for(const aspect of chart.aspects)if(aspect.bodies.some(b=>selected.includes(b)))aspect.bodies.forEach(b=>relatedBodies.add(b));
  const facts=chartFacts(chart).filter(f=> f.kind==="placement" ? f.stable && relatedBodies.has(f.body) : f.kind==="angle" ? true : f.bodies.some(b=>selected.includes(b)))
    .map(f=> {
      if(f.kind!=="placement")return f;
      const { displayLongitude: _reference, ...safe }=f;
      return safe;
    });
  const knowledge: KnowledgeEntry[]=[];
  for(const fact of facts){
    if(fact.kind==="placement"){
      const sign=fact.signs[0]!;
      knowledge.push({id:`K:${fact.id}`,factIds:[fact.id],text:`${bodyName(fact.body)}的主题：${bodyMeaning[fact.body]} ${signName(sign)}的表达方式：${signMeaning[sign]}${fact.house===null?"":` 第${fact.house}宫涉及${houses[fact.house-1]}。`}`,sourceIds:["faculty-introduction",...(fact.house===null?[]:["astrodienst-houses"])]});
    }else if(fact.kind==="aspect"){
      knowledge.push({id:`K:${fact.id}`,factIds:[fact.id],text:`${bodyName(fact.bodies[0])}与${bodyName(fact.bodies[1])}形成${ASPECTS.find(a=>a.id===fact.aspect)!.name}。${bodyMeaning[fact.bodies[0]]} ${bodyMeaning[fact.bodies[1]]} ${aspectMeaning[fact.aspect]}`,sourceIds:["faculty-introduction","birth-chart-reading"]});
    }else{
      knowledge.push({id:`K:${fact.id}`,factIds:[fact.id],text:`${fact.angle==="ascendant"?"上升：进入环境与外在呈现的象征，不等于他人实际评价":"中天：社会方向与承担角色的象征，不保证职业与地位"}。${signName(fact.sign)}：${signMeaning[fact.sign]}`,sourceIds:["faculty-introduction","astrodienst-houses"]});
    }
  }
  return {schemaVersion:1,profile:chart.profile,knowledgeVersion:KNOWLEDGE_VERSION,promptVersion:PROMPT_VERSION,task,focusBodyIds:selected,timePrecision:chart.timePrecision,facts,knowledge,limits:chartLimits(chart),sources:SOURCES};
}

export function hasTaskEvidence(packet:ReadingPacket):boolean{
  return packet.facts.some(f=>f.kind==="placement"?packet.focusBodyIds.includes(f.body):f.kind==="aspect"&&f.bodies.some(b=>packet.focusBodyIds.includes(b)));
}
