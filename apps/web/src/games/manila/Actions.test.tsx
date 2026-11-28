// @vitest-environment jsdom
import { render } from "@testing-library/react";
import { expect, it } from "vitest";
import { createManila, wares } from "@catan/game-core/manila";
import { projectManila } from "@catan/protocol/manila";
import { Actions } from "./Actions.js";

it("shows the occupied seats and the new worker's conditional share next to dispatch", () => {
  const state = createManila(["a", "b", "c"], [...wares, ...wares, ...wares], "a", "crew");
  state.phase = { kind: "place", actor: "a", remaining: ["b", "c"] };
  state.punts = [{ ware: "jade", position: 7, destination: "sea", plundered: false, crew: ["b"] }];
  const action = () => <Actions g={projectManila(state, "a")} send={() => {}} />;
  const view = render(action());
  const preview = () => view.container.querySelector("[data-decision-footer]")!.textContent;
  expect(preview()).toContain("船上已有 2 席");
  expect(preview()).toContain("可分 18 比索");
  state.punts[0]!.crew.push("c");
  view.rerender(action());
  expect(preview()).toContain("船上已有 2 席、3 席");
  expect(preview()).toContain("可分 12 比索");
});
