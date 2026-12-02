import { unregisteredGame } from "@catan/protocol/platform";
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import type { AccountView, AuthResponse, AnyRoomView, GameType } from "@catan/protocol/platform";
import { getAccount } from "./auth-api.js";
import { setAccountCsrf } from "./auth-headers.js";
import { AccountControl } from "./components/AccountControl.js";
import { Welcome } from "./components/Welcome.js";
import { createGameRoomPolicy } from "./games/room-sync.js";
import { RoomUpdates, RoomSessionChangedError } from "./room-updates.js";
import { useRoomConnection } from "./hooks/use-room-connection.js";
import { ApiError } from "./http.js";
import { createRoom, joinRoom, startRoom, leaveRoom, disbandRoom, returnToLobby } from "./api.js";
import { type PlayerSession } from "./room-session.js";
import { adoptLegacyTabSession, createPlayerSessionStore, seatSlotFromLocation } from "./player-session.js";

const PokerTable = lazy(() => import("./games/texas-holdem/PokerTable.js").then((module) => ({ default: module.PokerTable })));
const ManilaGuide = lazy(() => import("./games/manila/ManilaGuide.js").then(m => ({ default: m.ManilaGuide })));
const ManilaTable = lazy(() => import("./games/manila/ManilaTable.js").then((module) => ({ default: module.ManilaTable })));
const CatanTable = lazy(() => import("./games/catan/CatanTable.js").then((module) => ({ default: module.CatanTable })));
const DrawGuessTable = lazy(() => import("./games/draw-guess/DrawGuessTable.js").then((module) => ({ default: module.DrawGuessTable })));
const CarcassonneTable = lazy(() => import("./games/carcassonne/CarcassonneTable.js").then((module) => ({ default: module.CarcassonneTable })));

const CamelTable = lazy(() => import("./games/camel-up/CamelTable.js").then((module) => ({ default: module.CamelTable })));
const LobbyRoom = lazy(() => import("./lobby-dispatch.js").then(module => ({ default: module.LobbyRoom })));
const AstrologyApp = lazy(() => import("./games/astrology/AstrologyApp.js").then(module => ({default:module.AstrologyApp})));

/** Account, room and connection shell. Game-specific controls live in games/<gameId>. */
export function App() {
  if (window.location.pathname === "/astrology" || window.location.pathname === "/astrology/") return <Suspense fallback={<main className="min-h-svh bg-[#060c17] p-8 text-[#e7d4b4]"><p role="status">正在展开这片星空…</p></main>}><AstrologyApp/></Suspense>;
  return <RoomApp/>;
}
function RoomApp() {
  const [playerSessionStore] = useState(() => {
    adoptLegacyTabSession(window.sessionStorage, window.localStorage);
    return createPlayerSessionStore(window.localStorage, seatSlotFromLocation(window.location.search));
  });
  const [account, setAccount] = useState<AccountView | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [session, setSession] = useState<PlayerSession | null>(() => playerSessionStore.read());
  const [room, renderRoom] = useState<AnyRoomView | null>(null);
  const [updates] = useState(() => new RoomUpdates(session, renderRoom, createGameRoomPolicy));
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const [error, setError] = useState<string | null>(null);
  const { connectionState, snapshotEpoch } = useRoomConnection(session, authReady, updates, {
    onSynced: () => setError(null),
    onError: (caught) => setError(errorMessage(caught)),
    onClosed: (reason, message) => { if (reason === "account_session_replaced") clearAccount(); else clearCurrentSession(); setError(message); },
    onInvalidSeat: (message) => { clearAccount(); setError(message); },
  });
  useEffect(() => {
    let active = true;
    void getAccount().then((response) => { if (active && response) installAccount(response); })
      .catch(() => { /* Accounts are optional. */ }).finally(() => active && setAuthReady(true));
    return () => { active = false; };
  }, []);
  function installAccount(response: AuthResponse) {
    setAccount(response.account); setAccountCsrf(response.csrfToken);
    if (response.activeSeat) { const { roomId, playerId, seatToken, room: view } = response.activeSeat;
      storeSession({ roomId, playerId, seatToken }); updates.accept(view, { roomId, playerId, seatToken }); }
  }
  function clearAccount() { setAccount(null); setAccountCsrf(null); clearCurrentSession(); }
  function clearCurrentSession() { playerSessionStore.clear(); setSession(null); updates.reset(null); setError(null); }
  function storeSession(next: PlayerSession) { updates.reset(next); playerSessionStore.write(next); setSession(next); }
  function setRoom(view: AnyRoomView) { if (session) updates.accept(view, session); }
  async function runBusy(action: () => Promise<void>) {
    if (busyRef.current) return;
    busyRef.current = true; setBusy(true); setError(null);
    try { await action(); }
    catch (caught) {
      if (caught instanceof RoomSessionChangedError) return;
      if (caught instanceof ApiError && caught.code === "AUTH_REQUIRED") clearAccount();
      setError(errorMessage(caught));
    } finally { busyRef.current = false; setBusy(false); }
  }
  async function handleCreate(name: string, gameId: GameType) {
    await runBusy(async () => { const next = await createRoom(name, gameId);
      storeSession({ roomId: next.roomId, playerId: next.playerId, seatToken: next.seatToken }); updates.accept(next.room, next); });
  }
  async function handleJoin(id: string, name: string) {
    await runBusy(async () => { const next = await joinRoom(id, name);
      storeSession({ roomId: next.roomId, playerId: next.playerId, seatToken: next.seatToken }); updates.accept(next.room, next); });
  }
  async function handleStart() { if (session) await runBusy(async () => setRoom(await startRoom(session))); }
  async function handleLeave() { if (session) await runBusy(async () => { await leaveRoom(session); clearCurrentSession(); }); }
  async function handleDisband() { if (session) await runBusy(async () => { await disbandRoom(session); clearCurrentSession(); }); }
  async function handleReplay() { if (session && room?.matchId) await runBusy(async () => setRoom(await returnToLobby(session, room.matchId!))); }
  const accountControl = <AccountControl account={account} session={session} onLogin={installAccount} onLogout={clearAccount} onProfile={setAccount} />;
  const compactAccountControl = <AccountControl compact account={account} session={session} onLogin={installAccount} onLogout={clearAccount} onProfile={setAccount} />;
  if (!session) return <Welcome gameGuides={{ manila: <Suspense fallback={null}><div className="mb-3"><ManilaGuide /></div></Suspense> }} busy={busy || !authReady} error={error} onCreate={handleCreate} onJoin={handleJoin} accountControl={accountControl} compactAccountControl={compactAccountControl} defaultPlayerName={account?.displayName ?? ""} />;
  if (!room) return <main className="loading-table"><span className="brand-mark" aria-hidden="true">⬡</span><p>{error ?? "正在重新铺好桌面…"}</p>
    <button className="quiet-button" type="button" onClick={clearCurrentSession}>返回大厅选择游戏</button></main>;
  const common = { session, busy, error, connectionState, accountControl, setRoom, runBusy, handleStart, handleLeave, handleDisband, onReturnToLobby: handleReplay };
  function table(view:AnyRoomView){
    if (view.game === null) return <LobbyRoom key={view.id} {...common} room={view} />;
    switch(view.gameId){
      case "catan":return <CatanTable key={view.id} {...common} room={view} updates={updates} snapshotEpoch={snapshotEpoch} compactAccountControl={compactAccountControl}/>;
      case "draw-guess":return <DrawGuessTable key={view.id} {...common} room={view} updates={updates} snapshotEpoch={snapshotEpoch}/>;
      case "camel-up":return <CamelTable key={view.id} {...common} room={view} updates={updates} snapshotEpoch={snapshotEpoch}/>;
      case "carcassonne":return <CarcassonneTable key={view.id} {...common} room={view} updates={updates} snapshotEpoch={snapshotEpoch}/>;
      case "texas-holdem":return <PokerTable key={view.id} {...common} room={view} updates={updates} snapshotEpoch={snapshotEpoch}/>;
      case "manila":return <ManilaTable key={view.id} {...common} room={view} updates={updates} snapshotEpoch={snapshotEpoch} />;
      default:return unregisteredGame(view);
    }
  }
  return <Suspense fallback={<main className="loading-table"><p role="status">正在准备游戏桌面…</p></main>}>{table(room)}</Suspense>;
}
function errorMessage(error: unknown) { return error instanceof Error ? error.message : "发生了未知错误"; }
