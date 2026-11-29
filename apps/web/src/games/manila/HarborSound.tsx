import { useCallback, useEffect, useRef, useState } from "react";
import { Volume2, VolumeX } from "lucide-react";
import type { ManilaView } from "@catan/protocol/manila";
import { useDecisionCue } from "../../hooks/use-decision-cue.js";
import { Button } from "../../components/ui/button.js";
import { harborAudio } from "./harbor-audio.js";
const key = "yltc-manila-sound";
export function HarborSound({ game, epoch, live }: { game: ManilaView; epoch: number; live: boolean }) {
  const [enabled, setEnabled] = useState(() => {
    try {
      return localStorage.getItem(key) !== "off";
    } catch {
      return true;
    }
  });
  const [ready, setReady] = useState(false);
  const player = useRef<ReturnType<typeof harborAudio> | null>(null);
  const disconnectedEpoch = useRef<number | null>(null);
  const previouslyUnlocked = useRef(false);
  const preference = useRef(enabled); preference.current = enabled;
  const previous = useRef<{ id: string; revision: number; epoch: number; live: boolean } | null>(null);
  const release = useCallback(() => {
    player.current?.release();
    player.current = null;
  }, []);
  const unlock = useCallback(async () => {
    const audio = (player.current ??= harborAudio());
    const ok = await audio.unlock();
    if (audio === player.current) { setReady(ok); if (ok) previouslyUnlocked.current = true; }
  }, []);
  useEffect(() => {
    const hidden = () => {
      if (document.hidden) {
        release();
        setReady(false);
        previous.current = null;
      } else if (preference.current && previouslyUnlocked.current) void unlock();
    };
    document.addEventListener("visibilitychange", hidden);
    return () => {
      document.removeEventListener("visibilitychange", hidden);
      release();
    };
  }, [release, unlock]);
  useEffect(() => {
    if (!enabled || ready) return;
    const gesture = (e: Event) => {
      if (!(e.target instanceof Element && e.target.closest("[data-manila-sound]"))) void unlock();
    };
    window.addEventListener("pointerdown", gesture, true);
    window.addEventListener("keydown", gesture, true);
    return () => {
      window.removeEventListener("pointerdown", gesture, true);
      window.removeEventListener("keydown", gesture, true);
    };
  }, [enabled, ready, unlock]);
  useEffect(() => {
    if (!live) disconnectedEpoch.current = epoch;
    const prior = previous.current;
    previous.current = { id: game.id, revision: game.revision, epoch, live };
    if (
      live &&
      prior?.live &&
      prior.id === game.id &&
      prior.epoch === epoch &&
      game.revision === prior.revision + 1 &&
      enabled &&
      ready &&
      !document.hidden &&
      game.lastEvent
    )
      player.current?.play(game.lastEvent);
  }, [game.id, game.revision, game.lastEvent, epoch, enabled, ready, live]);
  const active = enabled && ready;
  const chime = useCallback(() => player.current?.play("turn"), []);
  useEffect(() => () => player.current?.stopTurn(), [game.id, game.you.id, game.decisionId, epoch, live]);
  useDecisionCue(`${game.id}/${game.you.id}`, game.decisionId, live && disconnectedEpoch.current !== epoch && active, chime);
  function toggle() {
    const next = !active;
    setEnabled(next);
    try {
      localStorage.setItem(key, next ? "on" : "off");
    } catch {
      /* Optional preference. */
    }
    if (next) void unlock();
    else {
      release();
      setReady(false);
    }
  }
  const Icon = active ? Volume2 : VolumeX;
  return (
    <Button
      data-manila-sound
      variant="ghost"
      size="icon"
      className="size-11"
      aria-label={active ? "关闭音效" : "开启音效"}
      aria-pressed={active}
      onClick={toggle}
    >
      <Icon />
    </Button>
  );
}
