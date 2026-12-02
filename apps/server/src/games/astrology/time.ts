import type { BirthInput, BirthPlace } from "@catan/protocol/astrology";

export class AstrologyError extends Error {
  constructor(readonly code: string, message: string, readonly status = 400) { super(message); }
}
const formatters = new Map<string, Intl.DateTimeFormat>();
function civilAt(utc: number, zone: string): string {
  let formatter = formatters.get(zone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat("en-CA", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
    formatters.set(zone, formatter);
  }
  const parts = Object.fromEntries(formatter.formatToParts(utc).map(p => [p.type, p.value]));
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`;
}
/** All UTC instants matching a wall-clock minute. Empty in a DST gap, two in a fold. */
export function civilCandidates(date: string, time: string, zone: string): number[] {
  const local = `${date}T${time}`, wall = Date.parse(`${local}:00Z`);
  if (!Number.isFinite(wall)) throw new AstrologyError("INVALID_DATE", "请检查出生日期和时间");
  const offsets = new Set<number>();
  for (const delta of [-36, -12, 0, 12, 36]) {
    const probe = wall + delta * 3600_000;
    offsets.add(Date.parse(`${civilAt(probe, zone)}:00Z`) - probe);
  }
  return [...offsets].map(offset => wall - offset).filter(utc => civilAt(utc, zone) === local).sort((a,b) => a-b);
}
export function resolveCivil(date: string, time: string, zone: string, fold?: "earlier" | "later"): number {
  const candidates = civilCandidates(date, time, zone);
  if (!candidates.length) throw new AstrologyError("NONEXISTENT_TIME", "这个钟表时间处于夏令时跳时区间，请核对出生记录");
  if (candidates.length > 1 && !fold) throw new AstrologyError("AMBIGUOUS_TIME", "这一天时钟曾拨回，同一时间出现两次。请在时间下选择拨回前或拨回后");
  return candidates[fold === "later" ? candidates.length - 1 : 0]!;
}
export function validateBirth(input: BirthInput, place: BirthPlace, now: number): void {
  const parsed = Date.parse(`${input.date}T00:00:00Z`);
  if (!Number.isFinite(parsed) || new Date(parsed).toISOString().slice(0,10) !== input.date || input.date < "1950-01-01" || input.date > civilAt(now, place.timeZone).slice(0,10)) {
    throw new AstrologyError("INVALID_DATE", "请选择 1950 年至今天之间的真实公历生日");
  }
  if (input.clock === "xinjiang" && !place.needsClockChoice) throw new AstrologyError("INVALID_CLOCK", "只有新疆出生地点支持选择新疆时间");
  if (input.birthTime.precision === "approximate" && input.birthTime.from >= input.birthTime.to) {
    throw new AstrologyError("INVALID_TIME_RANGE", "大概时段的结束时间需要晚于开始时间，请选择同一天内的时段");
  }
}
export function birthInstants(input: BirthInput, place: BirthPlace): readonly number[] {
  const zone = input.clock === "xinjiang" ? "Asia/Urumqi" : place.timeZone;
  if (input.birthTime.precision === "exact") return [resolveCivil(input.date, input.birthTime.time, zone, input.birthTime.fold)];
  const from = input.birthTime.precision === "unknown" ? "00:00" : input.birthTime.from;
  const to = input.birthTime.precision === "unknown" ? "23:59" : input.birthTime.to;
  const minutes = (s: string) => Number(s.slice(0,2))*60 + Number(s.slice(3));
  if (input.birthTime.precision === "approximate") {
    if (!civilCandidates(input.date, from, zone).length || !civilCandidates(input.date, to, zone).length) {
      throw new AstrologyError("NONEXISTENT_TIME", "时段端点处于夏令时跳时区间，请核对记录");
    }
  }
  const values = new Set<number>();
  for (let minute = minutes(from); minute <= minutes(to); minute += 15) {
    const time = `${Math.floor(minute/60).toString().padStart(2,"0")}:${(minute%60).toString().padStart(2,"0")}`;
    for (const instant of civilCandidates(input.date, time, zone)) values.add(instant);
  }
  for (const instant of civilCandidates(input.date, to, zone)) values.add(instant);
  if (!values.size) throw new AstrologyError("INVALID_TIME_RANGE", "这个时段没有可用时间，请核对记录");
  return [...values].sort((a,b)=>a-b);
}
