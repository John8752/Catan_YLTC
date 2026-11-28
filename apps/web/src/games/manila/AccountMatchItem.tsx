import type { AccountMatchRecord } from "@catan/protocol/platform";
import type { ManilaSettlementV1 } from "@catan/protocol/manila";
export default function ManilaMatchItem({ match }: { match: AccountMatchRecord }) {
  const data = match.data as ManilaSettlementV1;
  return (
    <article className="grid gap-2 rounded-xl border p-4">
      <strong>马尼拉 · {data.voyages} 航次</strong>
      {data.standings.map((p) => (
        <span key={p.id}>
          {p.name}
          {p.id === match.playerId ? "（你）" : ""} · {p.wealth} 比索
        </span>
      ))}
    </article>
  );
}
