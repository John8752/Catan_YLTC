import { useEffect, useRef, useState } from "react";
import type { PokerView } from "@catan/protocol/texas-holdem";
import { pokerEffectTimeline, PokerMotionCursor } from "./motion-cursor.js";
import { createPokerAudio, type PokerSound } from "./poker-audio.js";
const KEY = "yltc-poker-sound";
export function usePokerAudio(game: PokerView | null, epoch: number, live: boolean) {
  const [enabled, setEnabled] = useState(() => { try { return localStorage.getItem(KEY) !== "off"; } catch { return true; } });
  const audio = useRef<ReturnType<typeof createPokerAudio> | null>(null), cursor = useRef(new PokerMotionCursor());
  const preference = useRef(enabled); preference.current = enabled;
  const previous = useRef<{ id: string; epoch: number; revision: number; mine: boolean } | null>(null);
  useEffect(() => {
    audio.current = createPokerAudio(); audio.current.setMuted(!preference.current);
    const gesture = (event: Event) => { if (event.target instanceof Element && event.target.closest("[data-poker-sound-control]")) return; if (preference.current) audio.current?.unlock(); };
    const visibility = () => { if (document.visibilityState !== "visible") audio.current?.stop(); };
    window.addEventListener("pointerdown", gesture, true); window.addEventListener("keydown", gesture, true); document.addEventListener("visibilitychange", visibility);
    return () => { window.removeEventListener("pointerdown", gesture, true); window.removeEventListener("keydown", gesture, true); document.removeEventListener("visibilitychange", visibility); audio.current?.dispose(); audio.current = null; };
  }, []);
  useEffect(() => {
    const batch = cursor.current.consume(game, epoch), old = previous.current;
    const mine = game?.phase.kind === "betting" && game.phase.actorId === game.you.id;
    previous.current = game ? { id: game.id, epoch, revision: game.revision, mine } : null;
    if (batch.reset || !live) audio.current?.stop();
    if (!game || !live || !batch.effects.length) return;
    const timeline = pokerEffectTimeline(batch.effects);
    const settled = new Set<string>();
    for (const { effect: event, delay } of timeline) {
      let sound: PokerSound | null = null;
      switch (event.kind) {
        case "deal": sound = "deal"; break;
        case "action": sound = event.action === "fold" ? "fold" : event.action === "check" ? "check" : event.action === "all-in" ? "all-in" : "chips"; break;
        case "collect": sound = "chips"; break;
        case "board": sound = "board"; break;
        case "showdown": sound = "showdown"; break;
        case "award": case "refund": if (!settled.has(`${event.kind}:${event.playerId}`)) { sound = event.kind === "award" ? "award" : "chips"; settled.add(`${event.kind}:${event.playerId}`); } break;
      }
      if (sound) audio.current?.play(sound, delay / 1000);
    }
    if (old && old.id === game.id && old.epoch === epoch && old.revision + 1 === game.revision && !old.mine && mine) audio.current?.play("turn", Math.min((timeline.at(-1)!.delay + 180) / 1000, .4));
  }, [game, epoch, live]);
  function toggle() { const next = !enabled; preference.current = next; setEnabled(next); audio.current?.setMuted(!next); if (next) audio.current?.unlock(); try { localStorage.setItem(KEY, next ? "on" : "off"); } catch { /* Preference is optional. */ } }
  return { enabled, toggle };
}
