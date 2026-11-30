/**
 * 세어 올리는 숫자 (reaviz `Count` — 사용자 결정 2026-11-30 reaviz 대조 7차 3번). scene 의 `TextMark.count` 를
 * 그린 `<text data-chart-count-*>` 의 글자를 진입 animation 동안 `from` → `to` 로 바꿔 쓴다. 숫자 형식은 scene 의
 * 값 글자와 같은 formatter 다 — 끝나면 scene 의 글자 (React 가 그린 것) 로 돌아간다.
 *
 * React 가 그린 text 노드의 값 (`nodeValue`) 만 바꾼다 — 노드를 바꾸지 않아 React 의 다음 갱신과 엇갈리지 않는다.
 * 요소는 프레임마다 `root()` 에서 다시 찾는다 (Recharts `Customized` 의 함수 component 는 다시 그릴 때마다 새로
 * 붙는다). Canvas 는 세지 않는다 — Builder 는 편집 화면이라 진입 animation 이 없다.
 */

/** 세는 동안의 감속 — reaviz (motion `animate`) 의 기본 ease-out 과 같은 모양. */
const easeOutCubic = (t: number) => 1 - (1 - t) ** 3;

/** 마지막 값의 소수 자리 수 (최대 4) — 세는 중간 값도 그 자리까지만 (reaviz `decimalPlaces`). */
function decimalsOf(value: number): number {
  const text = String(value);
  if (text.includes("e")) return 0;
  return Math.min(4, (text.split(".")[1] ?? "").length);
}

export interface ChartCountOptions {
  duration: number;
  delay: number;
  format: (value: number) => string;
}

/**
 * 세기를 시작하고 멈추는 함수를 돌려준다 (멈추면 마지막 글자로). 시계는 세어 올릴 글자가 처음 보인 프레임에서
 * 시작한다 — Recharts 는 `Customized` 를 effect 뒤의 commit 에 붙일 수 있다. 그 글자가 `ATTACH_WAIT_MS` 안에
 * 나타나지 않으면 아무것도 하지 않는다.
 */
export function startChartCount(
  root: () => Element | null,
  options: ChartCountOptions,
): () => void {
  if (typeof requestAnimationFrame !== "function") return () => {};
  const targets = () =>
    Array.from(
      root()?.querySelectorAll<SVGTextElement>("[data-chart-count-to]") ?? [],
    );
  // 마지막 글자 = React 가 지금 그린 글자 (`data-chart-count-text` — 세는 중 값이 바뀌어도 새 글자).
  const write = (t: number) => {
    for (const el of targets()) {
      const node = el.firstChild;
      if (!node || node.nodeType !== Node.TEXT_NODE) continue;
      const final = el.getAttribute("data-chart-count-text") ?? "";
      if (t >= 1) {
        node.nodeValue = final;
        continue;
      }
      const from = Number(el.getAttribute("data-chart-count-from"));
      const to = Number(el.getAttribute("data-chart-count-to"));
      if (!Number.isFinite(from) || !Number.isFinite(to)) continue;
      const digits = decimalsOf(to);
      const value = Number(
        (from + (to - from) * easeOutCubic(t)).toFixed(digits),
      );
      node.nodeValue = options.format(value);
    }
  };
  const asked = performance.now();
  let start: number | null = null;
  let frame = 0;
  const tick = (now: number) => {
    if (start === null) {
      if (targets().length === 0) {
        if (now - asked < ATTACH_WAIT_MS) frame = requestAnimationFrame(tick);
        return;
      }
      start = now + options.delay;
    }
    const t =
      options.duration > 0
        ? Math.min(1, Math.max(0, (now - start) / options.duration))
        : 1;
    write(t);
    if (t < 1) frame = requestAnimationFrame(tick);
  };
  tick(asked);
  return () => {
    cancelAnimationFrame(frame);
    if (start !== null) write(1);
  };
}

/** 세어 올릴 글자가 붙기를 기다리는 시간 — 그 뒤에 붙으면 세지 않고 마지막 글자 그대로. */
const ATTACH_WAIT_MS = 500;
