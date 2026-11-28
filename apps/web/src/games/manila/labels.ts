import type { Assignment, ManilaView } from "@catan/protocol/manila";
export const labels: Record<Assignment, string> = {
  jade: "翡翠",
  silk: "丝绸",
  nutmeg: "肉豆蔻",
  ginseng: "人参",
  portA: "码头 A",
  portB: "码头 B",
  portC: "码头 C",
  yardA: "船厂 A",
  yardB: "船厂 B",
  yardC: "船厂 C",
  smallPilot: "小领航员",
  largePilot: "大领航员",
  insurance: "保险人",
  pirate: "海盗",
};
export const phases: Record<ManilaView["phase"]["kind"], string> = {
  auction: "竞选港务长",
  outfit: "装货备航",
  place: "派出伙计",
  roll: "掷骰行船",
  pilot: "领航调度",
  board: "海盗登船",
  plunder: "分配劫船",
  settle: "结算本航次",
  finished: "航运终局",
};
