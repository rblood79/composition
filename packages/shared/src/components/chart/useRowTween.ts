/**
 * ADR-352 Phase 2 — 값이 바뀐 행을 이전 값에서 새 값으로 잇는다 (gauge — 참조 `gauge-interactive`: 필터를 바꾸면 호가 이전
 * 자리에서 이어 돈다). 숫자 칸만 사이 값이고 나머지는 새 행 그대로다. 행 수가 바뀌거나 (`resample` 이 아니면) 꺼져 있으면 바로 새 행이다.
 */
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { ChartRow } from "@composition/rendering";

const decimals = (v: number) => (String(v).split(".")[1] ?? "").length;

function between(
  from: readonly ChartRow[],
  to: readonly ChartRow[],
  t: number,
): ChartRow[] {
  // (행 수가 다르면 — 기간을 바꾼 작은 차트 — 앞 그림의 같은 비율 자리에서 온다. 가운데 자리는 두 행 사이 값이다.)
  const span = (from.length - 1) / Math.max(1, to.length - 1);
  const at = (i: number, key: string): unknown => {
    if (from.length === to.length) return from[i]?.[key];
    const p = i * span;
    const [a, b] = [from[Math.floor(p)]?.[key], from[Math.ceil(p)]?.[key]];
    return typeof a === "number" && typeof b === "number"
      ? a + (b - a) * (p % 1)
      : undefined;
  };
  return to.map((row, i) => {
    const out: Record<string, unknown> = { ...row };
    for (const [key, b] of Object.entries(row)) {
      const a = at(i, key);
      if (typeof a !== "number" || typeof b !== "number" || a === b) continue;
      // (자릿수는 두 값 가운데 긴 쪽 — 사이 값의 글자가 길어지지 않는다.)
      const unit = 10 ** Math.min(6, Math.max(decimals(a), decimals(b)));
      out[key] = Math.round((a + (b - a) * t) * unit) / unit;
    }
    return out as ChartRow;
  });
}

export function useRowTween(
  rows: readonly ChartRow[],
  rowsKey: string,
  enabled: boolean,
  duration: number,
  /** 행 수가 바뀌어도 잇는다 (자리가 순서뿐인 그림 — 작은 차트). */
  resample = false,
): readonly ChartRow[] {
  const [frame, setFrame] = useState<readonly ChartRow[] | null>(null);
  /** 화면에 있는 행 — 도중에 또 바뀌면 그 자리에서 이어 간다. */
  const shown = useRef(rows);
  const seen = useRef(rowsKey);
  useLayoutEffect(() => {
    if (seen.current === rowsKey) return;
    seen.current = rowsKey;
    const from = shown.current;
    if (
      !enabled ||
      !(duration > 0) ||
      (from.length !== rows.length && !(resample && from.length && rows.length))
    ) {
      shown.current = rows;
      setFrame(null);
      return;
    }
    const begin = performance.now();
    let id = 0;
    const step = (now: number) => {
      const t = Math.min(1, Math.max(0, (now - begin) / duration));
      if (t >= 1) {
        shown.current = rows;
        setFrame(null);
        return;
      }
      const next = between(from, rows, 1 - (1 - t) ** 3);
      shown.current = next;
      setFrame(next);
      id = requestAnimationFrame(step);
    };
    step(begin);
    return () => cancelAnimationFrame(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rowsKey, enabled, duration]);
  // 도중에 끄면 (동작 줄이기) 바로 새 값이다.
  useEffect(() => {
    if (!enabled) setFrame(null);
  }, [enabled]);
  return enabled && frame ? frame : rows;
}
