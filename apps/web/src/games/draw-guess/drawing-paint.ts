import { DRAW_BACKGROUNDS, DRAW_LIMITS, type DrawingData, type Stroke } from "@catan/game-core/draw-guess";

type Bounds = { left: number; top: number; right: number; bottom: number };
const extents = new WeakMap<Stroke, Bounds>();

function bounds(stroke: Stroke): Bounds {
  const cached = extents.get(stroke);
  if (cached) return cached;
  let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
  const margin = Math.ceil(stroke.width / 2) + 1;
  for (const [x, y] of stroke.points) {
    left = Math.min(x - margin, left); top = Math.min(y - margin, top);
    right = Math.max(x + margin, right); bottom = Math.max(y + margin, bottom);
  }
  const result = { left, top, right, bottom };
  extents.set(stroke, result);
  return result;
}

// Input and replay use identical round segments. An eraser restores the current
// opaque paper colour. Changing paper replays the stored tools with that colour.
export function paintStrokeTail(ctx: CanvasRenderingContext2D, stroke: Stroke, from: number, paper: string) {
  ctx.lineCap = "round";
  ctx.lineWidth = stroke.width;
  ctx.fillStyle = ctx.strokeStyle = stroke.tool === "eraser" ? paper : stroke.color;
  for (let i = from; i < stroke.points.length; i++) {
    const [x, y] = stroke.points[i]!;
    ctx.beginPath();
    if (i === 0) {
      ctx.arc(x, y, stroke.width / 2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      const [previousX, previousY] = stroke.points[i - 1]!;
      ctx.moveTo(previousX, previousY);
      ctx.lineTo(x, y);
      ctx.stroke();
    }
  }
}

export function paint(ctx: CanvasRenderingContext2D, strokes: readonly Stroke[], background: string = DRAW_BACKGROUNDS[0]) {
  ctx.save();
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, DRAW_LIMITS.width, DRAW_LIMITS.height);
  for (const stroke of strokes) paintStrokeTail(ctx, stroke, 0, background);
  ctx.restore();
}

function sameBrush(a: Stroke, b: Stroke) {
  return a.color === b.color && a.width === b.width && (a.tool ?? "pen") === (b.tool ?? "pen");
}

function startsWithStroke(next: Stroke, previous: Stroke) {
  return next.points.length >= previous.points.length && sameBrush(next, previous)
    && previous.points.every((point, i) => point === next.points[i] || (point[0] === next.points[i]![0] && point[1] === next.points[i]![1]));
}

function equalStroke(a: Stroke, b: Stroke) {
  return a === b || (a.points.length === b.points.length && startsWithStroke(b, a));
}

/** Reconcile undo, redo, clears and external drafts inside the affected ink bounds. */
export function reconcileDrawing(ctx: CanvasRenderingContext2D, previous: DrawingData | null, next: DrawingData) {
  const paper = next.background ?? DRAW_BACKGROUNDS[0];
  if (!previous || (previous.background ?? DRAW_BACKGROUNDS[0]) !== paper) {
    paint(ctx, next.strokes, paper);
    return;
  }
  if (previous.strokes === next.strokes) return;
  let common = 0;
  while (common < previous.strokes.length && common < next.strokes.length
    && equalStroke(previous.strokes[common]!, next.strokes[common]!)) common++;
  // A render can coalesce multiple pointer moves and the beginning of the next stroke.
  if (common === previous.strokes.length - 1) {
    const before = previous.strokes[common]!, after = next.strokes[common];
    if (after && startsWithStroke(after, before)) {
      paintStrokeTail(ctx, after, before.points.length, paper);
      common++;
    }
  }
  if (common === previous.strokes.length) {
    for (const stroke of next.strokes.slice(common)) paintStrokeTail(ctx, stroke, 0, paper);
    return;
  }

  const changed = [...previous.strokes.slice(common), ...next.strokes.slice(common)].filter(s => s.points.length).map(bounds);
  if (!changed.length) return;
  const left = Math.min(...changed.map(s => s.left)), top = Math.min(...changed.map(s => s.top));
  const right = Math.max(...changed.map(s => s.right)), bottom = Math.max(...changed.map(s => s.bottom));
  ctx.save();
  ctx.beginPath();
  ctx.rect(left, top, right - left, bottom - top);
  ctx.clip();
  ctx.fillStyle = paper;
  ctx.fillRect(left, top, right - left, bottom - top);
  for (const stroke of next.strokes) {
    const box = bounds(stroke);
    if (box.left < right && box.right > left && box.top < bottom && box.bottom > top) paintStrokeTail(ctx, stroke, 0, paper);
  }
  ctx.restore();
}
