import { ManilaGuide } from "./ManilaGuide.js";
import { manilaPlayerLimits } from "@catan/game-core/manila";
import type { ManilaRoomView } from "@catan/protocol/manila";
import { RoomLobby, changeWaitingRoom, type WaitingProps } from "../../components/lobby/RoomLobby.js";
import { WorldPreview } from "../../components/lobby/WorldPreview.js";
import { shuffleRoomMembers } from "../../api.js";

export function ManilaWaitingRoom(props: WaitingProps<ManilaRoomView>) {
  const { room, session } = props;
  return (
    <RoomLobby
      {...props}
      settingsHint="本局使用固定规则"
      minPlayers={manilaPlayerLimits.min}
      capacity={manilaPlayerLimits.max}
      summary="每人 30 比索、两股股票 · 总财富最高者获胜"
      startLabel="开始马尼拉航运"
      preview={
        <>
          <div className="flex gap-2 py-2">
            <ManilaGuide />
            <ManilaGuide practice />
          </div>
          <WorldPreview
            gameId="manila"
            seated={room.members.length}
            capacity={manilaPlayerLimits.max}
            className="h-[300px] sm:h-[430px] lg:h-[min(40vh,390px)]"
          />
        </>
      }
      onShuffle={() => changeWaitingRoom(props, () => shuffleRoomMembers(session, room.revision))}
      settings={
        <div className="space-y-4 text-sm leading-6 text-[#566354]">
          <p>港务长决定哪些货物出海。每次掷骰前，把伙计派到你看好的船、码头或船厂。</p>
          <p>船越过 13 格就能入港，船员分享货款，该货物的股票也会升值。</p>
        </div>
      }
    />
  );
}
