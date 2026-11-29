// @vitest-environment jsdom

import { createBaseGame, type GameState } from "@catan/game-core/catan";
import { projectGameForPlayer, type GameView } from "@catan/protocol/catan";
import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Board } from "./Board.js";

const PLAYERS = [
  { id: "player_1", name: "林", color: "terracotta" as const },
  { id: "player_2", name: "周", color: "ocean" as const },
  { id: "player_3", name: "陈", color: "pine" as const },
];

describe("Board construction targets", () => {
  afterEach(() => vi.restoreAllMocks());
  it("shows each selected build mode as an actionable map overlay", () => {
    const game = constructionView();
    if (game.interaction.kind !== "turn-action") throw new Error("Expected turn action interaction");
    const roadId = game.interaction.roadEdgeIds[0];
    const settlementId = game.interaction.settlementVertexIds[0];
    const cityId = game.interaction.cityVertexIds[0];
    if (roadId === undefined || settlementId === undefined || cityId === undefined) {
      throw new Error("Missing construction targets");
    }
    const onCommand = vi.fn();
    const { container, rerender } = render(
      <Board game={game} buildMode={null} onCommand={onCommand} />,
    );

    expect(container.querySelectorAll("[data-build-target-kind]")).toHaveLength(0);

    rerender(<Board game={game} buildMode="road" onCommand={onCommand} />);
    const roadTarget = screen.getByRole("button", { name: "在这里建造道路" });
    expect(roadTarget.getAttribute("data-build-target-id")).toBe(roadId);
    expect(roadTarget.compareDocumentPosition(container.querySelector(".placed-buildings") as Node))
      .toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    fireEvent.click(roadTarget);
    expect(onCommand).toHaveBeenLastCalledWith({ type: "BuildRoad", edgeId: roadId });

    rerender(<Board game={game} buildMode="settlement" onCommand={onCommand} />);
    const settlementTarget = screen.getByRole("button", { name: "在这里建造村庄" });
    expect(settlementTarget.getAttribute("data-build-target-id")).toBe(settlementId);
    expect(settlementTarget.getAttribute("data-build-target-context")).toBe("build");
    expect(settlementTarget.classList.contains("construction-target-setup")).toBe(false);
    fireEvent.keyDown(settlementTarget, { key: "Enter" });
    expect(onCommand).toHaveBeenLastCalledWith({ type: "BuildSettlement", vertexId: settlementId });

    rerender(<Board game={game} buildMode="city" onCommand={onCommand} />);
    const cityTarget = screen.getByRole("button", { name: "在这里升级城市" });
    expect(cityTarget.getAttribute("data-build-target-id")).toBe(cityId);
    expect(cityTarget.querySelector(".construction-target-upgrade-mark")).toBeTruthy();
    expect(container.querySelector(".placed-buildings")?.compareDocumentPosition(cityTarget) ?? 0)
      .toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    fireEvent.click(cityTarget);
    expect(onCommand).toHaveBeenLastCalledWith({ type: "BuildCity", vertexId: cityId });
  });

  it("requires confirmation before every initial settlement placement on all viewports", () => {
    const game = createBaseGame({ id: "game_setup_targets", seed: 45, players: PLAYERS });
    const onCommand = vi.fn();
    render(<Board game={projectGameForPlayer(game, "player_1")} onCommand={onCommand} />);

    const target = screen.getAllByRole("button", { name: "在这里放置定居点" })[0];
    if (target === undefined) throw new Error("Missing initial settlement target");
    fireEvent.click(target);

    expect(target.getAttribute("data-build-target-kind")).toBe("settlement");
    expect(target.getAttribute("data-build-target-context")).toBe("setup");
    expect(target.classList.contains("construction-target-setup")).toBe(true);
    expect(target.querySelector(".construction-target-vertex-ring")?.getAttribute("r")).toBe("7");
    expect(screen.getByRole("dialog", { name: "确认初始村庄位置" })).not.toBeNull();
    expect(screen.getByText(initialSettlementAdjacencyText(game, target.getAttribute("data-build-target-id")))).not.toBeNull();
    expect(onCommand).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "确认放置" }));
    expect(onCommand).toHaveBeenCalledOnce();
    expect(onCommand).toHaveBeenCalledWith({
      type: "PlaceInitialSettlement",
      vertexId: target.getAttribute("data-build-target-id"),
    });
  });

  it("requires a second confirmation before submitting a road on a phone viewport", () => {
    Object.defineProperty(window, "matchMedia", {
      configurable: true,
      value: vi.fn((query: string) => ({ matches: query === "(max-width: 820px)" })),
    });
    const game = constructionView();
    if (game.interaction.kind !== "turn-action") throw new Error("Expected turn action interaction");
    const roadId = game.interaction.roadEdgeIds[0];
    if (roadId === undefined) throw new Error("Missing road target");
    const onCommand = vi.fn();
    render(<Board game={game} buildMode="road" onCommand={onCommand} />);

    fireEvent.click(screen.getByRole("button", { name: "在这里建造道路" }));
    expect(screen.getByRole("dialog", { name: "确认道路位置" })).not.toBeNull();
    expect(document.querySelector("[data-initial-settlement-adjacency]")).toBeNull();
    expect(onCommand).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "确认放置" }));
    expect(onCommand).toHaveBeenCalledOnce();
    expect(onCommand).toHaveBeenCalledWith({ type: "BuildRoad", edgeId: roadId });
  });
});

function initialSettlementAdjacencyText(game: GameState, vertexId: string | null): string {
  const vertex = game.map.vertices.find((candidate) => candidate.id === vertexId);
  if (vertex === undefined) throw new Error("Missing selected setup vertex");
  const labels: Readonly<Record<GameState["map"]["hexes"][number]["terrain"], string>> = {
    brick: "砖",
    lumber: "木",
    wool: "羊",
    grain: "麦",
    ore: "矿",
    desert: "荒漠",
  };
  const adjacent = vertex.adjacentHexIds.map((hexId) => {
    const hex = game.map.hexes.find((candidate) => candidate.id === hexId);
    if (hex === undefined) throw new Error(`Missing adjacent hex ${hexId}`);
    return hex.numberToken === null ? labels[hex.terrain] : `${labels[hex.terrain]} ${hex.numberToken}`;
  });
  return `相邻地块：${adjacent.join("、")}`;
}

function constructionView(): GameView {
  const base = createBaseGame({ id: "game_build_targets", seed: 44, players: PLAYERS });
  const game: GameState = {
    ...base,
    phase: { kind: "turn", activePlayerId: "player_1", step: "action", turnNumber: 1 },
  };
  const view = projectGameForPlayer(game, "player_1");
  const roadId = view.map.edges[0]?.id;
  const settlementId = view.map.vertices[0]?.id;
  const cityId = view.map.vertices[2]?.id;
  if (roadId === undefined || settlementId === undefined || cityId === undefined) {
    throw new Error("Missing map locations");
  }
  return {
    ...view,
    buildings: [{ ownerId: "player_1", vertexId: cityId, kind: "settlement" }],
    interaction: {
      kind: "turn-action",
      instruction: "你可以交易、建造或结束回合",
      vertexIds: [],
      edgeIds: [],
      roadEdgeIds: [roadId],
      settlementVertexIds: [settlementId],
      cityVertexIds: [cityId],
      pairedPlayer: false,
    },
  };
}

it("reuses terrain, ports and edge geometry while a room update refreshes the bank", () => {
  const game = constructionView(), view = render(<Board game={game}/>);
  const geometry = [vi.spyOn(game.map.hexes, "flatMap"), vi.spyOn(game.map.hexes, "map"),
    vi.spyOn(game.map.ports, "map"), vi.spyOn(game.map.edges, "map")];
  try {
    const original = view.container.querySelector("[data-hex-id]");
    view.rerender(<Board game={{ ...game, revision: game.revision + 1, map: { ...game.map },
      bankResources: { ...game.bankResources!, grain: 9 } }}/>);
    expect(view.container.querySelector('[aria-label="银行剩余麦 9 张"]')).toBeTruthy();
    expect(view.container.querySelector("[data-hex-id]")).toBe(original);
    for (const scan of geometry) expect(scan).not.toHaveBeenCalled();
  } finally { for (const scan of geometry) scan.mockRestore(); view.unmount(); }
});
