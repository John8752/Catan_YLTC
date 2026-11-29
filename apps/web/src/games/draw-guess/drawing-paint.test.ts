import { expect, it, vi } from "vitest";
import { reconcileDrawing } from "./drawing-paint.js";

it("paints only the unpainted tail when several moves and the next pen-down share a render", () => {
  const lineTo = vi.fn(), fillRect = vi.fn(), arc = vi.fn();
  const ctx = { save() {}, restore() {}, beginPath() {}, rect() {}, clip() {}, fillRect, moveTo() {}, lineTo, stroke() {}, arc, fill() {} } as unknown as CanvasRenderingContext2D;
  const ink = { color: "#222222", width: 8, points: [[10, 10], [20, 20]] as const };
  const extended = { ...ink, points: [...ink.points, [30, 30], [40, 40]] as const };
  const eraser = { ...ink, tool: "eraser" as const, points: [[20, 20]] as const };
  reconcileDrawing(ctx, { strokes: [ink] }, { strokes: [extended, eraser] });
  expect(fillRect).not.toHaveBeenCalled();
  expect(lineTo.mock.calls).toEqual([[30, 30], [40, 40]]);
  expect(arc).toHaveBeenCalledOnce();
});
