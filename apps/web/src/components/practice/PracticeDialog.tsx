import { useState, type ReactNode } from "react";
import { Compass } from "lucide-react";
import { Button } from "../ui/button.js";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "../ui/dialog.js";

export function PracticeDialog({ title, description, children }: {
  title: string; description: string; children: (leave: () => void) => ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return <Dialog open={open} onOpenChange={setOpen}>
    <DialogTrigger asChild><Button variant="outline" className="my-2 min-h-11"><Compass/>跟着玩一轮</Button></DialogTrigger>
    <DialogContent showCloseButton={false} className="inset-0 block h-dvh w-screen max-w-none translate-x-0 translate-y-0 overflow-y-auto rounded-none border-0 p-0 sm:max-w-none data-[state=open]:animate-none data-[state=closed]:animate-none">
      <DialogTitle className="sr-only">{title}</DialogTitle>
      <DialogDescription className="sr-only">{description}</DialogDescription>
      {open && children(() => setOpen(false))}
    </DialogContent>
  </Dialog>;
}
