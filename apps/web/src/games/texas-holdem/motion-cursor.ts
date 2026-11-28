import type { PokerEffect, PokerView } from "@catan/protocol/texas-holdem";
/** Initial/reconnected snapshots establish a baseline; only new live transitions animate. */
export class PokerMotionCursor {
  private initialized = false;
  private match: string | null = null;
  private revision = 0;
  private epoch = 0;
  private hand = 0;
  consume(game: PokerView | null, epoch: number): { effects: PokerEffect[]; reset: boolean } {
    if (this.initialized && game?.id === this.match && epoch === this.epoch && game.revision <= this.revision) return { effects: [], reset: false };
    const baseline = !this.initialized || this.epoch !== epoch || (this.match !== null && game?.id !== this.match);
    const oldRevision = this.revision;
    const newHand = this.match === game?.id && this.hand !== game?.handNumber;
    this.initialized = true; this.epoch = epoch;
    if (!game) { this.match = null; this.revision = 0; this.hand = 0; return { effects: [], reset: true }; }
    this.hand = game.handNumber;
    this.match = game.id; this.revision = Math.max(game.revision, baseline ? 0 : oldRevision);
    if (baseline || game.revision <= oldRevision) return { effects: [], reset: baseline || newHand };
    // In an automatic runout, show the contesting hands before dealing the remaining streets.
    const effects = [...game.effects];
    const board = effects.findIndex((effect) => effect.kind === "board");
    const showdown = effects.findIndex((effect) => effect.kind === "showdown");
    if (board >= 0 && showdown > board) {
      const reveal = effects[showdown]!;
      effects.splice(showdown, 1);
      effects.splice(board, 0, reveal);
    }
    return { effects, reset: newHand };
  }
}

/** Start times in milliseconds for a single accepted batch of public effects. */
export function pokerEffectTimeline(effects: readonly PokerEffect[]) {
  let delay = 0;
  return effects.map((effect) => {
    const cue = { effect, delay };
    switch (effect.kind) {
      case "deal": delay += 650; break;
      case "action": delay += 300; break;
      case "collect": delay += 380; break;
      case "board": delay += 450 + effect.count * 90; break;
      case "showdown": delay += 450; break;
    }
    return cue;
  });
}
