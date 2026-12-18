import { useEffect, useRef } from "react";
import { api } from "@/lib/api";

// One anonymous aggregate contribution on leaving a result, never in the runner.
export function useReportUsage(ready: boolean, reviewUrl: string) {
  const started = useRef<number | null>(null);
  useEffect(() => {
    started.current = document.hidden ? null : performance.now();
    const hide = () => {
      if (document.hidden) started.current = null;
    };
    document.addEventListener("visibilitychange", hide);
    return () => document.removeEventListener("visibilitychange", hide);
  }, [reviewUrl]);

  useEffect(() => {
    const panel = document.getElementById("analysis");
    if (!ready || !panel || typeof IntersectionObserver === "undefined") return;
    let rendered = false;
    let sent = false;
    let priority_visible = false;
    let score_ms: number | null = null;
    let destination: "priority" | "ordinary" | "other" = "other";
    const frame = requestAnimationFrame(() => {
      rendered = true;
      if (started.current !== null) {
        const ms = Math.round(performance.now() - started.current);
        if (ms <= 120000) score_ms = ms;
      }
    });
    const observer = new IntersectionObserver(
      (entries) => {
        if (
          !document.hidden &&
          entries.some(
            (item) => item.isIntersecting && item.intersectionRatio >= 0.5,
          )
        ) {
          priority_visible = true;
          observer.disconnect();
        }
      },
      { threshold: 0.5 },
    );
    const watch = () => {
      const link = panel.querySelector("[data-priority-link]");
      if (link) {
        observer.observe(link);
        changes.disconnect();
      }
    };
    const changes = new MutationObserver(watch);
    changes.observe(panel, { childList: true, subtree: true });
    watch();
    function click(event: MouseEvent) {
      if (
        event.ctrlKey ||
        event.metaKey ||
        event.shiftKey ||
        !(event.target instanceof Element)
      )
        return;
      const link = event.target.closest("a");
      if (link?.pathname !== reviewUrl) return;
      destination =
        link.hasAttribute("data-priority-link") ||
        new URLSearchParams(link.search).has("group")
          ? "priority"
          : "ordinary";
      if (destination === "priority") priority_visible = true;
    }
    function send() {
      if (sent || !rendered) return;
      sent = true;
      void api("/exam/report-usage", {
        method: "POST",
        priority: "low",
        keepalive: true,
        referrerPolicy: "no-referrer",
        body: JSON.stringify({ priority_visible, destination, score_ms }),
      }).catch(() => {});
    }
    document.addEventListener("click", click, true);
    window.addEventListener("pagehide", send);
    return () => {
      document.removeEventListener("click", click, true);
      window.removeEventListener("pagehide", send);
      cancelAnimationFrame(frame);
      observer.disconnect();
      changes.disconnect();
      send();
    };
  }, [ready, reviewUrl]);
}
