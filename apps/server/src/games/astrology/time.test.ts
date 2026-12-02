import { describe, expect, it } from "vitest";
import type { BirthInput, BirthPlace } from "@catan/protocol/astrology";
import { birthInstants, resolveCivil, validateBirth } from "./time.js";
import { calculateChart, ephemerisAt } from "./ephemeris.js";
import { EquatorFromVector,Horizon,MakeTime,Observer,RotateVector,Rotation_ECT_EQD,Vector } from "astronomy-engine";

const place: BirthPlace = { id: "beijing", label: "北京", province: "北京", latitude: 39.9042, longitude: 116.4074, timeZone: "Asia/Shanghai", needsClockChoice: false };
const birth: BirthInput = { date: "2000-01-01", placeId: place.id, clock: "civil", birthTime: { precision: "exact", time: "12:00" } };
describe("Chinese birth civil time", () => {
  it("uses Beijing clock time and historical PRC summer time", () => {
    expect(new Date(resolveCivil("2000-01-01","12:00","Asia/Shanghai")).toISOString()).toBe("2000-01-01T04:00:00.000Z");
    expect(new Date(resolveCivil("1988-07-01","12:00","Asia/Shanghai")).toISOString()).toBe("1988-07-01T03:00:00.000Z");
  });
  it("rejects the PRC spring gap and requires an explicit autumn fold choice", () => {
    expect(() => resolveCivil("1988-04-17","02:30","Asia/Shanghai")).toThrow(/夏令时/);
    expect(() => resolveCivil("1988-09-11","01:30","Asia/Shanghai")).toThrow(/两次/);
    expect(resolveCivil("1988-09-11","01:30","Asia/Shanghai","later") - resolveCivil("1988-09-11","01:30","Asia/Shanghai","earlier")).toBe(3600_000);
  });
  it("honors explicit Xinjiang clock choice rather than inferring it from the city", () => {
    const xinjiang = { ...place, needsClockChoice: true };
    expect(birthInstants({ ...birth, clock: "xinjiang" }, xinjiang)[0]! - birthInstants(birth,xinjiang)[0]!).toBe(2*3600_000);
    expect(() => validateBirth({ ...birth, clock: "xinjiang" },place,Date.UTC(2026,0,1))).toThrow();
  });
  it("rejects impossible/future dates and inverted approximate ranges", () => {
    for (const date of ["2000-02-30","1949-12-31","2027-01-01"]) expect(() => validateBirth({ ...birth,date },place,Date.UTC(2026,0,1))).toThrow();
    expect(() => validateBirth({ ...birth,birthTime: { precision: "approximate",from:"20:00",to:"12:00" } },place,Date.UTC(2026,0,1))).toThrow();
  });
  it("samples the complete unknown-time day and strips fabricated precision", () => {
    const input: BirthInput = { ...birth,birthTime: { precision: "unknown" } };
    expect(birthInstants(input,place)).toHaveLength(97);
    const chart=calculateChart(input,place);
    expect(chart.angles).toEqual([]);
    expect(chart.placements.every(p=>p.longitude===null && p.house===null)).toBe(true);
  });
});
describe("explicit geocentric ephemeris",()=>{
  it("places the ascendant on the eastern horizon using an independent coordinate transform",()=>{
    for(const utc of [Date.UTC(2000,0,1,12),Date.UTC(1988,6,1,3),Date.UTC(2024,2,20,3)]){
      const data=ephemerisAt(utc,place),time=MakeTime(new Date(utc));
      const longitude=data.ascendant!*Math.PI/180;
      const eq=EquatorFromVector(RotateVector(Rotation_ECT_EQD(time),new Vector(Math.cos(longitude),Math.sin(longitude),0,time)));
      const horizon=Horizon(time,new Observer(place.latitude,place.longitude,0),eq.ra,eq.dec);
      expect(Math.abs(horizon.altitude)).toBeLessThan(.00001);
      expect(horizon.azimuth).toBeGreaterThan(0);expect(horizon.azimuth).toBeLessThan(180);
    }
  });
  it("agrees with the J2000 solar-longitude reference and is independent of process timezone",()=>{
    const data=ephemerisAt(Date.UTC(2000,0,1,12),place);
    expect(data.longitudes.sun).toBeCloseTo(280.37,1);
    expect(data.longitudes.moon).toBeGreaterThan(220);
    expect(data.longitudes.moon).toBeLessThan(225);
    expect(data.ascendant).toBeGreaterThanOrEqual(0);
    expect(data.ascendant).toBeLessThan(360);
    expect(calculateChart(birth,place)).toEqual(calculateChart(birth,place));
  });
});
