import { Volume2, VolumeX } from "lucide-react";
import { Button } from "../../components/ui/button.js";
export function SoundControl({ enabled, unlocked, toggle }: { enabled: boolean; unlocked: boolean; toggle: () => void }) {
  const active = enabled && unlocked, Icon = active ? Volume2 : VolumeX;
  return <Button data-camel-sound-control variant="ghost" className="size-11 shrink-0 text-[#f6ebce] hover:bg-white/10 hover:text-white" aria-label={active ? "关闭音效" : "开启音效"} aria-pressed={active} title={active ? "关闭音效" : "开启音效（点击后生效）"} onClick={toggle}><Icon className="size-5" /></Button>;
}
