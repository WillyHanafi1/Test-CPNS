export type Route = "button" | "keyboard" | "map" | "sidebar" | "dialog";
export type Navigation = {
  map_ms: number;
  same: number;
  changed: number;
  samples: [Route, number | null][];
};

export function navigationTotals(): Navigation {
  return { map_ms: 0, same: 0, changed: 0, samples: [] };
}

// Only the modal covers the question. A pinned desktop sidebar is not a pause.
export class NavigationRecorder {
  private origin?: number;
  private visibleSince?: number;
  private frame?: number;
  private cancelPending?: () => void;

  constructor(
    private data: Navigation,
    private dirty: () => void,
  ) {}

  menu(open: boolean, index: number, visible: boolean, now: number) {
    if (this.visibleSince !== undefined) {
      this.data.map_ms += Math.max(0, Math.round(now - this.visibleSince));
      this.visibleSince = undefined;
      this.dirty();
    }
    if (open) {
      this.origin ??= index;
      if (visible) this.visibleSince = now;
    } else if (this.origin !== undefined) {
      const key = index === this.origin ? "same" : "changed";
      this.data[key] = Math.min(4096, this.data[key] + 1);
      this.origin = undefined;
      this.dirty();
    }
    if (!visible || open) this.cancelPending?.();
  }

  // Two consecutive frames with the destination DOM and its images loaded.
  // KaTeX is rendered synchronously with the question. Do not delay navigation.
  start(route: Route, target: string) {
    this.cancelPending?.();
    if (document.hidden || this.data.samples.length >= 512) return;
    const start = performance.now();
    let ready = false;
    const finish = (ms: number | null) => {
      if (this.frame !== undefined) cancelAnimationFrame(this.frame);
      this.frame = undefined;
      this.cancelPending = undefined;
      this.data.samples.push([route, ms]);
      this.dirty();
    };
    this.cancelPending = () => finish(null);
    const check = () => {
      const elapsed = performance.now() - start;
      if (document.hidden || elapsed > 30000) return finish(null);
      const article = document.querySelector<HTMLElement>(
        "article[data-question-id]",
      );
      if (article?.dataset.questionId === target) {
        const images = Array.from(article.querySelectorAll("img"));
        if (images.some((image) => image.complete && !image.naturalWidth))
          return finish(null);
        const loaded = images.every((image) => image.complete);
        if (ready && loaded) return finish(Math.round(elapsed));
        ready = loaded;
      } else ready = false;
      this.frame = requestAnimationFrame(check);
    };
    this.frame = requestAnimationFrame(check);
  }

  dispose() {
    this.cancelPending?.();
  }
}
