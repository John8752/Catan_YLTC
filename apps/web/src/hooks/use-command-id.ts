import { useRef } from "react";
import { randomId } from "../lib/random-id.js";

/** A manual retry of the same seat's version-bound command keeps its receipt. */
export function useCommandId(playerId: string) {
  const previous = useRef<{ signature: string; id: string } | null>(null);
  return (command: object) => {
    const signature = JSON.stringify([playerId, command]);
    if (previous.current?.signature !== signature) previous.current = { signature, id: randomId() };
    return previous.current.id;
  };
}
