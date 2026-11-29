import { useLayoutEffect, useRef, useState, type RefObject } from "react";
import { Button } from "../../components/ui/button.js";

export type Lesson = { target: string; title: string; text: string; next?: string };
type Props = {
  scene: RefObject<HTMLDivElement | null>;
  lesson: Lesson;
  retry: boolean;
  next: () => void;
  leave: () => void;
};

export function CoachSpotlight({ scene, lesson, retry, next, leave }: Props) {
  const card = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState<DOMRect | null>(null);
  const [height, setHeight] = useState(145);
  useLayoutEffect(() => {
    const root = scene.current;
    const target = root?.querySelector<HTMLElement>(`[data-coach="${lesson.target}"]`);
    if (!root || !target) return;
    // Inert siblings cannot be reached by touch, keyboard, or assistive technology.
    const locked: HTMLElement[] = [];
    const lock = (el: HTMLElement) => {
      if (!el.inert) {
        el.inert = true;
        locked.push(el);
      }
    };
    if (lesson.next) lock(root);
    else {
      for (let node: HTMLElement = target; node !== root && node.parentElement; node = node.parentElement) {
        for (const sibling of node.parentElement.children)
          if (sibling !== node && sibling instanceof HTMLElement) lock(sibling);
      }
      target.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "instant" });
      target.focus({ preventScroll: true });
    }
    const measure = () => {
      setBox(target.getBoundingClientRect());
      if (card.current) setHeight(card.current.offsetHeight);
    };
    const observer = new ResizeObserver(measure);
    // The harbor, feedback strip or browser chrome may move a fixed-size control.
    let node: HTMLElement | null = target;
    while (node && node !== root) {
      observer.observe(node);
      node = node.parentElement;
    }
    if (card.current) observer.observe(card.current);
    measure();
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, true);
    return () => {
      for (const el of locked) el.inert = false;
      observer.disconnect();
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure, true);
    };
  }, [scene, lesson.target, lesson.next]);
  const gap = 32,
    width = Math.min(344, window.innerWidth - 24);
  const above = box && box.top >= height + gap + 8;
  const x = box ? box.left + box.width / 2 : window.innerWidth / 2;
  const top = box ? (above ? box.top - height - gap : box.bottom + gap) : 60;
  return (
    <div className="pointer-events-none fixed inset-0 z-40" data-guide-step={lesson.target}>
      {box && (
        <>
          <div
            aria-hidden
            data-spotlight
            className="absolute rounded-lg border-2 border-[#ffe4a2] shadow-[0_0_0_200vmax_rgba(5,13,17,.70)]"
            style={{ left: box.left - 3, top: box.top - 3, width: box.width + 6, height: box.height + 6 }}
          />
          <span
            aria-hidden
            className="absolute -translate-x-1/2 text-3xl leading-none motion-safe:animate-pulse"
            style={{ left: x, top: above ? box.top - 32 : box.bottom + 2 }}
          >
            {above ? "👇" : "👆"}
          </span>
        </>
      )}
      <div
        ref={card}
        className="pointer-events-auto absolute rounded-2xl border border-[#d9b977] bg-[#fff8e7] p-3 text-[#203d38] shadow-xl"
        style={{
          width,
          left: Math.max(12, Math.min(x - width / 2, window.innerWidth - width - 12)),
          top: Math.max(8, Math.min(top, window.innerHeight - height - 8)),
        }}
      >
        <div className="flex items-center justify-between gap-2">
          <strong className="text-base" aria-live="polite">
            {lesson.title}
          </strong>
          <Button variant="ghost" className="min-h-11 shrink-0 px-2 text-xs" onClick={leave}>
            退出教学
          </Button>
        </div>
        <p className="text-sm leading-relaxed">{lesson.text}</p>
        {retry && (
          <p role="status" className="text-sm text-[#844622]">
            再选一次，选上面提示的那一项。
          </p>
        )}
        {lesson.next && (
          <Button className="mt-2 min-h-11 w-full" onClick={next}>
            {lesson.next}
          </Button>
        )}
      </div>
    </div>
  );
}
