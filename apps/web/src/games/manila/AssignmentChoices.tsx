import { Anchor, Ship, ShipWheel } from "lucide-react";
import { cargoTerms, type Assignment, type ManilaView } from "@catan/protocol/manila";
import { Button } from "../../components/ui/button.js";
import { cn } from "../../lib/utils.js";
import { labels } from "./labels.js";

function category(target: Assignment) {
  if (target in cargoTerms) return "船员";
  if (target.startsWith("port") || target.startsWith("yard")) return "码头与船厂";
  return "特殊岗位";
}
export function AssignmentChoices({
  options,
  selected,
  onChange,
}: {
  options: ManilaView["placements"];
  selected: Assignment;
  onChange: (v: Assignment) => void;
}) {
  const group = category(selected);
  return (
    <>
      <label className="flex flex-wrap items-center gap-2 min-[420px]:hidden">
        派工位置
        <select
          className="min-h-11 rounded-md border bg-white px-2 text-base"
          value={selected}
          onChange={(e) => onChange(e.target.value as Assignment)}
        >
          {options.map((o) => (
            <option key={o.target} value={o.target}>
              {labels[o.target]} · {o.cost} 比索
            </option>
          ))}
        </select>
      </label>
      <div className="hidden space-y-2 min-[420px]:block">
        <div
          role="group"
          aria-label="岗位类别"
          className="grid grid-cols-3 gap-1 rounded-xl bg-[#ece7d7] p-1"
        >
          {(["船员", "码头与船厂", "特殊岗位"] as const).map((name, i) => {
            const first = options.find((o) => category(o.target) === name),
              Icon = [Ship, Anchor, ShipWheel][i]!;
            return (
              <Button
                type="button"
                key={name}
                variant="ghost"
                disabled={!first}
                aria-pressed={group === name}
                onClick={() => first && group !== name && onChange(first.target)}
                className={cn(
                  "min-h-11 gap-1 px-1 text-sm",
                  group === name && "bg-white text-[#1b564a] shadow-sm",
                )}
              >
                <Icon size={15} />
                {name}
              </Button>
            );
          })}
        </div>
        <fieldset aria-label="派工位置" className="grid grid-cols-3 gap-1.5">
          {options
            .filter((o) => category(o.target) === group)
            .map((o) => (
              <label
                key={o.target}
                className={cn(
                  "relative grid min-h-12 cursor-pointer content-center rounded-lg border px-2 leading-tight has-focus-visible:outline-2",
                  o.target === selected ? "border-[#36695b] bg-[#e2ede2]" : "border-[#d2c7ad] bg-white",
                )}
              >
                <input
                  type="radio"
                  name="assignment"
                  className="absolute inset-0 z-1 m-0 size-full cursor-pointer opacity-0"
                  checked={o.target === selected}
                  onChange={() => onChange(o.target)}
                />
                <strong className="text-sm">{labels[o.target]}</strong>
                <span className="text-xs text-[#516559]">{o.cost} 比索</span>
              </label>
            ))}
        </fieldset>
      </div>
    </>
  );
}
