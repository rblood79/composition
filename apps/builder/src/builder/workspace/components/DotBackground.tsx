import { useCallback } from "react";
import {
  InteractiveGrid,
  type GridControls,
} from "../../../dotGrid/InteractiveGrid";
import type { CatalogWorkspace } from "../../catalogRuntime/workspace";
import type { CanvasGestureSession } from "../canvas/interaction/canvasGestureSession";
import { getViewportController } from "../canvas/viewport/ViewportController";
import { isViewportInteractionActiveFor } from "../canvas/viewport/ViewportInteractionSession";
import {
  getViewportPresentationSnapshot,
  subscribeViewportPresentation,
} from "../canvas/viewport/viewportPresentation";
import {
  DOT_BACKGROUND_INSET,
  calculateDotBackgroundMetrics,
} from "./dotBackgroundMetrics";

interface Props {
  gestureSession?: CanvasGestureSession;
  session?: CatalogWorkspace["session"];
}

export function DotBackground({ gestureSession, session }: Props) {
  const connect = useCallback(
    (base: HTMLElement, { setMetrics, cancel }: GridControls) => {
      let timer = 0;
      const inset = DOT_BACKGROUND_INSET;
      const style = base.style;
      const written = new Map<string, number>();
      // 팬 중에는 간격 · 점 크기가 그대로이므로 바뀐 값만 쓴다.
      const write = (name: string, value: number) => {
        if (written.get(name) === value) return;
        written.set(name, value);
        style.setProperty(name, value + "px");
      };
      // ADR-047: 팬이 끝나면 합성 레이어 힌트를 해제한다.
      const release = () => {
        style.willChange = "";
      };
      write("--dot-inset", inset);
      function apply() {
        const { x, y, scale } = getViewportPresentationSnapshot();
        const { gap, tx, ty, dotSize } = calculateDotBackgroundMetrics({
          panOffset: { x, y },
          zoom: scale,
        });
        setMetrics({ gap, dotSize, left: tx - inset, top: ty - inset });
        write("--dot-gap", gap);
        write("--dot-tx", tx);
        write("--dot-ty", ty);
        write("--dot-size", dotSize);
        style.willChange = "transform";
        clearTimeout(timer);
        timer = window.setTimeout(release, 200);
      }
      const editing = () => {
        const state = session?.getSnapshot();
        return !!(state?.targetPick || state?.textEditing);
      };
      const key = (event: KeyboardEvent) => {
        if (event.altKey || event.code === "Space") cancel();
      };
      apply();
      const viewport = subscribeViewportPresentation(apply);
      const gestures = gestureSession?.subscribe(cancel);
      const editor = session?.subscribe(() => {
        if (editing()) cancel();
      });
      const host = base.parentElement!;
      host.addEventListener("wheel", cancel, { capture: true, passive: true });
      window.addEventListener("keydown", key, true);
      return {
        blocked: (event: PointerEvent) =>
          event.altKey ||
          editing() ||
          !!gestureSession?.shouldSuppressElementHover() ||
          (gestureSession &&
            (gestureSession.ownerFor(event.pointerId) !== "idle" ||
              gestureSession.isOwnedByAnotherPointer(event.pointerId))) ||
          isViewportInteractionActiveFor(getViewportController()),
        dispose() {
          clearTimeout(timer);
          viewport();
          gestures?.();
          editor?.();
          host.removeEventListener("wheel", cancel, true);
          window.removeEventListener("keydown", key, true);
        },
      };
    },
    [gestureSession, session],
  );

  return <InteractiveGrid variant="builder" connect={connect} />;
}
