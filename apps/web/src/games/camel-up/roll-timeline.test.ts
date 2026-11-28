import { expect, it } from "vitest";
import { rollStage, MOVE_START, ROLL_END, SHAKE_END } from "./roll-timeline.js";
it("shows a settled result before any camel travels", () => {
  expect(rollStage(0)).toBe("shaking");
  expect(rollStage(SHAKE_END)).toBe("rolling");
  expect(rollStage(ROLL_END)).toBe("result");
  expect(rollStage(MOVE_START - 1)).toBe("result");
  expect(rollStage(MOVE_START)).toBe("moving");
});
