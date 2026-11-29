import { useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { DRAW_COLORS, DRAW_BACKGROUNDS, DRAW_LIMITS, type DrawingData, type DrawingTool } from "@catan/game-core/draw-guess";
import { cn } from "../../lib/utils.js";
import { DrawingToolbar } from "./DrawingToolbar.js";
import { useDrawingHistory } from "./use-drawing-history.js";
import { paintStrokeTail, reconcileDrawing } from "./drawing-paint.js";
export { paint } from "./drawing-paint.js";

export function DrawingPreview({ strokes, background, label = "传来的画作" }: DrawingData & { readonly label?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const previous = useRef<DrawingData | null>(null);
  useLayoutEffect(() => {
    const ctx = ref.current?.getContext("2d");
    if (!ctx) return;
    const next = { strokes, background };
    reconcileDrawing(ctx, previous.current, next);
    previous.current = next;
  }, [strokes, background]);
  return <canvas ref={ref} width={800} height={600} role="img" aria-label={label} className="block aspect-[4/3] w-full rounded-xl border border-slate-200 bg-white" />;
}
export function DrawingCanvas({ data, onChange, disabled, onStrokeEnd }: { readonly data: DrawingData; readonly onStrokeEnd?: ((data: DrawingData) => void) | undefined; readonly onChange: (data: DrawingData) => void; readonly disabled: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null), activePointer = useRef<number | null>(null);
  const history = useDrawingHistory(data, onChange);
  const latest = useRef(history.value); latest.current = history.value;
  const [tool, setTool] = useState<DrawingTool>("pen");
  const [color, setColor] = useState<string>(DRAW_COLORS[0]);
  const [width, setWidth] = useState(8), [eraserWidth, setEraserWidth] = useState(32);
  const [drawing, setDrawing] = useState(false), [limit, setLimit] = useState(false);
  const space = useRef<HTMLDivElement>(null);
  const [displayWidth, setDisplayWidth] = useState(0);
  useLayoutEffect(() => {
    const element = space.current!;
    const fit = () => setDisplayWidth(Math.max(0, Math.min(element.clientWidth, (element.clientHeight - 6) * 4 / 3 + 6)));
    fit(); const observer = new ResizeObserver(fit); observer.observe(element);
    return () => observer.disconnect();
  }, []);
  const painted = useRef<DrawingData | null>(null);
  useLayoutEffect(() => {
    const ctx = ref.current?.getContext("2d");
    if (!ctx) return;
    reconcileDrawing(ctx, painted.current, history.value);
    painted.current = history.value;
  }, [history.value]);
  const hintId = useId();
  const [cursor, setCursor] = useState<readonly [number, number] | null>(null);
  const penKey = useRef(false);
  const count = () => latest.current.strokes.reduce((total, stroke) => total + stroke.points.length, 0);
  const position = (event: PointerEvent<HTMLCanvasElement>): readonly [number, number] => {
    const rect = event.currentTarget.getBoundingClientRect();
    return [Math.round(Math.max(0, Math.min(800, (event.clientX - rect.left) / rect.width * 800))), Math.round(Math.max(0, Math.min(600, (event.clientY - rect.top) / rect.height * 600)))];
  };
  function publish(next: DrawingData, start = false) {
    const previous = latest.current;
    const ctx = ref.current?.getContext("2d");
    if (ctx && painted.current?.strokes === previous.strokes && painted.current.background === previous.background) {
      const from = start ? 0 : previous.strokes.at(-1)!.points.length;
      paintStrokeTail(ctx, next.strokes.at(-1)!, from, next.background ?? DRAW_BACKGROUNDS[0]);
      painted.current = next;
    }
    latest.current = next;
    if (start) history.record(next);
    else history.continueGesture(next);
  }
  function beginStroke(point: readonly [number, number]) {
    if (latest.current.strokes.length >= DRAW_LIMITS.strokes || count() >= DRAW_LIMITS.points) { setLimit(true); return false; }
    setDrawing(true); setLimit(false);
    publish({ ...latest.current, strokes: [...latest.current.strokes, { color, width: tool === "eraser" ? eraserWidth : width, tool, points: [point] }] }, true);
    return true;
  }
  function extendStroke(point: readonly [number, number]) {
    if (count() >= DRAW_LIMITS.points) { setLimit(true); return; }
    const strokes = latest.current.strokes, last = strokes.at(-1); if (!last) return;
    const previous = last.points.at(-1)!;
    if (Math.hypot(point[0] - previous[0], point[1] - previous[1]) < 4) return;
    publish({ ...latest.current, strokes: [...strokes.slice(0, -1), { ...last, points: [...last.points, point] }] });
  }
  function down(event: PointerEvent<HTMLCanvasElement>) {
    if (disabled || penKey.current || activePointer.current !== null || (event.pointerType === "mouse" && event.button !== 0)) return;
    if (!beginStroke(position(event))) return;
    setCursor(null); event.preventDefault();
    activePointer.current = event.pointerId; event.currentTarget.setPointerCapture(event.pointerId);
  }
  function move(event: PointerEvent<HTMLCanvasElement>) {
    if (disabled || activePointer.current !== event.pointerId) return;
    event.preventDefault(); extendStroke(position(event));
  }
  function keyDown(event: KeyboardEvent<HTMLCanvasElement>) {
    if (disabled || activePointer.current !== null) return;
    if (event.ctrlKey || event.metaKey) {
      if (!drawing && ["z", "y"].includes(event.key.toLowerCase())) {
        event.preventDefault(); if (event.shiftKey || event.key.toLowerCase() === "y") redo(); else undo();
      }
      return;
    }
    const [x, y] = cursor ?? [400, 300];
    if (event.key === " ") {
      event.preventDefault(); if (event.repeat || penKey.current) return;
      setCursor([x, y]); penKey.current = beginStroke([x, y]); return;
    }
    const offsets: Record<string, readonly [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    const delta = offsets[event.key]; if (!delta) return;
    event.preventDefault(); const step = event.shiftKey ? 32 : 8;
    const point = [Math.max(0, Math.min(800, x + delta[0] * step)), Math.max(0, Math.min(600, y + delta[1] * step))] as const;
    setCursor(point); if (penKey.current) extendStroke(point);
  }
  function liftKey() {
    if (penKey.current) { penKey.current = false; setDrawing(false); onStrokeEnd?.(latest.current); }
  }
  function up(event: PointerEvent<HTMLCanvasElement>) {
    if (activePointer.current !== event.pointerId) return;
    if (event.type === "pointerup" && !disabled) extendStroke(position(event));
    activePointer.current = null; setDrawing(false);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
    onStrokeEnd?.(latest.current);
  }
  function undo() { setLimit(false); history.undo(); }
  function redo() { setLimit(false); history.redo(); }
  return <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-2">
    <div ref={space} className="min-h-0 flex-1">
    <div style={{ width: displayWidth }} className="relative mx-auto overflow-hidden rounded-2xl border-[3px] border-stone-600 shadow-sm">
      <canvas ref={ref} width={800} height={600} data-coach="canvas" aria-describedby={hintId} aria-label="画布" role="img" tabIndex={disabled ? -1 : 0} className={cn("block aspect-[4/3] w-full touch-none outline-offset-[-4px] focus-visible:outline-2", disabled ? "cursor-default" : "cursor-crosshair")}
        onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onLostPointerCapture={() => { activePointer.current = null; setDrawing(false); }}
        onKeyDown={keyDown} onKeyUp={event => { if (event.key === " ") liftKey(); }}
        onBlur={() => { liftKey(); setCursor(null); }} />
      <span id={hintId} className="sr-only">方向键移动画笔，按住空格并按方向键画线，松开空格收笔。Shift 加快移动。</span>
      {cursor && <span aria-hidden className="pointer-events-none absolute size-3 -translate-1/2 rounded-full border-2 border-black ring-1 ring-white" style={{ left: `${cursor[0] / 8}%`, top: `${cursor[1] / 6}%` }}/>}

      {history.value.strokes.length === 0 && <div className="pointer-events-none absolute inset-0 grid place-content-center text-center"><span className="rounded-full bg-stone-800/65 px-3 py-2 text-xs text-white">{disabled ? "选词后开始画画" : "手指滑动或拖动鼠标开始画画"}</span></div>}
    </div>
    </div>
    <DrawingToolbar disabled={disabled || drawing} tool={tool} color={color} width={width} eraserWidth={eraserWidth} background={history.value.background ?? DRAW_BACKGROUNDS[0]}
      onTool={setTool} onColor={setColor} onWidth={setWidth} onEraserWidth={setEraserWidth}
      onBackground={(background) => { if (background !== history.value.background) history.record({ ...history.value, background }); }}
      canUndo={history.canUndo} canRedo={history.canRedo} canClear={history.value.strokes.length > 0} onUndo={undo} onRedo={redo}
      onClear={() => { history.record({ ...history.value, strokes: [] }); setLimit(false); }} />
    {limit && <p className="text-sm text-amber-800" role="status">画笔容量已满，可以撤销几笔或提交当前画作。</p>}
  </div>;
}
