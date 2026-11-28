import type { ManilaState } from "@catan/game-core/manila";
import type { RoomBase } from "../../room-base.js";
export interface ManilaRoomRecord extends RoomBase {
  readonly gameId: "manila";
  game: ManilaState | null;
}
