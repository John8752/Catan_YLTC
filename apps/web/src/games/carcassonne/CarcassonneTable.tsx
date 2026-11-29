import { TableSoundControl } from "../../components/ui/table-sound-control.js";
import { useTableAudio } from "../../hooks/use-table-audio.js";
import { CARCASSONNE_PLAYER_LIMITS } from "@catan/game-core/carcassonne";
import { type ReactNode } from "react";
import { ArrowRight, Castle, Check, Shuffle, Users } from "lucide-react";
import type { AnyRoomView } from "@catan/protocol/platform";
import type { CarcassonneRoomView, PlaceCommand } from "@catan/protocol/carcassonne";
import { PLAYER_COLORS } from "@catan/game-core/primitives";
import { getRoom, shuffleRoomMembers, updatePlayerColor } from "../../api.js";
import { Button } from "../../components/ui/button.js";
import { Dialog,DialogContent,DialogDescription,DialogHeader,DialogTitle,DialogTrigger } from "../../components/ui/dialog.js";
import type { PlayerSession } from "../../room-session.js";
import { PLAYER_COLOR_LABELS, PLAYER_SVG_COLORS } from "../../lib/player-palette.js";
import { sendCarcassonneCommand } from "./api.js";
import { CarcassonneSurface } from "./CarcassonneSurface.js";
import { TileArt, MeepleArt } from "./TileArt.js";
import { RoomMenu } from "./RoomMenu.js";
import type { RoomUpdates } from "../../room-updates.js";
import { confirmRoomCommand } from "../../lib/command-confirmation.js";

interface Props {
  readonly updates:RoomUpdates;
  readonly snapshotEpoch:number;
  readonly room:CarcassonneRoomView;readonly session:PlayerSession;readonly busy:boolean;readonly error:string|null;
  readonly connectionState:'connecting'|'live'|'offline';readonly accountControl:ReactNode;
  readonly setRoom:(r:AnyRoomView)=>void;readonly runBusy:(action:()=>Promise<void>)=>Promise<void>;
  readonly handleStart:()=>Promise<void>;readonly handleLeave:()=>Promise<void>;readonly handleDisband:()=>Promise<void>;readonly onReturnToLobby:()=>Promise<void>;
}
export function CarcassonneTable(props:Props) {
  const {room,session,busy,error,connectionState,setRoom,runBusy}=props,game=room.game,isHost=room.hostPlayerId===session.playerId;
  const decision = game?.phase.kind === "turn" && game.phase.playerId === session.playerId ? String(game.phase.turn) : null;
  const sound = useTableAudio("yltc-carcassonne-sound", game ? `${game.id}/${session.playerId}` : null, decision, props.snapshotEpoch, connectionState === "live");
  const menu=<div className="flex items-center gap-1"><TableSoundControl {...sound}/><RoomMenu room={room} busy={busy} isHost={isHost} accountControl={props.accountControl} onLeave={props.handleLeave} onDisband={props.handleDisband}/></div>;
  if(!game)return <Lobby {...props} menu={menu}/>;
  async function place(command: PlaceCommand, requestId: string) {
    await runBusy(async()=>{
      try{await confirmRoomCommand(props.updates,session,await sendCarcassonneCommand(session,requestId,command),{gameId:"carcassonne",matchId:command.matchId,commandId:requestId,connected:connectionState==='live'});}
      catch(e){try{setRoom(await getRoom(session));}catch{/* Keep the editable preview while offline. */}throw e;}
    });
  }
  return <CarcassonneSurface key={game.id} game={game} snapshotEpoch={props.snapshotEpoch} menu={menu} busy={busy} error={error} connectionState={connectionState} onPlace={place} onReturnToLobby={isHost ? props.onReturnToLobby : undefined}/>;
}
function Lobby(props:Props&{readonly menu:ReactNode}){
  const {room,session,busy,setRoom,runBusy}=props,isHost=room.hostPlayerId===session.playerId,own=room.members.find((p)=>p.id===session.playerId)!;
  return <main className="carc-game min-h-svh bg-[#143b32] px-[max(1rem,env(safe-area-inset-left),env(safe-area-inset-right))] pt-[max(.5rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] text-[#f4ecd8]">
    <div className="mx-auto max-w-4xl"><header className="flex items-center justify-between gap-2"><h1 className="flex items-center gap-2 font-bold"><Castle className="text-[#d9c28a]"/>卡卡颂</h1>{props.menu}</header>
      <div className="grid items-center gap-7 py-5 lg:min-h-[75dvh] lg:grid-cols-2 lg:gap-12">
        <section><svg className="mx-auto w-full max-w-[360px] overflow-visible" viewBox="-45 -30 330 240" role="img" aria-label="立体板块玩法预览，城墙、道路和随从"><g transform="translate(40 40) rotate(-8 100 50)"><g transform="translate(0 0)"><TileArt type="D"/><g transform="translate(50 18)"><MeepleArt color="#c94f3d"/></g></g><g transform="translate(100 0)"><TileArt type="U" rotation={1}/></g><g transform="translate(0 100)"><TileArt type="B"/><g transform="translate(50 50)"><MeepleArt color="#3e6fb0"/></g></g></g></svg>
          <h2 className="mt-3 text-3xl font-bold leading-tight text-[#f4e5ba]">一块一块，<br/>拼出你的城。</h2><p className="mt-3 max-w-sm text-sm leading-relaxed text-[#c0cbb1]">城墙渐渐合拢，道路向远方延伸。派出随从抢占好位置，也留意朋友下一块会接在哪里。</p>
        </section>
        <section className="rounded-2xl bg-[#f4ecd8] p-5 text-[#2e4938] shadow-[0_12px_35px_#071f2145]" aria-label="卡卡颂大厅">
          <div className="flex items-center justify-between gap-3"><div><h2 className="font-bold">等待朋友入座</h2><p className="mt-1 text-xs text-[#677055]">基础版 · 2–5 人 · 含农夫</p></div><strong className="font-mono text-xl tracking-wider" aria-label="房间码">{room.id}</strong></div>
          <ol className="mt-5 divide-y divide-[#d8cfb6]">{room.members.map((p)=><li key={p.id} className="flex items-center gap-3 py-3"><svg className="size-8 shrink-0 overflow-visible" viewBox="-16 -18 32 36" aria-hidden="true"><MeepleArt color={PLAYER_SVG_COLORS[p.color]}/></svg><span className="min-w-0 flex-1 truncate text-sm font-semibold" title={p.name}>{p.name}{p.id===session.playerId?'（你）':''}</span><span className="text-xs text-[#667154]">{p.isHost?'房主':'已入座'}</span></li>)}</ol>
          <Dialog><DialogTrigger asChild><Button variant="outline" className="mt-3 min-h-11 w-full"><Users/>选择我的随从颜色</Button></DialogTrigger><DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto bg-[#f8f1de]"><DialogHeader><DialogTitle>选择随从颜色</DialogTitle><DialogDescription>颜色与房间座位绑定，开局后保留。</DialogDescription></DialogHeader><div className="grid grid-cols-3 gap-2">{PLAYER_COLORS.map((color)=>{const taken=room.members.some((m)=>m.id!==own.id&&m.color===color);return <Button key={color} variant="outline" className="h-auto min-h-20 flex-col py-3 text-xs" disabled={busy||taken} aria-pressed={own.color===color} onClick={()=>void runBusy(async()=>setRoom(await updatePlayerColor(session,room.revision,color)))}><svg className="size-7 overflow-visible" viewBox="-16 -18 32 36" aria-hidden="true"><MeepleArt color={PLAYER_SVG_COLORS[color]}/></svg>{PLAYER_COLOR_LABELS[color]}{own.color===color&&<Check className="size-3"/>}{taken&&'已选'}</Button>;})}</div></DialogContent></Dialog>
          {isHost?<div className="mt-3 flex gap-2"><Button className="min-h-12 flex-1 bg-[#335e43] text-[#fff6dc] hover:bg-[#294e37]" disabled={busy||room.members.length<CARCASSONNE_PLAYER_LIMITS.min||props.connectionState!=='live'} onClick={()=>void props.handleStart()}>开始拼城<ArrowRight/></Button><Button variant="outline" className="min-h-12" aria-label="打乱座位" disabled={busy||room.members.length<2} onClick={()=>void runBusy(async()=>setRoom(await shuffleRoomMembers(session,room.revision)))}><Shuffle/></Button></div>:<p className="mt-4 text-center text-sm" role="status">等待房主开始…</p>}
          <p className="mt-3 text-center text-xs leading-relaxed text-[#687155]">{room.members.length<2?'把房间码发给朋友，再来一人就能开局。':'所有人按座位顺序行动，语音请用熟悉的软件。'}</p>
          {props.error&&<p role="alert" className="mt-3 text-sm text-[#974631]">{props.error}</p>}
        </section>
      </div>
    </div>
  </main>;
}
