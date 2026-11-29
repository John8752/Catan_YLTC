import type { ManilaCommand } from "@catan/protocol/manila";
import { ManilaRoomGame } from "./games/manila/room-game.js";
import { PokerRoomGame } from "./games/texas-holdem/room-game.js";
import type { PokerRoomRecord } from "./games/texas-holdem/room-types.js";
import type { PokerCommand, PokerSettings } from "@catan/protocol/texas-holdem";
import type { Card } from "@catan/game-core/texas-holdem";
import { isGameType } from "@catan/protocol/platform";
import { CamelRoomGame } from "./games/camel-up/room-game.js";
import type { CamelCommand } from "@catan/game-core/camel-up";
import { randomBytes, randomInt } from "node:crypto";
import { PLAYER_COLORS, type PlayerColor } from "@catan/game-core/primitives";
import type { PlayableRuleProfile, GameCommand } from "@catan/game-core/catan";
import { type RoomView, type GameCommandResponse, type GameCommandReply, type GameHistoryPage } from "@catan/protocol/catan";
import { type AnyRoomView, type GameType, type RoomSession, type LeaveRoomResponse } from "@catan/protocol/platform";
import type { DrawGuessPlayerCommand } from "@catan/game-core/draw-guess";
import type { DrawDraftCommand, DrawGuessRoomView, DrawGuessSettings } from "@catan/protocol/draw-guess";
import type { AnyRoomRecord, RoomListener, Subscription } from "./room-types.js";
import type { RoomBase } from "./room-base.js";
import type { CatanRoomRecord } from "./games/catan/room-types.js";
import type { DrawGuessRoomRecord } from "./games/draw-guess/room-types.js";
import { AccountSeats } from "./account-seats.js";
import type { MatchRepository } from "./database/match-repository.js";
import type { AiCommentator } from "./games/catan/ai-commentary.js";
import { normalizePlayerName, RoomError } from "./room-errors.js";
import { CatanRoomGame } from "./games/catan/room-game.js";
import { DrawGuessRoomGame } from "./games/draw-guess/room-game.js";
import { CarcassonneRoomGame } from "./games/carcassonne/room-game.js";
import type { PlaceCommand } from "@catan/protocol/carcassonne";
import type { RoomCommandAck } from "@catan/protocol/platform";

/** One authoritative directory and one seat/connection lifecycle for every game. */
export class RoomRegistry {
  private readonly rooms = new Map<string, AnyRoomRecord>();
  private readonly subscriptions = new Map<string, Set<Subscription>>();
  private readonly accountSeats = new AccountSeats(this.rooms, this.subscriptions, (room, id) => this.project(room, id));
  private accountIsActive: (accountId: string) => boolean = () => true;
  private readonly nextSeed: () => number;
  private readonly now: () => number;
  private readonly poker: PokerRoomGame;
  private readonly catan: CatanRoomGame;
  private readonly drawGuess: DrawGuessRoomGame;
  private readonly camel: CamelRoomGame;
  private readonly manila: ManilaRoomGame;
  private readonly carcassonne: CarcassonneRoomGame;
  constructor(options: { readonly pokerDeck?: () => Card[]; readonly nextSeed?: () => number; readonly now?: () => number; readonly aiCommentator?: AiCommentator | null } = {}) {
    this.nextSeed = options.nextSeed ?? (() => randomInt(1, 2_147_483_647));
    this.now = options.now ?? Date.now;
    this.poker = new PokerRoomGame((id) => { const room = this.rooms.get(id); return room?.gameId === "texas-holdem" ? room : undefined; }, this.now, (room) => this.notify(room), options.pokerDeck);
    this.camel = new CamelRoomGame(this.now, (room) => this.notify(room));
    this.manila = new ManilaRoomGame(this.now, (room) => this.notify(room));
    this.catan = new CatanRoomGame((id) => { const room = this.rooms.get(id); return room?.gameId === "catan" ? room : undefined; }, this.now, (room) => this.notify(room), options.aiCommentator ?? null);
    this.drawGuess = new DrawGuessRoomGame((id) => { const room = this.rooms.get(id); return room?.gameId === "draw-guess" ? room : undefined; }, this.now, (room) => this.notify(room));
    this.carcassonne = new CarcassonneRoomGame(this.now, (room) => this.notify(room));
  }
  configureAiCommentator(ai: AiCommentator | null) { this.catan.configureAi(ai); }
  configureMatchRepository(repository: MatchRepository, onError: () => void = () => {}) { this.catan.repository = repository; this.catan.onSettlementError = onError; this.drawGuess.repository = repository; this.manila.repository = repository; this.camel.repository = repository; this.carcassonne.repository = repository; this.poker.repository = repository; this.poker.onSettlementError = onError; }
  configureAccountValidation(validate: (accountId: string) => boolean) { this.accountIsActive = validate; }
  accountSeat(accountId: string): RoomSession | null { return this.accountSeats.seat(accountId); }
  prepareAccountTakeover(accountId: string, guestSeat?: { readonly roomId: string; readonly seatToken: string }): () => void { return this.accountSeats.prepare(accountId, guestSeat); }

  createRoom(playerName: string, accountId: null | string, gameId: "catan"): RoomSession<RoomView>;
  createRoom(playerName: string, accountId: string | null, gameId: GameType): RoomSession;
  createRoom(playerName: string, accountId: string | null, gameId: GameType): RoomSession {
    if (!isGameType(gameId)) throw new RoomError("INVALID_REQUEST", "未知游戏");
    const existing = accountId === null ? null : this.accountSeat(accountId);
    if(existing){
      if(existing.room.gameId!==gameId)throw new RoomError("ACCOUNT_BUSY","你已在其他游戏房间，请先离开当前房间");
      return existing;
    }
    const name = normalizePlayerName(playerName);
    const roomId = this.createRoomId();
    const playerId = "player_" + randomBytes(16).toString("hex");
    const seatToken = randomBytes(24).toString("base64url");
    const base: RoomBase = { id: roomId, matchId: null, startedAt: 0, hostPlayerId: playerId, seed: this.createSeed(), revision: 1,
      members: [{ id: playerId, seatToken, accountId, name, color: PLAYER_COLORS[0] }], appliedCommands: new Set(), lastActiveAt: this.now() };
    const room = this.createGameRoom(gameId,base);
    this.rooms.set(roomId, room);
    return { roomId, playerId, seatToken, room: this.project(room, playerId) };
  }
  joinRoom(roomId: string, playerName: string, accountId: string | null = null): RoomSession {
    const existing = accountId === null ? null : this.accountSeat(accountId);
    if(existing){
      if(existing.roomId!==roomId.trim().toUpperCase())throw new RoomError("ACCOUNT_BUSY","你已在其他房间，请先离开当前房间");
      return existing;
    }
    const room = this.requireRoom(roomId); const name = normalizePlayerName(playerName);
    if (room.game !== null) throw new RoomError("ROOM_ALREADY_STARTED", "房间已开局");
    const cap = this.capacity(room);
    if (room.members.length >= cap) throw new RoomError("ROOM_FULL", "房间已满");
    const color = PLAYER_COLORS.find((candidate) => !room.members.some((member) => member.color === candidate));
    if (!color) throw new RoomError("ROOM_FULL", "房间已满");
    const playerId = "player_" + randomBytes(16).toString("hex"); const seatToken = randomBytes(24).toString("base64url");
    room.members.push({ id: playerId, seatToken, accountId, name, color }); room.revision++; this.notify(room);
    return { roomId: room.id, playerId, seatToken, room: this.project(room, playerId) };
  }
  startRoom(roomId: string, seatToken: string): AnyRoomView {
    const room = this.requireRoom(roomId); const member = this.credential(room, seatToken);
    if (member.id !== room.hostPlayerId) throw new RoomError("ONLY_HOST_CAN_START", "只有房主可以开始游戏");
    if (room.game !== null) throw new RoomError("ROOM_ALREADY_STARTED", "房间已开局");
    // Finished rooms can coexist with a newer active seat. Never reactivate a linked account twice.
    for (const member of room.members) {
      const active = member.accountId === null ? null : this.accountSeat(member.accountId);
      if (active && active.roomId !== room.id) throw new RoomError("ACCOUNT_BUSY", "有玩家已在另一个房间，请先退出旧座位");
    }
    switch(room.gameId){
      case "catan":this.catan.start(room);break;
      case "draw-guess":this.drawGuess.start(room);break;
      case "camel-up":this.camel.start(room);break;
      case "manila":this.manila.start(room);break;
      case "carcassonne":this.carcassonne.start(room);break;
      case "texas-holdem":this.poker.start(room);break;
      default:this.unknownGame(room);
    }
    room.revision++; this.notify(room); return this.project(room, member.id);
  }
  returnToLobby(roomId: string, seatToken: string, matchId: string): AnyRoomView {
    const room = this.requireRoom(roomId); const member = this.credential(room, seatToken);
    if (member.id !== room.hostPlayerId) throw new RoomError("ONLY_HOST_CAN_CONFIGURE", "只有房主可以再来一局");
    if (room.matchId !== matchId || room.game?.phase.kind !== "finished") throw new RoomError("MATCH_NOT_FINISHED", "当前对局尚未结束或已更换");
    for (const seat of room.members) {
      const active = seat.accountId === null ? null : this.accountSeat(seat.accountId);
      if (active && active.roomId !== room.id) throw new RoomError("ACCOUNT_BUSY", "有玩家已在另一个房间，请先释放这个房间的座位");
    }
    switch(room.gameId){
      case "catan":this.catan.reset(room);break;
      case "draw-guess":this.drawGuess.reset(room);break;
      case "camel-up":this.camel.reset(room);break;
      case "manila":this.manila.reset(room);break;
      case "carcassonne":this.carcassonne.reset(room);break;
      case "texas-holdem":this.poker.reset(room);break;
      default:this.unknownGame(room);
    }
    for (const sub of this.subscriptions.get(room.id) ?? []) if (sub.eventAfterRevision !== undefined) sub.eventAfterRevision = null;
    room.seed = this.createSeed(room.seed); room.revision++; this.notify(room); return this.project(room, member.id);
  }
  updatePlayerColor(roomId: string, seatToken: string, revision: number, color: PlayerColor): AnyRoomView {
    const room = this.openLobby(roomId, seatToken, revision); const member = this.credential(room, seatToken);
    if (!PLAYER_COLORS.includes(color)) throw new RoomError("INVALID_REQUEST", "未知颜色");
    if (member.color === color) return this.project(room, member.id);
    if (room.members.some((m) => m.color === color)) throw new RoomError("PLAYER_COLOR_TAKEN", "这个颜色已经被其他玩家选择");
    member.color = color; room.revision++; this.notify(room); return this.project(room, member.id);
  }
  shuffleMembers(roomId: string, seatToken: string, revision: number): AnyRoomView {
    const room = this.openLobby(roomId, seatToken, revision); const member = this.credential(room, seatToken);
    if (member.id !== room.hostPlayerId) throw new RoomError("ONLY_HOST_CAN_SHUFFLE", "只有房主可以打乱玩家顺序");
    if (room.members.length < 2) return this.project(room, member.id);
    const previous = room.members.map((m) => m.id);
    for (let i = room.members.length - 1; i > 0; i--) { const j = randomInt(i + 1); [room.members[i], room.members[j]] = [room.members[j]!, room.members[i]!]; }
    if (room.members.every((m, i) => m.id === previous[i])) room.members.push(room.members.shift()!);
    room.revision++; this.notify(room); return this.project(room, member.id);
  }
  leaveRoom(roomId: string, seatToken: string): LeaveRoomResponse {
    const room = this.requireRoom(roomId); const member = this.credential(room, seatToken);
    if (room.game !== null && room.game.phase.kind !== "finished") throw new RoomError("CANNOT_LEAVE_STARTED_GAME", "对局中请保留座位，方便断线重连");
    room.members.splice(room.members.indexOf(member), 1);
    const subs = this.subscriptions.get(room.id);
    for (const sub of subs ?? []) if (sub.playerId === member.id) { subs!.delete(sub); sub.onClosed?.(); }
    if (subs?.size === 0) this.subscriptions.delete(room.id);
    if (room.members.length === 0) { this.remove(room); return { roomDeleted: true, newHostPlayerId: null }; }
    if (room.hostPlayerId === member.id) room.hostPlayerId = room.members[0]!.id;
    room.revision++; this.notify(room); return { roomDeleted: false, newHostPlayerId: room.hostPlayerId };
  }
  disbandRoom(roomId: string, seatToken: string) {
    const room = this.requireRoom(roomId); const member = this.credential(room, seatToken);
    if (member.id !== room.hostPlayerId) throw new RoomError("ONLY_HOST_CAN_DISBAND", "只有房主可以解散房间");
    for (const sub of this.subscriptions.get(room.id) ?? []) { try { sub.onClosed?.(); } catch { /* Other seats still close. */ } }
    this.remove(room);
  }
  getRoom(roomId: string, seatToken: string, after?: number | null): AnyRoomView {
    const room = this.requireRoom(roomId); const member = this.credential(room, seatToken);
    if (room.gameId === "catan" && after != null && (!room.game || after > room.game.revision)) throw new RoomError("INVALID_REQUEST", "记录游标无效");
    return this.project(room, member.id, after);
  }
  subscribe(roomId: string, seatToken: string, listener: RoomListener, onClosed?: () => void, onReplaced?: () => void, incremental = false): () => void {
    const room = this.requireRoom(roomId); const member = this.credential(room, seatToken);
    const sub: Subscription = { playerId: member.id, listener, onClosed, onReplaced, eventAfterRevision: incremental && room.gameId === "catan" ? null : undefined };
    const subs = this.subscriptions.get(room.id) ?? new Set<Subscription>(); subs.add(sub); this.subscriptions.set(room.id, subs);
    listener(this.project(room, member.id, sub.eventAfterRevision));
    if (sub.eventAfterRevision !== undefined) sub.eventAfterRevision = room.game?.revision ?? null;
    return () => { subs.delete(sub); if (subs.size === 0) this.subscriptions.delete(room.id); };
  }
  evictIdleRooms(idleMs: number): string[] {
    const ids: string[] = [];
    for (const room of this.rooms.values()) if (!(this.subscriptions.get(room.id)?.size) && room.lastActiveAt <= this.now() - idleMs) { ids.push(room.id); this.remove(room); }
    return ids;
  }
  get roomCount() { return this.rooms.size; }
  dispose() { this.catan.dispose(); this.drawGuess.dispose(); this.poker.dispose(); }

  // Typed game entry points. HTTP dispatch validates the corresponding DTO before calling these.
  updateSettings(roomId: string, seatToken: string, revision: number, settings: { readonly ruleProfile: PlayableRuleProfile; readonly victoryPointsToWin: number; readonly bankCountsPublic?: boolean | undefined }): RoomView {
    const room = this.catanRoom(this.configurable(roomId, seatToken, revision)); this.catan.settings(room, settings);
    room.revision++; this.notify(room); return this.catan.project(room, room.hostPlayerId);
  }
  rerollMap(roomId: string, seatToken: string, revision: number): RoomView {
    const room = this.catanRoom(this.configurable(roomId, seatToken, revision)); room.seed = this.createSeed(room.seed);
    room.revision++; this.notify(room); return this.catan.project(room, room.hostPlayerId);
  }
  updateDrawSettings(roomId: string, seatToken: string, revision: number, settings: DrawGuessSettings): DrawGuessRoomView {
    const room = this.drawRoom(this.configurable(roomId, seatToken, revision)); this.drawGuess.settings(room, settings);
    room.revision++; this.notify(room); return this.drawGuess.project(room, room.hostPlayerId);
  }
  executeManilaCommand(roomId: string, seatToken: string, commandId: string, command: ManilaCommand): RoomCommandAck {
    const room = this.requireRoom(roomId); const member = this.credential(room, seatToken);
    if (room.gameId !== "manila") throw new RoomError("WRONG_GAME", "此操作仅适用于马尼拉");
    return this.manila.command(room, member.id, commandId, command);
  }
  executeCamelCommand(roomId: string, seatToken: string, commandId: string, command: CamelCommand): RoomCommandAck {
    const room = this.requireRoom(roomId); const member = this.credential(room, seatToken);
    if (room.gameId !== "camel-up") throw new RoomError("WRONG_GAME", "此操作仅适用于骆驼大赛");
    return this.camel.command(room, member.id, commandId, command);
  }
  updatePokerSettings(roomId: string, seatToken: string, revision: number, settings: PokerSettings) {
    const room = this.pokerRoom(this.configurable(roomId, seatToken, revision)); this.poker.settings(room, settings);
    room.revision++; this.notify(room); return this.poker.project(room, room.hostPlayerId);
  }
  executePokerCommand(roomId: string, seatToken: string, commandId: string, command: PokerCommand): RoomCommandAck {
    const room = this.pokerRoom(this.requireRoom(roomId)); const member = this.credential(room, seatToken);
    return this.poker.command(room, member.id, commandId, command);
  }
  acknowledgeDrawCommand(roomId: string, seatToken: string, commandId: string, command: Extract<DrawGuessPlayerCommand, { type: "submit" | "react" }>) {
    const room = this.drawRoom(this.requireRoom(roomId));
    return this.drawGuess.acknowledge(room, this.credential(room, seatToken).id, commandId, command);
  }
  saveDrawDraft(roomId: string, seatToken: string, commandId: string, command: DrawDraftCommand) {
    const room = this.drawRoom(this.requireRoom(roomId));
    return this.drawGuess.checkpoint(room, this.credential(room, seatToken).id, commandId, command);
  }
  executeDrawCommand(roomId: string, seatToken: string, commandId: string, command: DrawGuessPlayerCommand): DrawGuessRoomView {
    const room = this.drawRoom(this.requireRoom(roomId)); const member = this.credential(room, seatToken);
    return this.drawGuess.command(room, member.id, commandId, command);
  }
  executeCarcassonneCommand(roomId: string, seatToken: string, commandId: string, command: PlaceCommand): RoomCommandAck {
    const room = this.requireRoom(roomId);
    if (room.gameId !== "carcassonne") throw new RoomError("WRONG_GAME", "此操作仅适用于卡卡颂");
    return this.carcassonne.command(room, this.credential(room, seatToken).id, commandId, command);
  }
  executeCommand(roomId: string, seatToken: string, commandId: string, expectedRevision: number, command: GameCommand): GameCommandResponse;
  executeCommand(roomId: string, seatToken: string, commandId: string, expectedRevision: number, command: GameCommand, responseMode: "ack" | undefined, matchId?: string): GameCommandReply;
  executeCommand(roomId: string, seatToken: string, commandId: string, expectedRevision: number, command: GameCommand, responseMode?: "ack", matchId?: string): GameCommandReply {
    const room = this.catanRoom(this.requireRoom(roomId)); const member = this.credential(room, seatToken);
    return this.catan.command(room, member.id, commandId, expectedRevision, command, responseMode, matchId);
  }
  getHistory(roomId: string, seatToken: string, gameId: string, beforeRevision?: number): GameHistoryPage {
    const room = this.catanRoom(this.requireRoom(roomId)); const member = this.credential(room, seatToken);
    return this.catan.history(room, member.id, gameId, beforeRevision);
  }
  tableIntentAvailable(roomId: string, seatToken: string): boolean {
    const room = this.catanRoom(this.requireRoom(roomId)); const member = this.credential(room, seatToken);
    return this.catan.tableIntentAvailable(room, member.id);
  }
  recordTableIntentUse(roomId: string, seatToken: string, matchId: string, turnNumber: number) {
    const room = this.catanRoom(this.requireRoom(roomId)); const member = this.credential(room, seatToken);
    this.catan.recordTableIntentUse(room, member.id, matchId, turnNumber);
  }
  getCatanRoom(roomId: string, seatToken: string, after?: number | null): RoomView {
    const view = this.getRoom(roomId, seatToken, after); if (view.gameId !== "catan") throw new RoomError("WRONG_GAME", "此操作仅适用于卡坦"); return view;
  }
  startCatanRoom(roomId: string, seatToken: string): RoomView {
    this.getCatanRoom(roomId, seatToken); const view = this.startRoom(roomId, seatToken);
    if (view.gameId !== "catan") throw new RoomError("WRONG_GAME", "游戏不匹配"); return view;
  }

  private unknownGame(_value:never):never { throw new RoomError("INVALID_REQUEST","未注册的游戏"); }
  private createGameRoom(gameId:GameType,base:RoomBase):AnyRoomRecord {
    switch(gameId){
      case "catan":return this.catan.create(base);
      case "draw-guess":return this.drawGuess.create(base);
      case "camel-up":return this.camel.create(base);
      case "manila":return this.manila.create(base);
      case "carcassonne":return this.carcassonne.create(base);
      case "texas-holdem":return this.poker.create(base);
      default:return this.unknownGame(gameId);
    }
  }
  private capacity(room:AnyRoomRecord):number {
    switch(room.gameId){
      case "catan":return this.catan.capacity(room);
      case "draw-guess":return this.drawGuess.capacity();
      case "camel-up":return this.camel.capacity();
      case "manila":return this.manila.capacity();
      case "carcassonne":return this.carcassonne.capacity();
      case "texas-holdem":return this.poker.capacity();
      default:return this.unknownGame(room);
    }
  }
  private requireRoom(roomId: string): AnyRoomRecord {
    const room = this.rooms.get(roomId.trim().toUpperCase()); if (!room) throw new RoomError("ROOM_NOT_FOUND", "房间不存在");
    if(!isGameType(room.gameId))throw new RoomError("INVALID_REQUEST","未注册的游戏");
    room.lastActiveAt = this.now(); return room;
  }
  private credential(room: AnyRoomRecord, token: string) {
    const member = room.members.find((m) => m.seatToken === token);
    if (!member) throw new RoomError("PLAYER_NOT_FOUND", "座位凭证已失效");
    if (member.accountId !== null && !this.accountIsActive(member.accountId)) { this.prepareAccountTakeover(member.accountId)(); throw new RoomError("PLAYER_NOT_FOUND", "账号登录已失效，请重新登录"); }
    return member;
  }
  private openLobby(roomId: string, token: string, revision: number) {
    const room = this.requireRoom(roomId); this.credential(room, token);
    if (room.game !== null) throw new RoomError("ROOM_ALREADY_STARTED", "开局后不能更改房间设置");
    if (room.revision !== revision) throw new RoomError("STALE_ROOM_REVISION", "房间已更新，请重试"); return room;
  }
  private configurable(roomId: string, token: string, revision: number) {
    const room = this.openLobby(roomId, token, revision);
    if (this.credential(room, token).id !== room.hostPlayerId) throw new RoomError("ONLY_HOST_CAN_CONFIGURE", "只有房主可以修改设置"); return room;
  }
  private catanRoom(room: AnyRoomRecord): CatanRoomRecord { if (room.gameId !== "catan") throw new RoomError("WRONG_GAME", "此操作仅适用于卡坦"); return room; }
  private pokerRoom(room: AnyRoomRecord): PokerRoomRecord { if (room.gameId !== "texas-holdem") throw new RoomError("WRONG_GAME", "此操作仅适用于德州扑克"); return room; }
  private drawRoom(room: AnyRoomRecord): DrawGuessRoomRecord { if (room.gameId !== "draw-guess") throw new RoomError("WRONG_GAME", "此操作仅适用于传画猜词"); return room; }
  private project(room: AnyRoomRecord, id: string, after?: number | null): AnyRoomView {
    if (!room.members.some((m) => m.id === id)) throw new RoomError("PLAYER_NOT_FOUND", "玩家不属于这个房间");
    switch(room.gameId){
      case "catan":return this.catan.project(room,id,after);
      case "draw-guess":return this.drawGuess.project(room,id);
      case "camel-up":return this.camel.project(room,id);
      case "manila":return this.manila.project(room,id);
      case "carcassonne":return this.carcassonne.project(room,id);
      case "texas-holdem":return this.poker.project(room,id);
      default:return this.unknownGame(room);
    }
  }
  private notify(room: AnyRoomRecord) {
    for (const sub of this.subscriptions.get(room.id) ?? []) {
      sub.listener(this.project(room, sub.playerId, sub.eventAfterRevision));
      if (sub.eventAfterRevision !== undefined) sub.eventAfterRevision = room.game?.revision ?? null;
    }
  }
  private remove(room: AnyRoomRecord) { if (room.gameId === "catan") this.catan.cancel(room.id); else if (room.gameId === "draw-guess") this.drawGuess.cancel(room.id); else if (room.gameId === "texas-holdem") this.poker.cancel(room.id); this.rooms.delete(room.id); this.subscriptions.delete(room.id); }
  private createRoomId() {
    for (let i = 0; i < 20; i++) { const id = randomBytes(3).toString("hex").toUpperCase(); if (!this.rooms.has(id)) return id; }
    throw new Error("Unable to allocate a unique room id");
  }
  private createSeed(excluded?: number) {
    for (let i = 0; i < 20; i++) { const seed = this.nextSeed(); if (Number.isInteger(seed) && seed > 0 && seed < 2_147_483_647 && seed !== excluded) return seed; }
    throw new Error("Unable to allocate a game seed");
  }
}
