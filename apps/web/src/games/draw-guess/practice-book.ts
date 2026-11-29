import { projectDrawGuess } from "@catan/protocol/draw-guess";
import { createDrawGuess, executeDrawGuess, taskFor, type DrawGuessState, type EditablePage, type Stroke } from "@catan/game-core/draw-guess";

const players = [{ id: "you", name: "你" }, { id: "lin", name: "小林" }, { id: "an", name: "小安" }];
export const openBook = () => createDrawGuess("practice-book", players, 92);
const ink = (points: Stroke["points"], color = "#222222"): Stroke => ({ color, width: 8, points });
const balloon = [
  ink(Array.from({ length: 49 }, (_, i) => [Math.round(400 + 94 * Math.cos(i * Math.PI / 24)), Math.round(225 + 115 * Math.sin(i * Math.PI / 24))] as const), "#e34b4b"),
  ink([[400, 340], [406, 352], [394, 352], [400, 340], [389, 385], [412, 429], [396, 481]]),
];
const boat = [ink([[205, 343], [589, 343], [527, 415], [280, 415], [205, 343]]), ink([[395, 343], [395, 170], [520, 315], [395, 315]])];

function submit(state: DrawGuessState, player: string, page: EditablePage) {
  return executeDrawGuess(state, player, { type: "submit", matchId: state.id, taskId: taskFor(state, player)!.id, page });
}

export function passPage(state: DrawGuessState, page: EditablePage) {
  let next = submit(state, "you", page);
  if (page.kind === "opening") {
    next = submit(next, "lin", { kind: "opening", word: "小船", strokes: boat });
    return submit(next, "an", { kind: "opening", word: "气球", strokes: balloon });
  }
  if (page.kind === "text") {
    next = submit(next, "lin", { kind: "text", text: "蜡烛" });
    return submit(next, "an", { kind: "text", text: "小船" });
  }
  const sketches: ReadonlyMap<string, readonly Stroke[]> = new Map([
    ["小船", boat], ["气球", balloon],
    ["蜡烛", [ink([[372, 410], [372, 235], [426, 235], [426, 410], [372, 410]]), ink([[396, 231], [380, 207], [403, 165], [413, 205], [396, 231]], "#ef9135")]],
  ]);
  for (const friend of ["lin", "an"]) {
    const input = projectDrawGuess(next, friend, null).task?.input;
    const strokes = input?.kind === "text" ? sketches.get(input.text) : undefined;
    if (strokes) next = submit(next, friend, { kind: "drawing", strokes });
  }
  if (next.phase.kind === "work") {
    next = executeDrawGuess(next, null, { type: "expire", step: next.phase.step, matchId: next.id });
  }
  return executeDrawGuess(next, null, { type: "reveal", matchId: next.id, expectedCursor: 0 });
}
