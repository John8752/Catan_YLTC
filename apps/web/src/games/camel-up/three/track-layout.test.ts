import { expect, it } from "vitest";
import { finishBoundary, RACE_TRACK } from "./track-layout.js";
import { Group, Vector3 } from "three";
import { makeFinishGate } from "./finish-gate.js";
it("places the actual gate at the 16/1 seam and spans across the direction of travel", () => {
  const first = RACE_TRACK[0]!, last = RACE_TRACK[15]!, frame = finishBoundary();
  expect(frame.x).toBeCloseTo((first.x + last.x) / 2);
  expect(frame.z).toBeCloseTo((first.z + last.z) / 2);
  const world = new Group(), gate = makeFinishGate(world); gate.updateMatrixWorld(true);
  const left = gate.localToWorld(new Vector3(-1.35, 0, 0)), right = gate.localToWorld(new Vector3(1.35, 0, 0));
  const span = right.clone().sub(left).normalize(), crossing = new Vector3(first.x - last.x, 0, first.z - last.z).normalize();
  expect(span.dot(crossing)).toBeCloseTo(0);
  expect(right.distanceTo(left)).toBeCloseTo(2.7);
  expect(gate.position.x).toBeCloseTo(frame.x); expect(gate.position.z).toBeCloseTo(frame.z);
});
