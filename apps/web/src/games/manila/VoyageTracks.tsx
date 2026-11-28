import { Anchor, Dice1, Dice2, Dice3, Dice4, Dice5, Dice6, Ship, Skull, Wrench } from "lucide-react";
import { cargoTerms, type ManilaView } from "@catan/protocol/manila";
import { labels } from "./labels.js";

const faces = [Dice1, Dice2, Dice3, Dice4, Dice5, Dice6];
export function VoyageTracks({ game: g }: { game: ManilaView }) {
  return (
    <figcaption className="flex justify-around gap-2 px-3 py-2 text-xs">
      {g.punts.length
        ? g.punts.map((p, i) => {
            const port = p.destination === "port",
              yard = p.destination === "yard";
            const intercepted =
              p.plundered || (p.position === 13 && p.destination === "sea" && g.phase.kind === "plunder");
            const boardable =
              p.position === 13 &&
              p.destination === "sea" &&
              g.phase.kind === "board" &&
              p.crew.length < cargoTerms[p.ware].seats.length;
            const Icon = intercepted || boardable ? Skull : port ? Anchor : yard ? Wrench : Ship;
            const Die = faces[(g.dice[i] ?? 0) - 1];
            const where = port ? "到港" : yard ? "进厂" : p.position + " 格";
            return (
              <span
                className="min-w-0 flex-1"
                key={p.ware}
                data-ware={p.ware}
                data-destination={p.destination}
                data-position={p.position}
              >
                <span className="flex flex-wrap items-center gap-1">
                  <Icon
                    size={14}
                    className={intercepted ? "text-orange-300" : boardable ? "text-emerald-200" : ""}
                  />
                  {labels[p.ware]} · {where}
                  {Die && (
                    <span
                      className="inline-flex items-center gap-0.5 whitespace-nowrap text-amber-200"
                      aria-label={"第 " + g.rolls + " 掷 " + g.dice[i] + " 点"}
                    >
                      <Die size={16} />
                    </span>
                  )}
                </span>
                <span className="relative mt-1 block h-1 rounded-full bg-white/15">
                  <i
                    className="absolute inset-y-0 left-0 rounded-full bg-[#e1c792]"
                    style={{ width: Math.min(100, ((port ? 14 : p.position) / 14) * 100) + "%" }}
                  />
                  <i className="absolute -top-0.5 h-2 w-px bg-orange-300" style={{ left: "92.86%" }} />
                </span>
              </span>
            );
          })
        : "三艘货船等待港务长装货"}
    </figcaption>
  );
}
