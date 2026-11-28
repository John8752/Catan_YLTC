import type { Card } from "@catan/protocol/texas-holdem";
import { cn } from "../../lib/utils.js";

const suitNames = { S: "黑桃", H: "红桃", D: "方块", C: "梅花" } as const;
const suitPaths = {
  H: "M12 22 2.6 12.2C-3 5.8 5.4-1 12 5.5 18.6-1 27 5.8 21.4 12.2Z",
  D: "m12 1 10 11-10 11L2 12Z",
  S: "M12 1 2.7 11c-5 6 2.5 12 7.5 6.5L8 23h8l-2.2-5.5C18.8 23 26.3 17 21.3 11Z",
  C: "M12 1a5 5 0 0 1 4.2 7.8A5.6 5.6 0 1 1 14 18l2 5H8l2-5a5.6 5.6 0 1 1-2.2-9.2A5 5 0 0 1 12 1Z",
};
type Suit = keyof typeof suitNames;
const rankName = (card: Card) => card[0] === "T" ? "10" : card[0]!;
export function cardName(card: Card) { return `${suitNames[card[1] as Suit]} ${rankName(card)}`; }

export function PlayingCard({ card, size = "normal", highlighted = false }: { card: Card | null; size?: "small" | "normal" | "large" | "table"; highlighted?: boolean }) {
  const suit = card?.[1] as Suit | undefined;
  const rank = card ? rankName(card) : "";
  return <span role="img" aria-label={card ? cardName(card) : "未公开的底牌"} data-card={card ?? "back"}
    className={cn("relative inline-flex shrink-0 select-none overflow-hidden rounded-[5px] border shadow-[0_2px_3px_#10261c55]", size === "small" ? "h-[42px] w-[28px]" : size === "large" ? "h-[84px] w-[60px]" : size === "table" ? "poker-community-card" : "h-[76px] w-[50px]", card ? "border-[#c8bda5] bg-linear-to-br from-[#fffdf6] to-[#f4eddd]" : "border-[#d1bc8e] bg-[#24483d]", suit === "H" || suit === "D" ? "text-[#a92339]" : "text-[#1b2930]", highlighted && "outline-2 outline-offset-1 outline-[#f3c965]")}>
    <svg viewBox="0 0 60 84" preserveAspectRatio="none" className="size-full" aria-hidden="true" fill="currentColor" fontFamily="Georgia, 'Times New Roman', serif">
      {!suit ? <g fill="none" stroke="#d2bc89"><rect x="4" y="4" width="52" height="76" rx="3" /><path d="m30 9 21 33-21 33L9 42zm0 10 15 23-15 23-15-23zm0 14 6 9-6 9-6-9z" /></g>
        : <>
          <text x="5" y="36" fontSize="42" fontWeight="bold">{rank}</text>
          <svg x="24" y="48" width="31" height="31" viewBox="0 0 24 24"><path d={suitPaths[suit]} /></svg>
        </>}
    </svg>
  </span>;
}
