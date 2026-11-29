import { useCallback, useEffect, useRef, useState } from "react";
import { useDecisionCue } from "./use-decision-cue.js";
import { createTableAudio } from "../lib/table-audio.js";
export function useTableAudio(storageKey: string, scope: string | null, decision: string | null, epoch: number, live: boolean) {
  const [enabled, setEnabled] = useState(() => { try { return localStorage.getItem(storageKey) !== "off"; } catch { return true; } });
  const [unlocked, setUnlocked] = useState(false);
  const audio = useRef<ReturnType<typeof createTableAudio> | null>(null), alive = useRef(false);
  const disconnectedEpoch = useRef<number | null>(null);
  const enabledRef = useRef(enabled); enabledRef.current = enabled;
  const unlock = useCallback(async () => {
    if (!audio.current) { audio.current = createTableAudio(); audio.current.setEnabled(enabledRef.current); }
    const instance = audio.current;
    const ready = await instance.unlock();
    if (alive.current && audio.current === instance) setUnlocked(ready);
  }, []);
  useEffect(() => {
    alive.current = true;
    const gesture = (event: Event) => {
      if (event.target instanceof Element && event.target.closest("[data-table-sound-control]")) return;
      if (enabledRef.current) void unlock();
    };
    const visibility = () => {
      if (document.hidden) setUnlocked(false);
      else if (audio.current && enabledRef.current) void unlock();
    };
    document.addEventListener("visibilitychange", visibility);
    window.addEventListener("pointerdown", gesture, { capture: true });
    window.addEventListener("keydown", gesture, { capture: true });
    return () => {
      document.removeEventListener("visibilitychange", visibility);
      alive.current = false; window.removeEventListener("pointerdown", gesture, true); window.removeEventListener("keydown", gesture, true);
      audio.current?.dispose(); audio.current = null;
    };
  }, [unlock]);
  useEffect(() => {
    if (!live) disconnectedEpoch.current = epoch;
  }, [live, epoch]);
  const turn = useCallback(() => audio.current?.play("turn"), []);
  useDecisionCue(scope, decision, live && epoch !== disconnectedEpoch.current && enabled && unlocked, turn);
  const toggle = useCallback(() => {
    const next = !enabled || !unlocked;
    setEnabled(next); enabledRef.current = next; audio.current?.setEnabled(next);
    try { localStorage.setItem(storageKey, next ? "on" : "off"); } catch { /* Optional preference storage. */ }
    if (next) void unlock();
  }, [enabled, unlocked, unlock, storageKey]);
  const step = useCallback(() => audio.current?.play("step"), []);
  return { enabled, unlocked, toggle, step };
}
