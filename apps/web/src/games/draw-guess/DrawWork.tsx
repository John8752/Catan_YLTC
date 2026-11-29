import type { DrawTransport } from "./api.js";
import { useEffect, useState } from "react";
import type { AnyRoomView } from "@catan/protocol/platform";
import type { DrawGuessView } from "@catan/protocol/draw-guess";
import { guessCharacterCount, pageIsEmpty, type DrawingData, type PageContent } from "@catan/game-core/draw-guess";
import type { PlayerSession } from "../../room-session.js";
import { Button } from "../../components/ui/button.js";
import { DrawingCanvas, DrawingPreview } from "./DrawingCanvas.js";
import { useDraft } from "./use-draft.js";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "../../components/ui/dialog.js";
import { cn } from "../../lib/utils.js";
import { GuessPicture } from "./GuessPicture.js";

export function Deadline({ game }: { readonly game: DrawGuessView }) {
  const [remaining, setRemaining] = useState(0);
  useEffect(() => {
    const deadline = game.deadline; if (!deadline) return;
    const end = Date.now() + deadline.deadlineAt - deadline.serverNow;
    const tick = () => setRemaining(Math.max(0, Math.ceil((end - Date.now()) / 1000)));
    tick(); const timer = setInterval(tick, 250); return () => clearInterval(timer);
  }, [game.deadline]);
  if (!game.deadline) return null;
  return <span className="rounded-full bg-amber-100 px-3 py-1 font-mono text-sm font-bold text-amber-900" role="timer" aria-label={game.phase.kind === "reveal" ? "下次自动揭晓" : "本轮剩余时间"}>{remaining > 0 ? `${remaining} 秒` : game.phase.kind === "reveal" ? "正在翻页…" : "正在收稿…"}</span>;
}
export function PageDisplay({ content }: { readonly content: PageContent }) {
  return content.kind === "opening" ? <><p className="break-words rounded-xl bg-amber-50 p-4 text-center text-xl font-bold text-slate-900">原词：{content.word}</p><DrawingPreview strokes={content.strokes} background={content.background} /></> : content.kind === "drawing" ? <DrawingPreview strokes={content.strokes} background={content.background} />
    : content.kind === "text" ? <p className="break-words rounded-xl bg-amber-50 p-4 text-center text-xl font-bold text-slate-900">{content.text}</p>
      : <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-5 text-center text-slate-600">这一页没赶上交稿，凭想象继续吧。</div>;
}
export function DrawWork({ game, session, onRoom, transport, compactGuess = false }: { readonly game: DrawGuessView; readonly session: PlayerSession; readonly transport: DrawTransport; readonly onRoom: (room: AnyRoomView) => void; readonly compactGuess?: boolean }) {
  const task = game.task!;
  const draft = useDraft(session, game, task, onRoom, transport);
  return <DrawWorkSurface game={game} draft={draft} compactGuess={compactGuess}/>;
}

type WorkDraft = Pick<ReturnType<typeof useDraft>, "page" | "change" | "submit" | "submitting" | "submitError" | "reroll" | "rerolling" | "rerollError" | "locked">;
export function DrawWorkSurface({ game, draft, compactGuess = false, insidePracticeDialog = false, onStrokeEnd }: {
  onStrokeEnd?: (data: DrawingData) => void; game: DrawGuessView; draft: WorkDraft; compactGuess?: boolean; insidePracticeDialog?: boolean;
}) {
  const task = game.task!;
  const page = draft.page;
  const [choosing, setChoosing] = useState(false);
  const choices = page.kind === "opening" && <div className="grid grid-cols-2 gap-2 sm:grid-cols-3" aria-label="六个候选词">{task.suggestions.map((word) => <Button key={word} data-coach={`word-${word}`} disabled={draft.locked} variant={page.word === word ? "default" : "outline"} aria-pressed={page.word === word} className="h-auto min-h-11 whitespace-normal break-words px-2" onClick={() => { draft.change({ ...page, word }); setChoosing(false); }}>{word}</Button>)}</div>;
  const length = page.kind === "text" ? guessCharacterCount(page.text) : 0;
  const wrongLength = page.kind === "text" && task.hintLength !== null && length !== task.hintLength;
  const empty = pageIsEmpty(page);
  if (task.submitted) return <section className="grid min-h-64 place-content-center gap-3 rounded-2xl border bg-white p-6 text-center" aria-label="等待其他玩家">
    <span className="text-4xl" aria-hidden="true">✓</span><h2 className="text-2xl font-bold">交稿成功！</h2>
    <p>还有 {game.progress.filter((p) => !p.submitted).length} 位朋友正在创作。</p><p className="text-sm text-slate-500">先别剧透，等会儿一起揭晓。</p>
  </section>;
  if (page.kind === "opening" && (!page.word || choosing)) {
    const Title = insidePracticeDialog ? "h2" : DialogTitle;
    const Description = insidePracticeDialog ? "p" : DialogDescription;
    const picker = <>
    <div className="flex items-center justify-between gap-2"><Title className="text-xl font-bold">选个词，再开画</Title><Deadline game={game} /></div>
    <Description className="text-sm text-muted-foreground">六选一，三个趣味组合，三个简单词。不满意就换一批。</Description>
    {choices}
    <Button variant="outline" className="h-11 w-full" disabled={draft.rerolling || draft.submitting} onClick={() => void draft.reroll()}>{draft.rerolling ? "正在换词…" : draft.rerollError ? "重试换一批" : "换一批"}</Button>
    {draft.rerollError && <p role="alert" className="text-sm text-red-700">{draft.rerollError}</p>}
    </>;
    if (insidePracticeDialog) return <section className="my-auto grid gap-4 rounded-2xl border bg-white p-4">{picker}</section>;
    return <Dialog open><DialogContent showCloseButton={false} className="max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-2xl bg-white p-4 sm:p-6" onEscapeKeyDown={event => event.preventDefault()} onInteractOutside={event => event.preventDefault()}>
      {picker}
    </DialogContent></Dialog>;
  }
  return <section className={cn("flex min-h-0 min-w-0 flex-1 flex-col gap-2 rounded-2xl border border-slate-200 bg-white p-2 sm:p-3", compactGuess && "gap-1 sm:p-2")} aria-label="本轮任务">
    <div className="flex shrink-0 items-center justify-between gap-2"><h2 className="text-base font-semibold">{task.kind === "opening" ? page.kind === "opening" && page.word ? "画出这个词" : "先选一个词，再开始画" : task.kind === "drawing" ? "把这句话画出来" : "这幅画在说什么？"}</h2><Deadline game={game} /></div>
    {task.input && (page.kind === "text" ? <GuessPicture content={task.input} /> : <div className="shrink-0"><PageDisplay content={task.input} /></div>)}
    {page.kind === "opening" && page.word && <div className="flex shrink-0 items-center justify-between gap-2 rounded-xl bg-amber-50 px-3"><p aria-label="本轮题目" className="min-w-0 break-words text-lg font-semibold">{page.word}</p><Button variant="ghost" disabled={draft.locked} className="min-h-11 shrink-0" onClick={() => setChoosing(true)}>换词</Button></div>}
    {page.kind !== "text" ? <DrawingCanvas onStrokeEnd={onStrokeEnd} data={page} onChange={(drawing) => draft.change({ ...page, ...drawing })} disabled={draft.locked || (page.kind === "opening" && !page.word)} /> : <>
      <div className="flex shrink-0 items-center justify-between gap-2 rounded-lg bg-amber-50 px-2 py-1 text-sm text-amber-900">
        <p aria-label="字数提示">{task.hintLength === null ? "凭想象猜，字数不限" : `提示：${task.hintLength} 个字`}</p>
        <span className="shrink-0" aria-live="polite">已输入 {length}{task.hintLength !== null && ` / ${task.hintLength}`} 字</span>
      </div>
      <div className="flex shrink-0 gap-2">
        {/* Keep text entry at 16px or above to avoid iOS focus zoom. */}
        <input data-coach="guess" aria-label="你的猜测" aria-describedby="guess-length" aria-invalid={wrongLength && length > 0} className="h-11 min-w-0 flex-1 rounded-xl border border-slate-300 bg-white px-3 text-[max(16px,1rem)] text-slate-900 outline-offset-2 focus-visible:outline-2" maxLength={80} value={page.text} disabled={draft.locked} onChange={(event) => draft.change({ kind: "text", text: event.target.value })} placeholder="输入你的猜测" />
        <Button className="h-11 shrink-0 px-3" disabled={empty || wrongLength || draft.submitting} data-coach="submit" onClick={() => void draft.submit()}>{draft.submitting ? "正在交稿…" : draft.locked ? "重试提交" : "完成并提交"}</Button>
      </div>
      <p id="guess-length" className={cn("shrink-0 text-xs", wrongLength ? "text-amber-800" : "text-slate-600", compactGuess && "sr-only")}>{task.hintLength === null ? "最多 80 字。" : "字数相同才能交稿。"}{"空白不计，标点计字。"}{wrongLength && "超时仍不符会记为缺页。"}</p>
    </>}
    {page.kind !== "text" && <div className="shrink-0">
      <Button className="h-11 w-full" disabled={empty || wrongLength || draft.submitting} data-coach="submit" onClick={() => void draft.submit()}>{draft.submitting ? "正在交稿…" : draft.locked ? "重试提交" : "完成并提交"}</Button>
    </div>}
    {draft.submitError && <p role="alert" className="break-words text-sm text-red-700">{draft.submitError}</p>}
  </section>;
}
