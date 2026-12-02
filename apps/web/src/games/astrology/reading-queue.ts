import { BODIES, THEMES, type ChartSessionView, type ReadingResponse, type ReadingTask } from "@catan/protocol/astrology";
import { ApiError } from "../../http.js";
import { fetchReading } from "./api.js";

export type ReadingState =
  | { status: "loading" }
  | { status: "ready"; response: ReadingResponse }
  | { status: "failed"; message: string; code: string };

const priority: readonly ReadingTask[] = ["overview", ...THEMES.map(theme => theme.id), ...BODIES.map(body => body.id)];
const unconfigured: ReadingState = { status: "failed", code: "AI_NOT_CONFIGURED", message: "AI 解读暂未配置。你仍可探索星盘与查看位置，服务就绪后可重试。" };

export class ReadingQueue {
  private readonly results = new Map<ReadingTask, ReadingState>();
  private readonly active = new Set<ReadingTask>();
  private readonly lifetime = new AbortController();
  private selected: ReadingTask = "overview";
  private warm: boolean;
  private expired = false;
  constructor(private session: ChartSessionView, private publish: (state: ReadingState) => void, saved:readonly ReadingResponse[] = []) {
    for(const response of saved)this.results.set(response.reading.task,{status:"ready",response});
    this.warm = session.aiAvailable;
    const overview=this.results.get("overview");
    if(overview)this.publish(overview);
    else if (!session.aiAvailable) this.publish(unconfigured);
    document.addEventListener("visibilitychange", this.fill);
    this.fill();
  }
  select(task: ReadingTask, retry = false) {
    this.selected = task;
    if (retry) this.results.delete(task);
    const cached = this.results.get(task);
    this.publish(cached ?? (!retry && !this.session.aiAvailable ? unconfigured : { status: "loading" }));
    if (cached?.status === "ready") return;
    if (this.expired) {
      this.publish({status:"failed",code:"CHART_EXPIRED",message:"星盘会话已失效，请重新生成星盘。"});
      return;
    }
    if (!cached && (retry || this.session.aiAvailable) && this.active.size < 2 && !this.active.has(task)) void this.run(task);
  }
  dispose() {
    this.lifetime.abort();
    document.removeEventListener("visibilitychange", this.fill);
  }
  private fill = () => {
    if (this.lifetime.signal.aborted || document.hidden || this.expired) return;
    const tasks = [this.selected, ...priority];
    for (const task of tasks) {
      if (this.active.size >= 2) break;
      if (!this.warm && (task !== this.selected || !this.session.aiAvailable)) continue;
      if (!this.results.has(task) && !this.active.has(task)) void this.run(task);
    }
  };
  private async run(task: ReadingTask) {
    this.active.add(task);
    let state: ReadingState;
    try {
      const response = await fetchReading(this.session, task, this.lifetime.signal);
      if (response.chartId !== this.session.chartId || response.reading.task !== task) throw Error("解读与当前星盘不匹配，请重试");
      state = { status: "ready", response };
    } catch (error) {
      const code = error instanceof ApiError ? error.code : "NETWORK";
      state = { status: "failed", code, message: error instanceof Error ? error.message : "解读未完成，请重试" };
      if (code === "CHART_EXPIRED") this.expired = true;
      // A busy or unavailable provider should not receive an entire speculative queue.
      if (code !== "AI_INVALID_READING" && code !== "UNCERTAIN_TOPIC") this.warm = false;
    }
    this.active.delete(task);
    if (this.lifetime.signal.aborted) return;
    this.results.set(task, state);
    if (task === this.selected) this.publish(state);
    else if (this.expired && !this.results.has(this.selected) && !this.active.has(this.selected)) this.select(this.selected);
    this.fill();
  }
}
