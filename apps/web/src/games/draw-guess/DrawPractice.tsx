import { useEffect, useMemo, useRef, useState } from "react";
import { executeDrawGuess, guessCharacterCount, type EditablePage } from "@catan/game-core/draw-guess";
import { projectDrawGuess, type DrawGuessView } from "@catan/protocol/draw-guess";
import { CoachSpotlight, type Lesson } from "../../components/practice/CoachSpotlight.js";
import { PracticeDialog } from "../../components/practice/PracticeDialog.js";
import { Button } from "../../components/ui/button.js";
import { DrawWorkSurface } from "./DrawWork.js";
import { GallerySurface } from "./Gallery.js";
import { openBook, passPage } from "./practice-book.js";
import { useGuessViewport } from "./use-guess-viewport.js";

function DrawingTask({ game, submit, leave }: { game: DrawGuessView; submit: (page: EditablePage) => void; leave: () => void }) {
  const task = game.task!;
  const [page, change] = useState<EditablePage>(() => task.kind === "opening" ? { kind: "opening", word: "", strokes: [] }
    : task.kind === "text" ? { kind: "text", text: "" } : { kind: "drawing", strokes: [] });
  const scene = useRef<HTMLDivElement>(null);
  const viewport = useGuessViewport(page.kind === "text");
  const drawing = page.kind === "drawing" || (page.kind === "opening" && !!page.word);
  useEffect(() => { if (drawing) scene.current?.querySelector<HTMLCanvasElement>("canvas[data-coach=canvas]")?.focus(); }, [drawing]);
  function lesson(): Lesson | null {
    if (page.kind === "opening" && !page.word) return { target: "word-蜡烛", title: "选「蜡烛」当你的题目", text: "下一位朋友只能看到你的画。试试看，能让他猜出蜡烛吗？" };
    if (page.kind === "text") {
      return guessCharacterCount(page.text) === task.hintLength
        ? { target: "submit", title: "把你猜的词传下去", text: "下一位只会看到你写的字，然后要把它画出来。猜成别的也没关系。" }
        : { target: "guess", title: "看看小安画了什么", text: "红色的圆下面拖着一根线。想好就写下你的猜测，字数提示是两个字。" };
    }
    return null;
  }
  const guide = lesson();
  return <>
    <div ref={scene} style={viewport.style} className="mx-auto flex h-dvh max-w-3xl flex-col gap-2 bg-[#f5f1e9] p-2 text-slate-900">
      <header className="flex items-center justify-between gap-2"><h1 className="font-display text-lg font-semibold">传画猜词 <span className="text-sm font-normal">第 {task.step + 1} / {game.totalSteps} 轮</span></h1>
        {drawing && <Button variant="ghost" className="min-h-11" onClick={leave}>退出教学</Button>}
      </header>
      {drawing && <p className="text-sm">随手画，画好就点「完成并提交」。</p>}
      <DrawWorkSurface game={game} insidePracticeDialog compactGuess={viewport.compact} draft={{
        page, change, submit: async () => submit(page), submitting: false, submitError: null,
        reroll: async () => {}, rerolling: false, rerollError: null, locked: false,
      }}/>
    </div>
    {guide && <CoachSpotlight scene={scene} lesson={guide} retry={false} next={leave} leave={leave}/>}
  </>;
}

function Book({ leave }: { leave: () => void }) {
  const [state, setState] = useState(openBook);
  const game = useMemo(() => projectDrawGuess(state, "you", null), [state]);
  const scene = useRef<HTMLDivElement>(null);
  if (game.task) return <DrawingTask key={game.task.id} game={game} submit={page => setState(old => passPage(old, page))} leave={leave}/>;
  const cursor = game.phase.kind === "reveal" ? game.phase.cursor : 0;
  const lessons: Lesson[] = [
    { target: "reveal-0", title: "这是你最初画的蜡烛", text: "小林交稿前只见过这幅画。现在翻一页，看看他猜了什么。", next: "看小林猜的词" },
    { target: "reveal-1", title: "小林猜了「蜡烛」", text: "这个词又传给了小安。小安画画时只能看到小林写的这两个字。", next: "看小安的画" },
    { target: "reveal-2", title: "看，蜡烛传到了最后一棒", text: "你选了词、画了图，小林猜词，小安又把猜到的词画出来。正式游戏也这样轮流传，揭晓时才看见整本画册。", next: "结束练习" },
  ];
  return <>
    <div ref={scene} className="mx-auto max-w-3xl bg-[#f5f1e9] p-3 text-slate-900">
      <GallerySurface game={game} reactions={{ pending: 0, error: null, react: () => {}, retry: () => {} }} busy={false} isHost={false} onReplay={leave}/>
    </div>
    <CoachSpotlight scene={scene} lesson={lessons[cursor - 1]!} retry={false} leave={leave}
      next={() => cursor === 3 ? leave() : setState(old => executeDrawGuess(old, null, { type: "reveal", matchId: old.id, expectedCursor: cursor }))}/>
  </>;
}

export function DrawPractice() {
  return <PracticeDialog title="传画猜词教学牌桌" description="选词、画图、猜词，再翻开画册。可以随时退出。">
    {leave => <Book leave={leave}/>}
  </PracticeDialog>;
}
