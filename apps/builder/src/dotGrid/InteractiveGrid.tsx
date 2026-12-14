import { useEffect, useLayoutEffect, useRef } from "react";
import type { GridMode, GridVariant } from "./gridMotion";
import type { mountGrid } from "./gridCanvas";
import "./InteractiveDotGrid.css";

export interface GridMetrics {
  gap: number;
  dotSize: number;
  left: number;
  top: number;
}

export interface GridSettings {
  mode?: GridMode;
  strength?: number;
}

interface GridProps extends GridSettings {
  variant: GridVariant;
  connect?: (
    base: HTMLElement,
    update: (metrics?: GridMetrics) => void,
  ) => {
    blocked: (event: PointerEvent) => boolean;
    dispose: () => void;
  };
}

export function InteractiveGrid({
  variant,
  connect,
  mode = "dots",
  strength = 100,
}: GridProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const baseRef = useRef<HTMLDivElement>(null);

  const runtime = useRef({ mode, strength });
  const renderer = useRef<ReturnType<typeof mountGrid> | null>(null);
  useLayoutEffect(() => {
    runtime.current = { mode, strength };
    renderer.current?.configure(runtime.current);
  }, [mode, strength]);

  useEffect(() => {
    const canvas = canvasRef.current!;
    let grid: GridMetrics = { gap: 18, dotSize: 1, left: 0, top: 0 };
    // CSS 타일과 카메라 구독은 렌더러를 받기 전에도 유효하다.
    const adapter = connect?.(baseRef.current!, (metrics) => {
      if (metrics) grid = metrics;
      renderer.current?.reset(metrics);
    });
    // 정적 CSS 타일은 Canvas 초기화 여부와 무관하게 카메라를 따라간다.
    let ctx: CanvasRenderingContext2D | null = null;
    if (
      typeof ResizeObserver !== "undefined" &&
      typeof matchMedia !== "undefined"
    ) {
      try {
        ctx = canvas.getContext("2d");
      } catch {
        /* 2D 컨텍스트를 차단한 브라우저 */
      }
    }
    let disposed = false;
    const context = ctx;
    if (context) {
      void import("./gridCanvas").then(
        ({ mountGrid }) => {
          if (!disposed)
            renderer.current = mountGrid(
              canvas,
              context,
              variant,
              runtime.current,
              grid,
              adapter?.blocked,
            );
        },
        () => {
          /* 청크를 받지 못해도 CSS 배경을 유지한다. */
        },
      );
    }
    return () => {
      disposed = true;
      renderer.current?.dispose();
      renderer.current = null;
      adapter?.dispose();
    };
  }, [variant, connect]);

  return (
    <>
      <div
        ref={baseRef}
        data-grid-mode={mode}
        className="dot-background dot-background--base"
        aria-hidden
      />
      <canvas ref={canvasRef} className="dot-grid-motion" aria-hidden />
    </>
  );
}
