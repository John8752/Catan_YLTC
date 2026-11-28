import { useEffect, useRef, useState } from "react";
import type { CamelGameView } from "@catan/protocol/camel-up";
import { playbackDuration } from "./roll-timeline.js";
interface Playback { game: CamelGameView | null; effect: CamelGameView["effect"] }
/** Queue public live views; snapshots cancel playback and establish a new baseline. */
export function useRacePlayback(game: CamelGameView | null, snapshotEpoch: number) {
  const [completedGame,setCompletedGame]=useState(game);
  const [baseline, setBaseline] = useState(0);
  const [playback, setPlayback] = useState<Playback>({ game, effect: null });
  const seen = useRef<{ game: CamelGameView; epoch: number } | null>(null);
  const queue = useRef<{ game: CamelGameView; duration: number }[]>([]);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    const previous = seen.current;
    seen.current = game ? { game, epoch: snapshotEpoch } : null;
    const reset = () => {
      if (timer.current) clearTimeout(timer.current);
      timer.current = null; queue.current = []; setCompletedGame(game); setBaseline(value => value + 1); setPlayback({ game, effect: null });
    };
    if (!game || !previous || previous.game.id !== game.id || previous.epoch !== snapshotEpoch) { reset(); return; }
    if (game.revision === previous.game.revision) return;
    if (game.revision !== previous.game.revision + 1) { reset(); return; }
    queue.current.push({ game, duration: playbackDuration(previous.game, game) });
    function advance() {
      const next = queue.current.shift();
      if (!next) { timer.current = null; setPlayback(p => ({ ...p, effect: null })); return; }
      setPlayback({ game: next.game, effect: next.game.effect });
      timer.current = setTimeout(()=>{setCompletedGame(next.game);advance();}, next.duration);
    }
    if (!timer.current) advance();
  }, [game, snapshotEpoch]);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); queue.current = []; }, []);
  return { ...playback, baseline, completedGame };
}
export function useRaceFeedback(game: CamelGameView | null, snapshotEpoch: number) {
  return useRacePlayback(game, snapshotEpoch).effect;
}
