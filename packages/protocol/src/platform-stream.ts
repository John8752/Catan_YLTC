import { drawDelta, applyDrawDelta, type DrawDelta } from "./draw-guess/stream.js";
import { pokerDelta, applyPokerDelta, type PokerDelta } from "./texas-holdem/stream.js";
import { manilaDelta, applyManilaDelta, type ManilaDelta } from "./manila/stream.js";
import { isGameType, unregisteredGame, type AnyRoomView, type AnyRoomServerMessage } from "./platform/index.js";
import { MissingRoomMapError, ROOM_EVENT_TRANSPORT, ROOM_MAP_TRANSPORT, createRoomEventEncoder, createRoomStreamEncoder, createRoomStreamDecoder, type CachedRoomMessage, type IncrementalRoomMessage } from "./catan/room-stream.js";
import { carcassonneDelta, applyCarcassonneDelta, type CarcassonneDelta } from "./carcassonne/stream.js";
import { camelDelta, applyCamelDelta, type CamelDelta } from "./camel-up/stream.js";
export type PlatformWireMessage = AnyRoomServerMessage | CachedRoomMessage | IncrementalRoomMessage | CarcassonneDelta | CamelDelta | ManilaDelta | PokerDelta | DrawDelta;
export const PLATFORM_ROOM_TRANSPORT = "games-v4";
export const usesCatanEvents = (transport: string | undefined) => transport === PLATFORM_ROOM_TRANSPORT || transport === "games-v3" || transport === ROOM_EVENT_TRANSPORT;

/** One encoder per authenticated connection; only already-redacted views enter it. */
export function createPlatformRoomEncoder(transport?: string): (room: AnyRoomView) => PlatformWireMessage {
  const catan = usesCatanEvents(transport) ? createRoomEventEncoder() : transport === ROOM_MAP_TRANSPORT ? createRoomStreamEncoder() : null;
  let previous: AnyRoomView | null = null;
  return room => {
    const before = previous; previous = room;
    switch (room.gameId) {
      case "catan": return catan ? catan(room) : { type: "room_state", room };
      case "draw-guess":
        if (transport === PLATFORM_ROOM_TRANSPORT && before?.gameId === room.gameId && sameBaseline(before, room)) return drawDelta(before, room);
        return { type: "room_state", room };
      case "texas-holdem":
        if (transport === PLATFORM_ROOM_TRANSPORT && before?.gameId === room.gameId && sameBaseline(before, room)) return pokerDelta(before, room);
        return { type: "room_state", room };
      case "manila":
        if (before?.gameId === room.gameId && sameBaseline(before,room)) return manilaDelta(before,room);
        return {type:"room_state",room};
      case "camel-up":
        if (before?.gameId === room.gameId && sameBaseline(before, room)) return camelDelta(before, room);
        return { type: "room_state", room };
      case "carcassonne":
        if (before?.gameId === room.gameId && sameBaseline(before, room)) return carcassonneDelta(before, room);
        return { type: "room_state", room };
      default: return unregisteredGame(room);
    }
  };
}
function sameBaseline(before: AnyRoomView, after: AnyRoomView) {
  return before.id === after.id && before.matchId === after.matchId && before.matchId !== null && before.game !== null && after.game !== null && before.game.you.id === after.game.you.id;
}
/** Map caches/event cursors are a Catan capability, never a requirement for another game. */
export function createPlatformRoomDecoder(): (message: PlatformWireMessage) => AnyRoomServerMessage {
  let decodeCatan: ReturnType<typeof createRoomStreamDecoder> | undefined;
  let previous: AnyRoomView | null = null;
  return (message) => {
    if(message.type==="room_state"&&!isGameType(message.room.gameId))return {type:"error",code:"UNKNOWN_GAME",message:"未知游戏类型，请返回大厅选择游戏。"};
    if (message.type === "room_state") {
      const next = message.room;
      if (previous?.id === next.id && previous.gameId === next.gameId) {
        const sameViewer = previous.game?.you.id === next.game?.you.id;
        if (next.revision < previous.revision && previous.game && next.game && !sameViewer)
          throw new MissingRoomMapError("Stale snapshot belongs to a different viewer");
        if (next.revision < previous.revision
          || (next.revision === previous.revision && sameViewer && next.matchId === previous.matchId)) {
          return { type: "room_state", room: previous };
        }
      }
      previous = message.room; return message;
    }
    if (message.type === "draw_delta" || message.type === "poker_delta" || message.type === "manila_delta" || message.type === "carcassonne_delta" || message.type === "camel_delta") {
      const gameId = message.type === "draw_delta" ? "draw-guess" : message.type === "poker_delta" ? "texas-holdem" : message.type === "manila_delta" ? "manila" : message.type === "carcassonne_delta" ? "carcassonne" : "camel-up";
      if (!previous || previous.gameId !== gameId || previous.id !== message.roomId || previous.matchId !== message.matchId || !previous.game || previous.game.you.id !== message.viewerId) throw new MissingRoomMapError("Game state baseline missing");
      if (message.revision <= previous.revision) return { type: "room_state", room: previous };
      if (message.baseRevision !== previous.revision) throw new MissingRoomMapError("Game state revision gap");
      try {
        if (message.type === "draw_delta" && previous.gameId === "draw-guess") previous = applyDrawDelta(previous, message);
        else if (message.type === "poker_delta" && previous.gameId === "texas-holdem") previous = applyPokerDelta(previous, message);
        else if (message.type === "carcassonne_delta" && previous.gameId === "carcassonne") previous = applyCarcassonneDelta(previous, message);
        else if (message.type === "manila_delta" && previous.gameId === "manila") previous = applyManilaDelta(previous,message);
        else if (message.type === "camel_delta" && previous.gameId === "camel-up") previous = applyCamelDelta(previous, message);
      } catch { throw new MissingRoomMapError("Invalid game state delta"); }
      return { type: "room_state", room: previous };
    }
    if (message.type !== "room_map_state" && message.type !== "room_event_state") return message;
    decodeCatan ??= createRoomStreamDecoder();
    return decodeCatan(message);
  };
}

export { MissingRoomMapError as RoomBaselineError };
