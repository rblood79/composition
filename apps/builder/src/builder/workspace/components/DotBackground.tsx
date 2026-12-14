import { useUiStore } from "../../../stores/uiStore";
import { useCallback } from "react";
import {
  InteractiveGrid,
  type GridMetrics,
  type GridSettings,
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

interface Props extends GridSettings {
  gestureSession?: CanvasGestureSession;
  session?: CatalogWorkspace["session"];
}

export function DotBackground({
  gestureSession,
  session,
  mode,
  strength,
}: Props) {
  const sharedMode = useUiStore((s) => s.gridMode);
  const sharedStrength = useUiStore((s) => s.gridStrength);
  const connect = useCallback(
    (base: HTMLElement, update: (metrics?: GridMetrics) => void) => {
      let timer = 0;
      const inset = DOT_BACKGROUND_INSET;
      const style = base.style;
      style.setProperty("--dot-inset", inset + "px");
      function apply() {
        const { x, y, scale } = getViewportPresentationSnapshot();
        const { gap, tx, ty, dotSize } = calculateDotBackgroundMetrics({
          panOffset: { x, y },
          zoom: scale,
        });
        update({ gap, dotSize, left: tx - inset, top: ty - inset });
        style.setProperty("--dot-gap", gap + "px");
        style.setProperty("--dot-tx", tx + "px");
        style.setProperty("--dot-ty", ty + "px");
        style.setProperty("--dot-size", dotSize + "px");
        // ADR-047: 팬이 끝나면 합성 레이어 힌트를 해제한다.
        style.willChange = "transform";
        clearTimeout(timer);
        timer = window.setTimeout(() => {
          style.willChange = "";
        }, 200);
      }
      const reset = () => update();
      const editing = () => {
        const state = session?.getSnapshot();
        return !!(state?.targetPick || state?.textEditing);
      };
      const key = (event: KeyboardEvent) => {
        if (event.altKey || event.code === "Space") reset();
      };
      apply();
      const viewport = subscribeViewportPresentation(apply);
      const gestures = gestureSession?.subscribe(reset);
      const editor = session?.subscribe(() => {
        if (editing()) reset();
      });
      const host = base.parentElement!;
      host.addEventListener("wheel", reset, { capture: true, passive: true });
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
          host.removeEventListener("wheel", reset, true);
          window.removeEventListener("keydown", key, true);
        },
      };
    },
    [gestureSession, session],
  );

  return (
    <InteractiveGrid
      variant="builder"
      mode={mode ?? sharedMode}
      strength={strength ?? sharedStrength}
      connect={connect}
    />
  );
}
