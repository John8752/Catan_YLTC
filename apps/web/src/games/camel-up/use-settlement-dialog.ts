import { useEffect, useRef, useState } from "react";
import type { CamelGameView } from "@catan/protocol/camel-up";

/** Completed playback, rather than incoming snapshots, drives automatic receipts. */
export function useSettlementDialog(game: CamelGameView | null, baseline: number) {
  const [selected, setSelected] = useState<string | null>(null);
  const [pending, setPending] = useState<string[]>([]);
  const seen = useRef<{ id: string; baseline: number; keys: string[] } | null>(null);
  useEffect(() => {
    if (!game) { seen.current = null; setSelected(null); setPending([]); return; }
    const keys = [...(game.legResults ?? []).map(r => `leg:${r.leg}`), ...(game.finalResult ? ["final"] : [])];
    const previous = seen.current;
    seen.current = { id: game.id, baseline, keys };
    if (!previous || previous.id !== game.id) {
      setPending([]); setSelected(null); return;
    }
    const fresh = keys.filter(key => !previous.keys.includes(key));
    if (fresh.length) setPending(queue => [...queue, ...fresh]);
  }, [game, baseline]);
  const current = selected ?? pending[0] ?? null;
  function close() {
    setPending(queue => queue.filter(key => key !== current));
    setSelected(null);
  }
  return { key: current, open: setSelected, close };
}
