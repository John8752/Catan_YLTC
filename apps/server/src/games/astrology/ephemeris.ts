import { BODIES, composeChart, normalizeDegrees, type EphemerisSample, type NatalChart } from "@catan/game-core/astrology";
import type { BirthInput, BirthPlace } from "@catan/protocol/astrology";
import { Body, Ecliptic, GeoVector, MakeTime, SiderealTime, e_tilt } from "astronomy-engine";
import { birthInstants } from "./time.js";

const engineBody = { sun: Body.Sun, moon: Body.Moon, mercury: Body.Mercury, venus: Body.Venus, mars: Body.Mars, jupiter: Body.Jupiter, saturn: Body.Saturn, uranus: Body.Uranus, neptune: Body.Neptune, pluto: Body.Pluto } as const;
const rad = Math.PI / 180;

export function ephemerisAt(utc: number, place: Pick<BirthPlace, "latitude" | "longitude">): EphemerisSample {
  const time = MakeTime(new Date(utc));
  const longitudes = Object.fromEntries(BODIES.map(b => [b.id, Ecliptic(GeoVector(engineBody[b.id], time, true)).elon])) as EphemerisSample["longitudes"];
  const theta = (SiderealTime(time) * 15 + place.longitude) * rad;
  const latitude = place.latitude * rad, epsilon = e_tilt(time).tobl * rad;
  // Ecliptic/horizon intersection, selecting its eastern (rising) half.
  const x = Math.cos(latitude)*Math.sin(theta)*Math.cos(epsilon) + Math.sin(latitude)*Math.sin(epsilon);
  const y = -Math.cos(latitude)*Math.cos(theta)*Math.cos(epsilon);
  const east = -Math.sin(theta)*x + Math.cos(theta)*y;
  const ascendant = normalizeDegrees(Math.atan2(y/Math.cos(epsilon),x)/rad + (east < 0 ? 180 : 0));
  const midheaven = normalizeDegrees(Math.atan2(Math.sin(theta), Math.cos(theta)*Math.cos(epsilon))/rad);
  return { longitudes, ascendant, midheaven };
}
export function calculateChart(input: BirthInput, place: BirthPlace): NatalChart {
  return composeChart(birthInstants(input, place).map(utc => ephemerisAt(utc, place)), input.birthTime.precision);
}
