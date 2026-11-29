import { useEffect, useState } from "react";
import type { PokerView } from "@catan/protocol/texas-holdem";

function useRemaining(d: PokerView["deadline"]) {
  const [remaining, setRemaining] = useState(0);
  useEffect(() => { if (!d) { setRemaining(0); return; } const until = Date.now() + Math.max(0, d.deadlineAt - d.serverNow); const tick = () => setRemaining(Math.max(0, Math.ceil((until - Date.now()) / 1000))); tick(); const timer = window.setInterval(tick, 250); return () => window.clearInterval(timer); }, [d?.deadlineAt, d?.serverNow]);
  return remaining;
}
export function DeadlineText({ deadline }: { deadline: PokerView["deadline"] }) {
  return <>{useRemaining(deadline)} 秒</>;
}

export function DeadlineRing({ deadline }: { deadline: PokerView["deadline"] }) {
  const remaining = useRemaining(deadline);
  const progress = Math.max(0, Math.min(1, remaining * 1000 / (deadline?.durationMs ?? 30000)));
  return <svg className="absolute -inset-[6px] size-[calc(100%+12px)] -rotate-90 overflow-visible" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="30" fill="none" stroke="#71dfbb" strokeWidth="2.5" strokeLinecap="round" strokeDasharray={`${188.5 * progress} 188.5`} /></svg>;
}
