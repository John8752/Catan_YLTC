import { Volume2, VolumeX } from "lucide-react";
import { Button } from "./button.js";
export function TableSoundControl({ enabled, unlocked, toggle, className = "" }: { enabled: boolean; unlocked: boolean; toggle: () => void; className?: string }) {
  const active = enabled && unlocked, Icon = active ? Volume2 : VolumeX;
  return <Button data-table-sound-control variant="ghost" className={`size-11 shrink-0 ${className}`} aria-label={active ? "关闭音效" : "开启音效"} aria-pressed={active} title={active ? "关闭音效" : "开启音效（点击后生效）"} onClick={toggle}><Icon className="size-5" /></Button>;
}
