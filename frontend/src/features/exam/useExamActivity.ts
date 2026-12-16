import { useEffect, useRef } from "react";
import { useExamStore, writerId } from "@/store/useExamStore";
import {
  ActivityRecorder,
  activityKey,
  maySync,
  openActivity,
  persistActivity,
  syncActivity,
} from "./activity";

export function useExamActivity(
  session: string,
  owner: string | undefined,
  epoch: number,
  enabled: boolean,
  paused: boolean,
) {
  const overlay = useRef(paused);
  const refresh = useRef<(() => void) | null>(null);
  useEffect(() => {
    overlay.current = paused;
    refresh.current?.();
  }, [paused]);

  useEffect(() => {
    if (!enabled || !owner) return;
    const key = activityKey(owner, session);
    const buffer = openActivity(key, writerId(), epoch);
    const current = useExamStore.getState;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const save = () => {
      clearTimeout(timer);
      timer = undefined;
      persistActivity(key, buffer);
    };
    const recorder = new ActivityRecorder(buffer, () => {
      timer ??= setTimeout(save, 500);
    });
    const hide = () => {
      recorder.pause(current());
      save();
    };
    const visibility = () => {
      if (document.hidden) hide();
      else if (overlay.current) recorder.pause(current());
      else recorder.resume(current());
    };
    refresh.current = visibility;
    visibility();
    const unsubscribe = useExamStore.subscribe((state, previous) => {
      try {
        recorder.observe(state, previous);
      } catch {
        // An optional measurement must never interrupt an answer mutation.
      }
    });
    document.addEventListener("visibilitychange", visibility);
    window.addEventListener("pagehide", hide);
    window.addEventListener("pageshow", visibility);
    const sample = setInterval(() => recorder.sample(current()), 15000);
    // Stagger checkpoints across simultaneous exam starts. Never wait for one
    // in flushAnswers, finish, or the transition to the results page.
    const checkpoint = setInterval(
      () => {
        if (
          document.hidden ||
          overlay.current ||
          !navigator.onLine ||
          !maySync(current())
        )
          return;
        recorder.sample(current());
        void syncActivity(key, session, false).catch(() => {});
      },
      60000 + Math.floor(Math.random() * 30000),
    );
    return () => {
      refresh.current = null;
      unsubscribe();
      clearInterval(sample);
      clearInterval(checkpoint);
      document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("pagehide", hide);
      window.removeEventListener("pageshow", visibility);
      hide();
    };
  }, [session, owner, epoch, enabled]);
}
