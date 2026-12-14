import { useEffect, useLayoutEffect, useRef } from "react";
import { useUiStore } from "../stores/uiStore";
import type { GridMetrics, GridVariant } from "./gridMotion";
import type { mountGrid } from "./gridCanvas";
import "./InteractiveDotGrid.css";

// 호스트(카메라)가 Grid에 넘기는 조작. 격자 간격이 바뀌면 setMetrics, 움직임만 끊으려면 cancel.
export interface GridControls {
  setMetrics: (metrics: GridMetrics) => void;
  cancel: () => void;
}

export interface GridAdapter {
  blocked: (event: PointerEvent) => boolean;
  dispose: () => void;
}

interface GridProps {
  variant: GridVariant;
  connect?: (base: HTMLElement, controls: GridControls) => GridAdapter;
}

function get2d(canvas: HTMLCanvasElement) {
  if (
    typeof ResizeObserver === "undefined" ||
    typeof matchMedia === "undefined"
  )
    return null;
  try {
    return canvas.getContext("2d");
  } catch {
    return null; // 2D 컨텍스트를 차단한 브라우저
  }
}

// Mode · Strength는 사용자 설정(uiStore)이 정본이다. 화면마다 따로 넘기지 않는다.
export function InteractiveGrid({ variant, connect }: GridProps) {
  const mode = useUiStore((s) => s.gridMode);
  const strength = useUiStore((s) => s.gridStrength);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const baseRef = useRef<HTMLDivElement>(null);
  const gridRef = useRef<GridMetrics>({ gap: 18, dotSize: 1, left: 0, top: 0 });
  const renderer = useRef<ReturnType<typeof mountGrid> | null>(null);
  const adapter = useRef<GridAdapter | null>(null);

  // 렌더러는 청크를 받은 뒤 만들어지므로, 그때 읽을 값을 따로 둔다.
  const runtime = useRef({ mode, strength });
  useLayoutEffect(() => {
    runtime.current = { mode, strength };
    renderer.current?.configure(runtime.current);
  }, [mode, strength]);

  // 정적 CSS 타일은 Canvas 초기화 여부와 무관하게 카메라를 따라간다.
  useEffect(() => {
    if (!connect) return;
    const handle = connect(baseRef.current!, {
      setMetrics(metrics) {
        gridRef.current = metrics;
        renderer.current?.reset();
      },
      cancel: () => renderer.current?.reset(),
    });
    adapter.current = handle;
    return () => {
      adapter.current = null;
      handle.dispose();
    };
  }, [connect]);

  useEffect(() => {
    const canvas = canvasRef.current!;
    const context = get2d(canvas);
    if (!context) return;
    let disposed = false;
    void import("./gridCanvas").then(
      ({ mountGrid }) => {
        if (!disposed)
          renderer.current = mountGrid(
            canvas,
            context,
            variant,
            runtime.current,
            gridRef,
            (event) => adapter.current?.blocked(event) ?? false,
          );
      },
      () => {
        /* 청크를 받지 못해도 CSS 배경을 유지한다. */
      },
    );
    return () => {
      disposed = true;
      renderer.current?.dispose();
      renderer.current = null;
    };
  }, [variant]);

  return (
    <>
      <div
        ref={baseRef}
        data-grid-mode={mode}
        className="dot-background dot-background--base"
        aria-hidden
      />
      <canvas
        ref={canvasRef}
        data-grid-mode={mode}
        className="dot-grid-motion"
        aria-hidden
      />
    </>
  );
}
