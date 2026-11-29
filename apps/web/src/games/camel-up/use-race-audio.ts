import type { CamelGameView } from "@catan/protocol/camel-up";
import { useTableAudio } from "../../hooks/use-table-audio.js";

export function useRaceAudio(game: CamelGameView | null, epoch: number, live: boolean) {
  // Every accepted race command completes a turn. Room-only updates keep this revision.
  const decision = game?.phase.kind === "racing" && game.phase.activePlayerId === game.you.id ? String(game.revision) : null;
  return useTableAudio("yltc-camel-up-sound", game ? `${game.id}/${game.you.id}` : null, decision, epoch, live);
}
