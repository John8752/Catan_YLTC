export const PROFILE_ID = "tropical-whole-sign-v1" as const;
export const BODIES = [
  { id: "sun", name: "太阳", theme: "自我表达" },
  { id: "moon", name: "月亮", theme: "情绪与安全感" },
  { id: "mercury", name: "水星", theme: "思考与沟通" },
  { id: "venus", name: "金星", theme: "喜欢与亲近" },
  { id: "mars", name: "火星", theme: "行动与边界" },
  { id: "jupiter", name: "木星", theme: "成长与探索" },
  { id: "saturn", name: "土星", theme: "责任与耐心" },
  { id: "uranus", name: "天王星", theme: "独立与变化" },
  { id: "neptune", name: "海王星", theme: "想象与理想" },
  { id: "pluto", name: "冥王星", theme: "深度与转变" },
] as const;
export type BodyId = (typeof BODIES)[number]["id"];
export const SIGNS = [
  { id: "aries", name: "白羊座", element: "fire" },
  { id: "taurus", name: "金牛座", element: "earth" },
  { id: "gemini", name: "双子座", element: "air" },
  { id: "cancer", name: "巨蟹座", element: "water" },
  { id: "leo", name: "狮子座", element: "fire" },
  { id: "virgo", name: "处女座", element: "earth" },
  { id: "libra", name: "天秤座", element: "air" },
  { id: "scorpio", name: "天蝎座", element: "water" },
  { id: "sagittarius", name: "射手座", element: "fire" },
  { id: "capricorn", name: "摩羯座", element: "earth" },
  { id: "aquarius", name: "水瓶座", element: "air" },
  { id: "pisces", name: "双鱼座", element: "water" },
] as const;
export type SignId = (typeof SIGNS)[number]["id"];
export const ASPECTS = [
  { id: "conjunction", name: "合相", angle: 0 },
  { id: "sextile", name: "六合", angle: 60 },
  { id: "square", name: "刑相", angle: 90 },
  { id: "trine", name: "拱相", angle: 120 },
  { id: "opposition", name: "对冲", angle: 180 },
] as const;
export type AspectId = (typeof ASPECTS)[number]["id"];
export const THEMES = [
  { id: "self", name: "认识自己", bodies: ["sun", "moon", "saturn"] },
  { id: "relationships", name: "关系与相处", bodies: ["moon", "venus", "mars"] },
  { id: "direction", name: "行动与方向", bodies: ["sun", "mars", "jupiter", "saturn"] },
] as const satisfies readonly { id: string; name: string; bodies: readonly BodyId[] }[];
export type ReadingTask = "overview" | BodyId | (typeof THEMES)[number]["id"];
export const READING_TASKS: readonly ReadingTask[] = ["overview", ...BODIES.map(b => b.id), ...THEMES.map(t => t.id)];
export const bodyName = (id: BodyId): string => BODIES.find(b => b.id === id)!.name;
export const signName = (id: SignId): string => SIGNS.find(s => s.id === id)!.name;
