import { BODIES, type BodyId, type NatalChart, type PlacementFact } from "@catan/protocol/astrology";
import { ChartGuide } from "./ChartGuide.js";
import { houseKeys } from "./DialIcons.js";
import { describeSignPosition } from "./facts.js";

const questions: Record<BodyId, string> = {
  sun: "你最想展现自己哪一面？",
  moon: "哪些小事会让你安心？",
  mercury: "你会怎样把想法说清楚？",
  venus: "什么让你感到亲切、值得珍惜？",
  mars: "你愿意为哪件事主动迈出一步？",
  jupiter: "有什么新可能让你想试一试？",
  saturn: "什么值得你花时间慢慢做好？",
  uranus: "你想试试哪些不同的做法？",
  neptune: "你心里会浮现怎样的理想画面？",
  pluto: "你想放下哪些旧习惯？",
};

const signStyle: Record<PlacementFact["signs"][number], string> = {
  aries:"直接尝试", taurus:"稳步积累", gemini:"好奇交流", cancer:"照顾与联结",
  leo:"热情表达", virgo:"留心细节", libra:"协商与平衡", scorpio:"深入探究",
  sagittarius:"探索可能", capricorn:"规划与承担", aquarius:"独立思考", pisces:"想象与共情",
};

export function PlanetCaption({ chart, placement }: { chart: NatalChart; placement: PlacementFact | undefined }) {
  const body = BODIES.find(item => item.id === placement?.body);
  const house = placement?.house ? houseKeys[placement.house - 1] : undefined;
  const HouseIcon = house?.icon;
  const style = placement?.stable && placement.signs.length === 1 ? signStyle[placement.signs[0]!] : null;
  const reflection = placement && house ? house.scene + "，" + questions[placement.body] : null;
  return <div data-observation-title
    className="pointer-events-none relative z-10 flex w-full max-w-md shrink-0 items-center justify-between gap-1 px-2 md:absolute md:bottom-[max(5rem,10dvh)] md:left-[46%] md:block md:w-fit md:max-w-[48%] md:p-0">
    <div aria-live="polite" aria-atomic="true" className="min-w-0">
    <h2 key={body?.id ?? "panorama"} className="star-step-title m-0 text-base font-semibold text-[#f2e4cf] md:text-xl md:font-medium lg:text-4xl">
      {body?.name ?? "点选一颗行星"}
      {body && <span className="ml-2 text-sm font-normal text-[#e6d4af]">{body.theme}</span>}
    </h2>
    {placement ? <>
      <p className="m-0 text-caption leading-5 tabular-nums text-[#c7d2e3] md:text-xs">
        {describeSignPosition(placement)}
        {house && ` · 第 ${placement.house} 宫`}
        {house && HouseIcon && <span className="ml-1 inline-flex items-center gap-1 align-middle text-[#e6d4af]"><HouseIcon size={14} aria-hidden="true"/>{house.label}</span>}
        {style && <span className="hidden md:inline"> · {style}</span>}
      </p>
      {reflection ? <p className="mt-1 mb-0 hidden text-sm leading-relaxed text-[#d9e2ef] md:block">{reflection}</p>
        : <p className="m-0 text-xs text-[#c7d2e3]">出生时间不够精确，暂时无法确定宫位。</p>}
    </> : null}
    </div>
    <ChartGuide key={placement?.id ?? "panorama"} chart={chart} placement={placement} signStyle={style} reflection={reflection}/>
  </div>;
}
