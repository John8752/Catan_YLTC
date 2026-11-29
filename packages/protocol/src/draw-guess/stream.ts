import { changedFields, sameValue } from "../platform/delta.js";
import type { DrawGuessRoomView, DrawGuessView, RevealedPage } from "./index.js";

type Task = NonNullable<DrawGuessView["task"]>;
type Album = DrawGuessView["albums"][number];
interface AlbumUpdate {
  ownerId: string;
  from: number;
  append: readonly RevealedPage[];
  reactions: { index: number; counts: RevealedPage["reactions"] }[];
}
export interface DrawDelta {
  type: "draw_delta"; roomId: string; matchId: string; viewerId: string; baseRevision: number; revision: number;
  room: Partial<Pick<DrawGuessRoomView, "members" | "hostPlayerId" | "settings">>;
  game: Partial<Omit<DrawGuessView, "albums" | "task" | "id" | "you">>;
  task?: { replace: Task | null } | { id: string; fields: Partial<Pick<Task, "draft" | "suggestions" | "submitted">> };
  albums?: AlbumUpdate[];
}

/** Published pages are immutable except for their reaction counts. Each task's input is fixed. */
export function drawDelta(before: DrawGuessRoomView, after: DrawGuessRoomView): DrawDelta {
  const a = before.game!, b = after.game!;
  const delta: DrawDelta = { type: "draw_delta", roomId: after.id, matchId: b.id, viewerId: b.you.id,
    baseRevision: before.revision, revision: after.revision,
    room: changedFields({ members: before.members, hostPlayerId: before.hostPlayerId, settings: before.settings },
      { members: after.members, hostPlayerId: after.hostPlayerId, settings: after.settings }),
    game: changedFields(a, b, ["albums", "task", "id", "you"]),
  };
  if (a.task?.id !== b.task?.id) delta.task = { replace: b.task };
  else if (a.task && b.task) {
    const fields = changedFields(a.task, b.task, ["input", "id", "step", "kind", "hintLength"]);
    if (Object.keys(fields).length) delta.task = { id: b.task.id, fields };
  }
  for (const [index, album] of b.albums.entries()) {
    const previous = a.albums[index]?.pages ?? [];
    const reactions: AlbumUpdate["reactions"] = [];
    for (const [i, page] of previous.entries()) {
      const counts = album.pages[i]!.reactions;
      if (!sameValue(page.reactions, counts)) reactions.push({ index: i, counts });
    }
    if (reactions.length || album.pages.length > previous.length)
      (delta.albums ??= []).push({ ownerId: album.ownerId, from: previous.length, append: album.pages.slice(previous.length), reactions });
  }
  return delta;
}

export function applyDrawDelta(before: DrawGuessRoomView, delta: DrawDelta): DrawGuessRoomView {
  const game = before.game!;
  let task = game.task, albums = game.albums;
  if (delta.task) {
    if ("replace" in delta.task) task = delta.task.replace;
    else {
      if (!task || delta.task.id !== task.id) throw Error("Missing drawing task");
      task = { ...task, ...delta.task.fields };
    }
  }
  if (delta.albums?.length) {
    const next: Album[] = [...albums];
    for (const change of delta.albums) {
      const index = next.findIndex(album => album.ownerId === change.ownerId);
      const pages = [...(next[index]?.pages ?? [])];
      if (change.from !== pages.length) throw Error("Missing drawing page");
      for (const reaction of change.reactions) {
        const page = pages[reaction.index];
        if (!page) throw Error("Unknown drawing reaction target");
        pages[reaction.index] = { ...page, reactions: reaction.counts };
      }
      next[index === -1 ? next.length : index] = { ownerId: change.ownerId, pages: [...pages, ...change.append] };
    }
    albums = next;
  }
  return { ...before, ...delta.room, revision: delta.revision, game: { ...game, ...delta.game, task, albums } };
}
