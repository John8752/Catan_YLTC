import { useEffect, useRef } from "react";

/** A current decision may become audible after a gesture or after returning to the tab. */
export function useDecisionCue(scope: string | null, decision: string | null, ready: boolean, play: () => void) {
  const seen = useRef({ scope, decisions: new Set<string>() });
  useEffect(() => {
    if (scope !== seen.current.scope) seen.current = { scope, decisions: new Set() };
    function notify() {
      if (!ready || !scope || !decision || document.hidden || seen.current.decisions.has(decision)) return;
      seen.current.decisions.add(decision);
      play();
    }
    notify();
    document.addEventListener("visibilitychange", notify);
    return () => document.removeEventListener("visibilitychange", notify);
  }, [scope, decision, ready, play]);
}
