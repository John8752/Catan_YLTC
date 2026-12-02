import { ASPECTS, BODIES, PROFILE_ID, SIGNS, type AspectId, type BodyId, type SignId } from "./catalog.js";

export type TimePrecision = "exact" | "approximate" | "unknown";
export interface EphemerisSample {
  readonly longitudes: Readonly<Record<BodyId, number>>;
  readonly ascendant?: number;
  readonly midheaven?: number;
}
export interface PlacementFact {
  readonly id: string;
  readonly kind: "placement";
  readonly body: BodyId;
  readonly longitude: number | null;
  /** Reference position for the diagram only; not a claimed birth degree. */
  readonly displayLongitude: number;
  readonly signs: readonly SignId[];
  readonly stable: boolean;
  readonly house: number | null;
}
export interface AngleFact {
  readonly id: string;
  readonly kind: "angle";
  readonly angle: "ascendant" | "midheaven";
  readonly longitude: number;
  readonly sign: SignId;
}
export interface AspectFact {
  readonly id: string;
  readonly kind: "aspect";
  readonly bodies: readonly [BodyId, BodyId];
  readonly aspect: AspectId;
  readonly orb: number | null;
}
export type ChartFact = PlacementFact | AngleFact | AspectFact;
export interface NatalChart {
  readonly profile: typeof PROFILE_ID;
  readonly timePrecision: TimePrecision;
  readonly placements: readonly PlacementFact[];
  readonly angles: readonly AngleFact[];
  readonly aspects: readonly AspectFact[];
}
export const normalizeDegrees = (angle: number): number => ((angle % 360) + 360) % 360;
export const angularDistance = (a: number, b: number): number => Math.abs(((normalizeDegrees(a - b) + 180) % 360) - 180);
export const signAt = (longitude: number): SignId => SIGNS[Math.floor(normalizeDegrees(longitude) / 30)]!.id;
const rounded = (n: number): number => Math.round(n * 10_000) / 10_000;

/** Pure rule composition. Samples/time, including all randomness-free ephemerides, are explicit inputs. */
export function composeChart(samples: readonly EphemerisSample[], precision: TimePrecision): NatalChart {
  if (!samples.length || (precision === "exact" && samples.length !== 1)) throw Error("Invalid ephemeris sample count");
  for (const sample of samples) {
    if (BODIES.some(b => !Number.isFinite(sample.longitudes[b.id]))) throw Error("Invalid ephemeris longitude");
  }
  const reference = samples[Math.floor(samples.length / 2)]!;
  const exact = precision === "exact";
  if (exact && (!Number.isFinite(reference.ascendant) || !Number.isFinite(reference.midheaven))) throw Error("Exact time requires valid angles");
  const ascSign = Math.floor(normalizeDegrees(reference.ascendant ?? 0) / 30);
  const placements: PlacementFact[] = BODIES.map(({ id: body }) => {
    const signs = new Set<SignId>();
    for (const sample of samples) {
      const longitude = normalizeDegrees(sample.longitudes[body]);
      signs.add(signAt(longitude));
      // A conservative quarter-degree guard covers motion between 15-minute samples.
      if (!exact) { signs.add(signAt(longitude - .25)); signs.add(signAt(longitude + .25)); }
    }
    const longitude = normalizeDegrees(reference.longitudes[body]);
    return {
      id: `placement:${body}`, kind: "placement", body,
      longitude: exact ? rounded(longitude) : null,
      displayLongitude: rounded(longitude), signs: [...signs], stable: signs.size === 1,
      house: exact ? ((Math.floor(longitude / 30) - ascSign + 12) % 12) + 1 : null,
    };
  });
  const angles: AngleFact[] = exact ? (["ascendant", "midheaven"] as const).map(angle => ({
    id: `angle:${angle}`, kind: "angle", angle,
    longitude: rounded(normalizeDegrees(reference[angle]!)), sign: signAt(reference[angle]!),
  })) : [];
  const aspects: AspectFact[] = [];
  for (let i = 0; i < BODIES.length; i++) for (let j = i + 1; j < BODIES.length; j++) {
    const first = BODIES[i]!.id, second = BODIES[j]!.id;
    for (const aspect of ASPECTS) {
      const orbs = samples.map(s => Math.abs(angularDistance(s.longitudes[first], s.longitudes[second]) - aspect.angle));
      if (orbs.every(orb => orb <= (exact ? 6 : 5.5))) aspects.push({
        id: `aspect:${first}:${second}:${aspect.id}`, kind: "aspect", bodies: [first, second], aspect: aspect.id,
        orb: exact ? rounded(orbs[0]!) : null,
      });
    }
  }
  return { profile: PROFILE_ID, timePrecision: precision, placements, angles, aspects };
}
export const chartFacts = (chart: NatalChart): readonly ChartFact[] => [...chart.placements, ...chart.angles, ...chart.aspects];
