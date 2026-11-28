import { Group } from "three";
import { expect, it } from "vitest";
import { makeDie } from "./die.js";
import { MOVE_START, ROLL_END } from "../roll-timeline.js";
it.each([1, 2, 3])("lands with %i pips on the upward face and retains the result during travel", value => {
  const parent = new Group(), controller = makeDie(parent), die = parent.children[0]!;
  controller.result(value, "#123456");
  controller.frame(ROLL_END, true, false);
  expect(die.visible).toBe(true);
  expect(die.rotation.toArray().slice(0, 3)).toEqual([0, 0, 0]);
  const upward = die.children[1]!.children[0]!;
  expect(upward.children).toHaveLength(value);
  expect(upward.rotation.x).toBe(-Math.PI / 2);
  controller.frame(MOVE_START + 400, true, false);
  expect(die.visible).toBe(true);
  expect(die.rotation.x).toBe(0);
  controller.frame(0, false, false);
  expect(die.visible).toBe(false);
});
it("shows a stable result immediately with reduced motion", () => {
  const parent = new Group(), controller = makeDie(parent);
  controller.frame(0, true, true);
  expect(parent.children[0]!.visible).toBe(true);
  expect(parent.children[0]!.rotation.x).toBe(0);
});
it("rolls out of the entrance before settling, with readable pips on pale dice", () => {
  const parent = new Group(), controller = makeDie(parent), die = parent.children[0]!;
  controller.result(3, "#fff9de");
  controller.frame(300,true,false); expect(die.visible).toBe(false);
  controller.frame(850,true,false); expect(die.visible).toBe(true); expect(die.rotation.x).toBeGreaterThan(0);
  const rollingZ = die.position.z;
  controller.frame(1200,true,false); expect(die.position.z).toBeGreaterThan(rollingZ); expect(die.rotation.x).toBe(0);
});
