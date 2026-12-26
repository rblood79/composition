/**
 * ADR-352 Phase 2 — 값이 바뀐 행을 이전 값에서 새 값으로 잇는다 (gauge — 참조 `gauge-interactive`: 필터를 바꾸면 호가 이전
 * 자리에서 이어 돈다). 숫자 칸만 사이 값이고 나머지는 새 행 그대로다. 행 수가 바뀌거나 꺼져 있으면 바로 새 행이다.
 */
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { ChartRow } from "@composition/rendering";

const decimals = (v: number) => (String(v).split(".")[1] ?? "").length;

function between(
  from: readonly ChartRow[],
  to: readonly ChartRow[],
  t: number,
): ChartRow[] {
  return to.map((row, i) => {
    const out: Record<string, unknown> = { ...row };
    for (const [key, b] of Object.entries(row)) {
      const a = from[i]?.[key];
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
): readonly ChartRow[] {
  const [frame, setFrame] = useState<readonly ChartRow[] | null>(null);
  /** 화면에 있는 행 — 도중에 또 바뀌면 그 자리에서 이어 간다. */
  const shown = useRef(rows);
  const seen = useRef(rowsKey);
  useLayoutEffect(() => {
    if (seen.current === rowsKey) return;
    seen.current = rowsKey;
    const from = shown.current;
    if (!enabled || !(duration > 0) || from.length !== rows.length) {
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
