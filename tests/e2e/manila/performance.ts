import type { Page } from "@playwright/test";

// Browser-only counters. Count all submissions (including the shadow pass) and actual
// colour frames. Track framebuffer bindings without synchronous GPU queries in the hot path.
export async function traceHarbor(page: Page) {
  await page.addInitScript(() => {
    const proto = WebGL2RenderingContext.prototype;
    const targets = new WeakMap<WebGL2RenderingContext, WebGLFramebuffer | null>();
    const bind = proto.bindFramebuffer,
      clear = proto.clear;
    proto.bindFramebuffer = function (target, fb) {
      if (target === this.FRAMEBUFFER || target === this.DRAW_FRAMEBUFFER) targets.set(this, fb);
      bind.call(this, target, fb);
    };
    const counts = new WeakMap<WebGL2RenderingContext, { draws: number; frames: number }>();
    function count(gl: WebGL2RenderingContext) {
      let c = counts.get(gl);
      if (!c) {
        c = { draws: 0, frames: 0 };
        counts.set(gl, c);
      }
      return c;
    }
    proto.clear = function (mask) {
      if (mask & this.COLOR_BUFFER_BIT && !targets.get(this)) count(this).frames++;
      clear.call(this, mask);
    };
    for (const method of [
      "drawArrays",
      "drawElements",
      "drawArraysInstanced",
      "drawElementsInstanced",
    ] as const) {
      const original = proto[method] as (...args: number[]) => void;
      proto[method] = function (this: WebGL2RenderingContext, ...args: number[]) {
        count(this).draws++;
        original.apply(this, args);
      };
    }
    Object.assign(window, {
      readHarborCounts: () => {
        const canvas = document.querySelector<HTMLCanvasElement>("figure canvas"),
          gl = canvas?.getContext("webgl2");
        return gl ? { ...count(gl) } : null;
      },
    });
  });
}
export async function counts(page: Page) {
  return page.evaluate(() =>
    (
      window as unknown as { readHarborCounts: () => { draws: number; frames: number } | null }
    ).readHarborCounts(),
  );
}
