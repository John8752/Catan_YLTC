import type { Ware } from "./types.js";
export const cargoTerms = {
  jade: { seats: [3, 4, 5, 5], income: 36 },
  silk: { seats: [3, 4, 5], income: 30 },
  nutmeg: { seats: [2, 3, 4], income: 24 },
  ginseng: { seats: [1, 2, 3], income: 18 },
} satisfies Record<Ware, { seats: number[]; income: number }>;
const wharf = [
  { cost: 4, income: 6 },
  { cost: 3, income: 8 },
  { cost: 2, income: 15 },
] as const;
export const shoreTerms = {
  portA: wharf[0],
  portB: wharf[1],
  portC: wharf[2],
  yardA: wharf[0],
  yardB: wharf[1],
  yardC: wharf[2],
  smallPilot: { cost: 2, income: 0 },
  largePilot: { cost: 5, income: 0 },
  insurance: { cost: 0, income: 10 },
} as const;
