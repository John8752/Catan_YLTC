import type { GameView } from "@catan/protocol/catan";
import { useCallback, useEffect, useRef, useState } from "react";
import { useDecisionCue } from "../hooks/use-decision-cue.js";
import { createGameAudio } from "./game-audio.js";

const SOUND_SETTING = "catan-yltc-sound";
function readEnabled() {
  try { return localStorage.getItem(SOUND_SETTING) !== "off"; } catch { return true; }
}

export function useGameSounds(game: GameView | null, snapshotEpoch: number, live: boolean) {
  const [audio] = useState(createGameAudio);
  const [enabled, setEnabled] = useState(readEnabled), [unlocked, setUnlocked] = useState(false);
  const alive = useRef(false), disconnected = useRef<number | null>(null);
  const baseline = useRef({ identity: "", epoch: -1, revision: 0 });
  const identity = game ? `${game.id}:${game.you.id}` : "";
  const stale = identity === baseline.current.identity && snapshotEpoch === baseline.current.epoch && (game?.revision ?? 0) < baseline.current.revision;
  const unlock = useCallback(async () => {
    const ready = await audio.unlock();
    if (alive.current) setUnlocked(ready);
  }, [audio]);
  useEffect(() => {
    alive.current = true;
    const gesture = (event: Event) => {
      if (event.target instanceof Element && event.target.closest("[data-table-sound-control]")) return;
      void unlock();
    };
    const visibility = () => { if (document.hidden) setUnlocked(false); else void unlock(); };
    document.addEventListener("pointerup", gesture);
    document.addEventListener("keydown", gesture);
    document.addEventListener("visibilitychange", visibility);
    return () => {
      alive.current = false;
      document.removeEventListener("pointerup", gesture);
      document.removeEventListener("keydown", gesture);
      document.removeEventListener("visibilitychange", visibility);
      audio.dispose();
    };
  }, [audio, unlock]);

  useEffect(() => { audio.setMuted(!enabled); }, [audio, enabled]);
  useEffect(() => {
    if (!live) disconnected.current = snapshotEpoch;
    if (stale) return;
    const previous = baseline.current;
    if (game && live && !document.hidden && disconnected.current !== snapshotEpoch
      && identity === previous.identity && snapshotEpoch === previous.epoch && game.revision > previous.revision
      && game.effects.some(effect => effect.kind === "dice-roll" && effect.revision > previous.revision)) audio.play("dice-roll");
    baseline.current = { identity, epoch: snapshotEpoch, revision: game?.revision ?? 0 };
  }, [audio, game, identity, live, snapshotEpoch, stale]);

  const turn = game?.effects.find(effect => effect.kind === "action-attention" && effect.sound === "your-turn");
  const playTurn = useCallback(() => audio.play("your-turn"), [audio]);
  useDecisionCue(identity, turn?.id ?? null, enabled && unlocked && live && !stale && disconnected.current !== snapshotEpoch, playTurn);

  return { enabled, toggle: () => {
    const next = !enabled;
    audio.setMuted(!next);
    if (next) void unlock();
    setEnabled(next);
    try { localStorage.setItem(SOUND_SETTING, next ? "on" : "off"); } catch { /* Preference remains usable for this page. */ }
  } };
}
