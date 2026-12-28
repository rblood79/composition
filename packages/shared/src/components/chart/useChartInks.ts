/**
 * 칠 위 글자색 (treemap · sunburst 칸 안 이름표, `TextMark.inkOn`) 의 DOM 판정 — 렌더 직후 실제 계산값으로
 * 고른다. 시리즈 칠 (`--chart-series-N`) 과 그 아래 바탕 (scene 의 조상 요소 바탕 사슬) 을 브라우저가 계산한
 * 색으로 읽어 합성하고 (`chartInkComposite`), Skia 와 같은 식 (`chartInkIsWhite`) 으로 검정 · 흰색을 정한다.
 *
 * CSS 만으로는 반투명 칠을 바탕과 합성할 수 없어 (`color-mix` 는 합성이 아니다) 첫 프레임은 CSS 상대 색
 * (`chartInkCss` — 알파 무시) 이고, layout effect 가 같은 커밋 안에서 고친다 (그리기 전). 테마 변수는 React 밖에서
 * 바뀌므로 (`#runtime-theme-vars` · `data-theme`) 문서 머리 · 루트 속성 변화를 보고 다시 계산한다.
 */
import {
  CHART_OTHERS_COLOR_INDEX,
  chartToneOfColor,
  chartInkComposite,
  chartInkGradientMean,
  chartInkIsWhite,
} from "@composition/rendering";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

type Rgba = [number, number, number, number];

let probe: CanvasRenderingContext2D | null | undefined;
const parsed = new Map<string, Rgba | null>();

/** CSS 색 → sRGB 0 ~ 1 + 알파 (브라우저 색 해석 — oklch · color() 포함). 못 읽으면 `null`. */
export function rgbaOf(css: string): Rgba | null {
  const key = css.trim();
  if (!key) return null;
  const hit = parsed.get(key);
  if (hit !== undefined) return hit;
  let out: Rgba | null = null;
  if (typeof CSS !== "undefined" && CSS.supports("color", key)) {
    probe ??= document
      .createElement("canvas")
      .getContext("2d", { willReadFrequently: true });
    if (probe) {
      probe.clearRect(0, 0, 1, 1);
      probe.fillStyle = key;
      probe.fillRect(0, 0, 1, 1);
      const [r, g, b, a] = probe.getImageData(0, 0, 1, 1).data;
      out = [r! / 255, g! / 255, b! / 255, a! / 255];
    }
  }
  parsed.set(key, out);
  return out;
}

/** 계산된 `background-image` 의 층 (위 → 아래) 을 나눈다 — 괄호 안 쉼표는 층 경계가 아니다. */
function imageLayers(value: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < value.length; i++) {
    const ch = value[i];
    if (ch === "(") depth++;
    else if (ch === ")") depth--;
    else if (ch === "," && depth === 0) {
      out.push(value.slice(start, i).trim());
      start = i + 1;
    }
  }
  out.push(value.slice(start).trim());
  return out.filter((layer) => layer && layer !== "none");
}

const STOP_COLOR =
  /(?:rgba?|hsla?|color|oklch|oklab|lab|lch)\([^()]*\)|#[0-9a-f]{3,8}\b|transparent/i;

/**
 * 그라데이션 층의 화면 색 — stop 위치로 가중한 평균 (`chartInkGradientMean` — Canvas 와 같은 식). 계산된 값의
 * stop 은 「색 [위치 %] [위치 %]」 (위치 둘 = stop 둘), 방향 · 모양 인자는 색이 없어 건너뛴다. % 가 아닌 위치는
 * 위치 없음으로 본다. 작성 칠의 단색 층은 `linear-gradient(c, c)` (`fillAdapter.ts`). 이미지 (`url(…)`) 는 `null`.
 */
function gradientColor(layer: string): Rgba | null {
  const open = layer.indexOf("gradient(");
  if (open < 0) return null;
  const body = layer.slice(open + "gradient(".length, layer.lastIndexOf(")"));
  const stops: { color: Rgba; position?: number }[] = [];
  for (const arg of imageLayers(body)) {
    const match = STOP_COLOR.exec(arg);
    if (!match) continue;
    const color = rgbaOf(match[0]);
    if (!color) continue;
    const rest =
      arg.slice(0, match.index) + arg.slice(match.index + match[0].length);
    const positions = [...rest.matchAll(/(-?[\d.]+)%/g)].map(
      (m) => Number(m[1]) / 100,
    );
    if (!positions.length) stops.push({ color });
    for (const position of positions) stops.push({ color, position });
  }
  return chartInkGradientMean(stops) ?? null;
}

/** `top` 을 `under` 위에 (source-over). */
function over(top: Rgba, under: Rgba): Rgba {
  const alpha = top[3] + under[3] * (1 - top[3]);
  if (alpha === 0) return [0, 0, 0, 0];
  const channel = (i: 0 | 1 | 2) =>
    (top[i] * top[3] + under[i] * under[3] * (1 - top[3])) / alpha;
  return [channel(0), channel(1), channel(2), alpha];
}

/**
 * 한 요소가 그리는 바탕 — `background-color` 위에 `background-image` 층을 (아래 → 위) 합성한 색. 작성 칠
 * (그라데이션 · 여러 층) 은 DOM 에서 이미지 층으로 쌓이고 inline `background-color` 는 투명이다 — 칠이 rule
 * 바탕을 대신한다, Canvas 와 같다 (`authoredStyle.ts` `catalogAuthoredDomStyle` · `chartInkBase.ts`).
 */
function paintOf(el: Element): Rgba {
  const style = getComputedStyle(el);
  let out: Rgba = rgbaOf(style.backgroundColor) ?? [0, 0, 0, 0];
  const layers = imageLayers(style.backgroundImage);
  for (let i = layers.length - 1; i >= 0; i--) {
    const color = gradientColor(layers[i]!);
    if (color) out = over(color, out);
  }
  return out;
}

/** `from` 아래 화면 바탕 — 조상 요소의 바탕을 불투명한 것을 만날 때까지 겹친다 (끝까지 없으면 흰색). */
export function backdropOf(from: Element): Rgba {
  const layers: Rgba[] = [];
  for (let el: Element | null = from; el; el = el.parentElement) {
    const c = paintOf(el);
    if (c[3] === 0) continue;
    layers.push(c);
    if (c[3] >= 1) break;
  }
  let base: Rgba = [1, 1, 1, 1];
  for (let i = layers.length - 1; i >= 0; i--) base = over(layers[i]!, base);
  return base;
}

/** 칠 위 글자 자리 — 시리즈 칠 + 그 자리 불투명도 (`TextMark.inkAlpha`, 없으면 1). */
export interface ChartInkSpot {
  index: number;
  alpha?: number;
}

/** 글자색 맵의 키 — 같은 칠이라도 불투명도가 다르면 다른 자리다. */
export const chartInkKey = (index: number, alpha = 1): string =>
  `${index}@${alpha}`;

/** 칠 자리마다 그 칠 위 글자색 (`#ffffff` · `#000000`). 키 = `chartInkKey`. */
export function computeChartInks(
  root: Element,
  spots: readonly ChartInkSpot[],
): Map<string, string> {
  const style = getComputedStyle(root);
  const base = backdropOf(root);
  const out = new Map<string, string>();
  for (const { index, alpha = 1 } of spots) {
    const tone = chartToneOfColor(index);
    const value = style.getPropertyValue(
      index === CHART_OTHERS_COLOR_INDEX
        ? "--chart-others"
        : tone
          ? `--chart-paint-${tone}`
          : `--chart-series-${index + 1}`,
    );
    const fill = rgbaOf(value) ?? rgbaOf(style.color);
    if (!fill) continue;
    // gradient 로 옅어진 칠은 그 자리 불투명도를 곱해 합성한다 (Skia 변환기와 같은 식).
    const seen: Rgba = [
      fill[0],
      fill[1],
      fill[2],
      fill[3] * Math.min(1, Math.max(0, alpha)),
    ];
    const [r, g, b] = chartInkComposite(seen, base);
    out.set(
      chartInkKey(index, alpha),
      chartInkIsWhite(r, g, b) ? "#ffffff" : "#000000",
    );
  }
  return out;
}

const sameInks = (a: Map<string, string>, b: Map<string, string>) =>
  a.size === b.size && [...a].every(([k, v]) => b.get(k) === v);

/**
 * scene 의 `inkOn` 자리들의 글자색. `attach` 는 scene 을 그리는 요소의 ref 다 (시리즈 변수 · 바탕을 그 자리에서
 * 읽는다).
 *
 * 그 요소는 이 hook 을 부른 컴포넌트의 effect **뒤** commit 에 붙을 수 있다 (Recharts `Customized` 안의 그림
 * 층). 그래서 붙는 순간 다시 그린다 — 부른 쪽이 다시 그려질 다른 이유 (그리기 모듈 도착 · 크기 측정) 에 기대면,
 * 그 이유가 먼저 끝난 차트는 글자색을 한 번도 읽지 못하고 첫 프레임의 CSS 상대 색으로 남는다 (2026-12-25).
 */
export function useChartInks(spots: readonly ChartInkSpot[]): {
  inks: ReadonlyMap<string, string>;
  attach: (element: Element | null) => void;
} {
  const root = useRef<Element | null>(null);
  const [inks, setInks] = useState<Map<string, string>>(() => new Map());
  const [themeTick, setThemeTick] = useState(0);
  const [attachTick, setAttachTick] = useState(0);
  const attach = useCallback((element: Element | null) => {
    root.current = element;
    if (element) setAttachTick((t) => t + 1);
  }, []);
  const key = spots.map((s) => chartInkKey(s.index, s.alpha)).join(",");
  useEffect(() => {
    if (!key || typeof MutationObserver === "undefined") return;
    const observer = new MutationObserver(() => setThemeTick((t) => t + 1));
    observer.observe(document.documentElement, { attributes: true });
    observer.observe(document.head, {
      childList: true,
      subtree: true,
      characterData: true,
    });
    return () => observer.disconnect();
  }, [key]);
  // 매 렌더 — 작성 바탕 · 크기 · 데이터가 바뀌어도 다시 읽는다 (같으면 상태를 바꾸지 않는다).
  useLayoutEffect(() => {
    const el = root.current;
    if (!el || !key) return;
    const next = computeChartInks(el, spots);
    setInks((prev) => (sameInks(prev, next) ? prev : next));
  });
  void themeTick;
  void attachTick;
  return { inks, attach };
}
