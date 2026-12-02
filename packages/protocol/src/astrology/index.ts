import type { AngleFact, AspectFact, NatalChart, PlacementFact, ReadingTask, TimePrecision } from "@catan/game-core/astrology";
export { BODIES, SIGNS, ASPECTS, THEMES, PROFILE_ID, READING_TASKS, bodyName, signName, chartFacts } from "@catan/game-core/astrology";
export type { NatalChart, ChartFact, PlacementFact, AspectFact, AngleFact, BodyId, SignId, ReadingTask, TimePrecision } from "@catan/game-core/astrology";

export interface BirthPlace {
  readonly id: string;
  readonly label: string;
  readonly province: string;
  readonly latitude: number;
  readonly longitude: number;
  readonly timeZone: string;
  readonly needsClockChoice: boolean;
}
export type BirthTime =
  | { readonly precision: "exact"; readonly time: string; readonly fold?: "earlier" | "later" }
  | { readonly precision: "approximate"; readonly from: string; readonly to: string }
  | { readonly precision: "unknown" };
export interface BirthInput {
  readonly date: string;
  readonly placeId: string;
  readonly clock: "civil" | "xinjiang";
  readonly birthTime: BirthTime;
}
export interface ChartSessionView {
  readonly chartId: string;
  readonly readToken: string;
  readonly expiresAt: number;
  readonly chart: NatalChart;
  readonly birthLabel: string;
  readonly place: BirthPlace;
  readonly limits: readonly string[];
  readonly aiAvailable: boolean;
}
export interface KnowledgeEntry {
  readonly id: string;
  readonly factIds: readonly string[];
  readonly text: string;
  readonly sourceIds: readonly string[];
}
export interface ReadingSource {
  readonly id: string;
  readonly title: string;
  readonly url: string;
}
export interface ReadingPacket {
  readonly schemaVersion: 1;
  readonly profile: NatalChart["profile"];
  readonly knowledgeVersion: string;
  readonly promptVersion: string;
  readonly task: ReadingTask;
  readonly focusBodyIds: readonly import("@catan/game-core/astrology").BodyId[];
  readonly timePrecision: TimePrecision;
  readonly facts: readonly (Omit<PlacementFact, "displayLongitude"> | AngleFact | AspectFact)[];
  readonly knowledge: readonly KnowledgeEntry[];
  readonly limits: readonly string[];
  readonly sources: readonly ReadingSource[];
}
export interface ReadingSection {
  readonly id: string;
  readonly title: string;
  readonly text: string;
  readonly factIds: readonly string[];
  readonly knowledgeIds: readonly string[];
}
export interface AstrologyReading {
  readonly task: ReadingTask;
  readonly title: string;
  readonly sections: readonly ReadingSection[];
  readonly reflectionQuestion: string;
}
export interface ReadingRequest {
  readonly chartId: string;
  readonly readToken: string;
  readonly task: ReadingTask;
}
export interface ReadingResponse {
  readonly chartId: string;
  readonly reading: AstrologyReading;
  readonly packet: ReadingPacket;
}

/** An authenticated private archive reopened as a live exploration. */
export interface AccountChartView {
  readonly input: BirthInput;
  readonly session: ChartSessionView;
  readonly readings: readonly ReadingResponse[];
}
