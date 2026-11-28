import { useCallback, useEffect, useRef, useState } from "react";
import type { CamelGameView } from "@catan/protocol/camel-up";
import { createRaceAudio } from "./race-audio.js";
const STORAGE_KEY = "yltc-camel-up-sound";
export function useRaceAudio(game: CamelGameView | null, epoch: number) {
  const [enabled, setEnabled] = useState(() => { try { return localStorage.getItem(STORAGE_KEY) !== "off"; } catch { return true; } });
  const [unlocked, setUnlocked] = useState(false);
  const audio = useRef<ReturnType<typeof createRaceAudio> | null>(null), alive = useRef(false);
  const seen = useRef<{ id: string; epoch: number; revision: number; mine: boolean } | null>(null);
  const enabledRef = useRef(enabled); enabledRef.current = enabled;
  const unlock = useCallback(async () => {
    if (!audio.current) { audio.current = createRaceAudio(); audio.current.setEnabled(enabledRef.current); }
    const ready = await audio.current.unlock();
    if (alive.current) setUnlocked(ready);
  }, []);
  useEffect(() => {
    alive.current = true;
    const gesture = (event: Event) => {
      if (event.target instanceof Element && event.target.closest("[data-camel-sound-control]")) return;
      if (enabledRef.current) void unlock();
    };
    window.addEventListener("pointerdown", gesture, { capture: true });
    window.addEventListener("keydown", gesture, { capture: true });
    return () => {
      alive.current = false; window.removeEventListener("pointerdown", gesture, true); window.removeEventListener("keydown", gesture, true);
      audio.current?.dispose(); audio.current = null;
    };
  }, [unlock]);
  useEffect(() => {
    if (!game) { seen.current = null; return; }
    const mine = game.phase.kind === "racing" && game.phase.activePlayerId === game.you.id;
    const previous = seen.current;
    seen.current = { id: game.id, epoch, revision: game.revision, mine };
    if (previous && previous.id === game.id && previous.epoch === epoch && game.revision === previous.revision + 1 && !previous.mine && mine) audio.current?.play("turn");
  }, [game, epoch]);
  const toggle = useCallback(() => {
    const next = !enabled || !unlocked;
    setEnabled(next); enabledRef.current = next; audio.current?.setEnabled(next);
    try { localStorage.setItem(STORAGE_KEY, next ? "on" : "off"); } catch { /* Optional preference storage. */ }
    if (next) void unlock();
  }, [enabled, unlocked, unlock]);
  const step = useCallback(() => audio.current?.play("step"), []);
  return { enabled, unlocked, toggle, step };
}
